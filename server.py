#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Мини-сервер синхронизации трекера «Дуэлянт — журнал прокачки».

Только стандартная библиотека (Python 3.11). Запуск: pythonw server.py
Слушает 127.0.0.1:8765 (можно переопределить DUELIST_HOST / DUELIST_PORT),
отдаёт статику из папки скрипта и API:
  GET    /api/state              — состояние из state.json
  POST   /api/state              — сохранить состояние (валидация + атомарная запись)
  GET    /api/custom-builds      — пользовательские билды из custom_builds.json
  POST   /api/custom-builds      — добавить/обновить билд (upsert по id)
  DELETE /api/custom-builds?id=… — удалить билд по id
  GET    /api/auto[?account=...] — авто-определение уровня через auto_level.py (если рядом)
  GET    /api/session            — лента сессии из лога игры (auto_level.session_stats)
  GET    /api/backups            — список автобэкапов state.json из backups/
  POST   /api/backups/restore    — восстановить state.json из копии {"name": "state-….json"}
Если порт уже занят — тихо выходит с кодом 0 (значит сервер уже запущен).
state.json, custom_builds.json, state.corrupt-*.json и backups/* по прямому URL не отдаются (404).
CORS: только Origin http://127.0.0.1:<порт>, http://localhost:<порт> и null (file://);
чужие Origin на /api/* получают 403. Host проверяется от DNS-rebinding.
"""

from __future__ import annotations

import errno
import importlib
import json
import os
import re
import socket
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
STATE_PATH = os.path.join(ROOT, "state.json")
CUSTOM_PATH = os.path.join(ROOT, "custom_builds.json")
BACKUPS_DIR = os.path.join(ROOT, "backups")
AUTO_PATH = os.path.join(ROOT, "auto_level.py")
BACKUP_KEEP = 20


def _env_port():
    raw = os.environ.get("DUELIST_PORT", "").strip()
    try:
        port = int(raw)
    except ValueError:
        return 8765
    return port if 1 <= port <= 65535 else 8765


HOST = os.environ.get("DUELIST_HOST", "").strip() or "127.0.0.1"
PORT = _env_port()
MAX_BODY = 1024 * 1024
# слаг id билда: без ^$ (fullmatch), чтобы не пропускать хвостовой \n
SLUG_RE = re.compile(r"[a-z0-9][a-z0-9_-]{0,47}")
# внутренние данные — по прямому URL отдаём 404
HIDDEN_STATIC = frozenset({"state.json", "custom_builds.json"})
HIDDEN_DIRS = frozenset({"backups"})
# строгий шаблон имени копии состояния: state-YYYYMMDD-HHMMSS.json
BACKUP_NAME_RE = re.compile(r"state-\d{8}-\d{6}\.json")
# сеть: только локальный хост и свои Origin (+ null для file://)
ALLOWED_HOSTS = frozenset({"127.0.0.1:%d" % PORT, "localhost:%d" % PORT})
ALLOWED_ORIGINS = frozenset({"http://127.0.0.1:%d" % PORT, "http://localhost:%d" % PORT})

_state_lock = threading.Lock()
_custom_lock = threading.RLock()
_auto_lock = threading.Lock()
_auto_mod = None
_auto_mtime = None

STATIC_MIME = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
}


# --------------------------------------------------------------------------- state

def _build_id_value(value):
    """id билда: строка-слаг (приводится к lower), иначе пустая строка."""
    if not isinstance(value, str):
        return ""
    text = value.strip().lower()
    return text if SLUG_RE.fullmatch(text) else ""


def default_state():
    return {"buildId": "", "level": 1, "done": {}, "notes": ""}


def _level_value(value):
    """Как Math.round в app.js: 1..100, .5 округляется вверх, мусор → 1."""
    if isinstance(value, bool):
        return 1
    try:
        num = float(value)
    except (TypeError, ValueError):
        return 1
    if num != num or num in (float("inf"), float("-inf")):
        return 1
    num = int(num + 0.5) if num >= 0 else -int(-num + 0.5)
    return max(1, min(100, num))


def normalize_state(raw):
    """Привести состояние к контракту: {"buildId": str, "level": int, "done": {id: True}, "notes": str}."""
    out = default_state()
    if not isinstance(raw, dict):
        return out
    out["buildId"] = _build_id_value(raw.get("buildId"))
    out["level"] = _level_value(raw.get("level", 1))
    done = raw.get("done")
    if isinstance(done, dict):
        out["done"] = {str(k): True for k, v in done.items() if v}
    notes = raw.get("notes")
    if isinstance(notes, str):
        out["notes"] = notes
    return out


def _atomic_write_bytes(path, data, prefix=".tmp-"):
    """Атомарная запись байтов: temp рядом + fsync + os.replace."""
    directory = os.path.dirname(path) or ROOT
    fd, tmp = tempfile.mkstemp(prefix=prefix, suffix=".tmp", dir=directory)
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
            fh.flush()
            try:
                os.fsync(fh.fileno())
            except OSError:
                pass
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _backup_names(prefix):
    pattern = re.compile(re.escape(prefix) + r"-\d{8}-\d{6}\.json")
    try:
        names = os.listdir(BACKUPS_DIR)
    except OSError:
        return []
    return [n for n in names if pattern.fullmatch(n)]


def _backup_file(src_path, prefix):
    """Сохранить копию текущего файла в backups/ и подчистить старые. Ошибки не ломают запись."""
    try:
        with open(src_path, "rb") as fh:
            data = fh.read()
    except OSError:
        return None
    try:
        os.makedirs(BACKUPS_DIR, exist_ok=True)
    except OSError:
        return None
    # имя = метка времени; при совпадении секунды берём следующую, но всегда больше
    # максимальной существующей метки (иначе «будущие» имена могли бы повториться)
    stamp = int(time.time())
    prefix_len = len(prefix) + 1
    for name in _backup_names(prefix):
        try:
            t = time.mktime(time.strptime(name[prefix_len:-5], "%Y%m%d-%H%M%S"))
        except (ValueError, OverflowError):
            continue
        if t >= stamp:
            stamp = int(t) + 1
    target = None
    for _ in range(120):
        name = "%s-%s.json" % (prefix, time.strftime("%Y%m%d-%H%M%S", time.localtime(stamp)))
        path = os.path.join(BACKUPS_DIR, name)
        if not os.path.exists(path):
            target = path
            break
        stamp += 1
    if target is None:
        return None
    try:
        _atomic_write_bytes(target, data, prefix=".backup-")
    except OSError:
        return None
    names = _backup_names(prefix)
    names.sort(reverse=True)  # имя = метка времени; свежие первыми
    for old in names[BACKUP_KEEP:]:
        try:
            os.unlink(os.path.join(BACKUPS_DIR, old))
        except OSError:
            pass
    return target


def _newest_backup(prefix):
    """Самый свежий валидный JSON-бэкап prefix-*.json → (path, bytes) или (None, None)."""
    names = _backup_names(prefix)
    names.sort(reverse=True)
    for name in names:
        path = os.path.join(BACKUPS_DIR, name)
        try:
            with open(path, "rb") as fh:
                raw = fh.read()
            json.loads(raw.decode("utf-8"))
            return path, raw
        except (OSError, ValueError):
            continue
    return None, None


def _quarantine_corrupt(path, prefix):
    """Переименовать битый файл в <prefix>.corrupt-<ts>.json; вернуть новый путь или None."""
    base = "%s.corrupt-%s.json" % (prefix, time.strftime("%Y%m%d-%H%M%S"))
    target = os.path.join(ROOT, base)
    n = 2
    while os.path.exists(target):
        target = os.path.join(ROOT, base[:-5] + "-%d.json" % n)
        n += 1
    try:
        os.replace(path, target)
        return target
    except OSError:
        return None


def read_state():
    with _state_lock:
        if not os.path.isfile(STATE_PATH):
            return default_state()
        try:
            with open(STATE_PATH, "r", encoding="utf-8") as fh:
                return normalize_state(json.load(fh))
        except OSError:
            return default_state()
        except ValueError:
            pass  # битый JSON (или не UTF-8) — пробуем восстановиться
        _quarantine_corrupt(STATE_PATH, "state")
        _, raw = _newest_backup("state")
        if raw is not None:
            try:
                data = json.loads(raw.decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                data = None
            if isinstance(data, dict):
                try:
                    _atomic_write_bytes(STATE_PATH, raw, prefix=".state-")
                except OSError:
                    pass
                out = normalize_state(data)
                out["recovered"] = True
                return out
        return default_state()


def write_state(raw):
    state = normalize_state(raw)
    text = json.dumps(state, ensure_ascii=False, indent=2) + "\n"
    with _state_lock:
        _backup_file(STATE_PATH, "state")
        _atomic_write_bytes(STATE_PATH, text.encode("utf-8"), prefix=".state-")
    return state


def list_backups():
    """Список копий состояния (свежие первыми): name, mtime (сек), size."""
    items = []
    for name in _backup_names("state"):
        path = os.path.join(BACKUPS_DIR, name)
        try:
            st = os.stat(path)
        except OSError:
            continue
        items.append({"name": name, "mtime": int(st.st_mtime), "size": int(st.st_size)})
    items.sort(key=lambda it: it["name"], reverse=True)  # имя = метка времени копии
    return items


def restore_state_backup(name):
    """Восстановить state.json из копии state-*.json. → (state, None) или (None, (code, error))."""
    if not isinstance(name, str) or not BACKUP_NAME_RE.fullmatch(name):
        return None, (400, "некорректное имя копии")
    path = os.path.join(BACKUPS_DIR, name)
    if not os.path.isfile(path):
        return None, (404, "копия не найдена")
    try:
        with open(path, "rb") as fh:
            raw = fh.read()
    except OSError:
        return None, (404, "копия не найдена")
    try:
        data = json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return None, (400, "копия повреждена")
    if not isinstance(data, dict):
        return None, (400, "копия повреждена")
    with _state_lock:
        # текущее состояние — в копии (только если оно валидно, чтобы не затереть хорошие копии)
        try:
            with open(STATE_PATH, "rb") as fh:
                cur = fh.read()
            json.loads(cur.decode("utf-8"))
            _backup_file(STATE_PATH, "state")
        except (OSError, ValueError):
            pass
        try:
            _atomic_write_bytes(STATE_PATH, raw, prefix=".state-")
        except OSError as exc:
            return None, (500, "не удалось записать state.json: %s" % exc)
    return normalize_state(data), None


# --------------------------------------------------------------------------- custom builds

def _valid_build_id(value):
    return isinstance(value, str) and bool(SLUG_RE.fullmatch(value))


def validate_build(raw):
    """Проверить объект билда. Возвращает текст ошибки или None."""
    if not isinstance(raw, dict):
        return "ожидается JSON-объект билда"
    if not _valid_build_id(raw.get("id")):
        return "id билда: латинские буквы в нижнем регистре, цифры, «_» или «-» (до 48 символов)"
    title = raw.get("title")
    if not isinstance(title, str) or not title.strip():
        return "нет названия билда (title)"
    stages = raw.get("STAGES")
    if not isinstance(stages, list) or not stages:
        return "нет этапов (STAGES) — нужен непустой массив"
    return None


def read_custom_builds():
    """Прочитать custom_builds.json (нет файла → []; битый → .corrupt + последний бэкап/[])."""
    with _custom_lock:
        if not os.path.isfile(CUSTOM_PATH):
            return []
        try:
            with open(CUSTOM_PATH, "r", encoding="utf-8") as fh:
                data = json.load(fh)
        except OSError:
            return []
        except ValueError:
            _quarantine_corrupt(CUSTOM_PATH, "custom_builds")
            _, raw = _newest_backup("custom_builds")
            if raw is None:
                return []
            try:
                data = json.loads(raw.decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                return []
            if not isinstance(data, list):
                return []
            try:
                _atomic_write_bytes(CUSTOM_PATH, raw, prefix=".custom-")
            except OSError:
                pass
            return [item for item in data if isinstance(item, dict)]
        if not isinstance(data, list):
            return []
        return [item for item in data if isinstance(item, dict)]


def _write_custom_builds(builds):
    text = json.dumps(builds, ensure_ascii=False, indent=2) + "\n"
    with _custom_lock:
        _backup_file(CUSTOM_PATH, "custom_builds")
        _atomic_write_bytes(CUSTOM_PATH, text.encode("utf-8"), prefix=".custom-")


def upsert_custom_build(build):
    """Добавить билд или заменить существующий с тем же id (атомарная запись)."""
    bid = build["id"]
    with _custom_lock:
        items = read_custom_builds()
        out = []
        replaced = False
        for item in items:
            if item.get("id") == bid:
                if not replaced:
                    out.append(build)
                    replaced = True
                continue
            out.append(item)
        if not replaced:
            out.append(build)
        _write_custom_builds(out)
    return bid


def delete_custom_build(bid):
    with _custom_lock:
        items = read_custom_builds()
        out = [item for item in items if item.get("id") != bid]
        if len(out) != len(items):
            _write_custom_builds(out)
    return True


# --------------------------------------------------------------------------- auto

def _load_auto_module():
    """Загрузить/перезагрузить auto_level.py рядом (по mtime файла)."""
    global _auto_mod, _auto_mtime
    with _auto_lock:
        mtime = os.path.getmtime(AUTO_PATH)
        if _auto_mod is None or _auto_mtime != mtime:
            if ROOT not in sys.path:
                sys.path.insert(0, ROOT)
            importlib.invalidate_caches()
            if _auto_mod is not None:
                _auto_mod = importlib.reload(_auto_mod)
            else:
                _auto_mod = importlib.import_module("auto_level")
            _auto_mtime = mtime
        return _auto_mod


def auto_detect(account):
    """Вызвать auto_level.detect(account) из файла рядом; любые ошибки → {"ok": false}."""
    if not os.path.isfile(AUTO_PATH):
        return {"ok": False, "error": "auto_level.py не найден"}
    try:
        mod = _load_auto_module()
        result = mod.detect(account or None)
        json.dumps(result, ensure_ascii=False)  # проверка сериализуемости
        return result
    except Exception as exc:  # noqa: BLE001 — по контракту любая ошибка → ok:false
        return {"ok": False, "error": "%s: %s" % (type(exc).__name__, exc)}


def _session_fail(message):
    return {
        "ok": False,
        "error": message,
        "today_minutes": 0,
        "total_minutes": 0,
        "last_events": [],
        "top_zones": [],
        "zones_today": [],
        "level_ups": [],
        "zone": None,
        "act": None,
        "character": None,
    }


def auto_session():
    """Вызвать auto_level.session_stats() из файла рядом; любые ошибки → {"ok": false}."""
    if not os.path.isfile(AUTO_PATH):
        return _session_fail("auto_level.py не найден")
    try:
        mod = _load_auto_module()
        fn = getattr(mod, "session_stats", None)
        if not callable(fn):
            return _session_fail("auto_level.py не умеет session_stats (перезапусти сервер)")
        result = fn()
        json.dumps(result, ensure_ascii=False)  # проверка сериализуемости
        return result
    except Exception as exc:  # noqa: BLE001 — по контракту любая ошибка → ok:false
        return _session_fail(f"{type(exc).__name__}: {exc}")


# --------------------------------------------------------------------------- http

class Handler(BaseHTTPRequestHandler):
    server_version = "DuelistTracker/1.0"
    protocol_version = "HTTP/1.1"
    timeout = 30

    # тишина в логах
    def log_message(self, fmt, *args):
        pass

    # --- helpers -----------------------------------------------------------
    def _cors(self, allow_headers="Content-Type"):
        origin = getattr(self, "_allow_origin", None)
        if not origin:
            return
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", allow_headers)
        self.send_header("Access-Control-Max-Age", "600")

    def _send_bytes(self, code, body, ctype, cache="no-store"):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self._cors()
        if self.close_connection:
            self.send_header("Connection", "close")
        self.end_headers()
        if body and self.command != "HEAD":
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass

    def _send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self._send_bytes(code, body, "application/json; charset=utf-8")

    def _not_found(self):
        self._send_bytes(404, "Не найдено".encode("utf-8"), "text/plain; charset=utf-8")

    def _cors_origin(self):
        """Origin из запроса, если он разрешён (свой порт или null для file://), иначе None."""
        origin = (self.headers.get("Origin") or "").strip()
        if not origin:
            return None
        if origin == "null" or origin in ALLOWED_ORIGINS:
            return origin
        return None

    def _guard(self, path):
        """Проверить Host (DNS-rebinding) и Origin. False — 403 уже отправлен."""
        self._allow_origin = self._cors_origin()
        host = (self.headers.get("Host") or "").strip().lower()
        if host not in ALLOWED_HOSTS:
            self._allow_origin = None
            if path.startswith("/api/"):
                self._send_json(403, {"ok": False, "error": "запрещённый хост"})
            else:
                self._send_bytes(403, "Запрещённый хост".encode("utf-8"), "text/plain; charset=utf-8")
            return False
        origin = (self.headers.get("Origin") or "").strip()
        if origin and self._allow_origin is None and path.startswith("/api/"):
            # чужой Origin: 403 JSON без CORS-заголовков
            self._send_json(403, {"ok": False, "error": "запрещённый источник"})
            return False
        return True

    def _content_type_json(self):
        ctype = (self.headers.get("Content-Type") or "").split(";", 1)[0].strip().lower()
        return ctype == "application/json"

    # --- verbs -------------------------------------------------------------
    def do_OPTIONS(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        if not self._guard(path):
            return
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self._cors(self.headers.get("Access-Control-Request-Headers") or "Content-Type")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        if not self._guard(path):
            return
        if path == "/api/state":
            self._send_json(200, read_state())
            return
        if path == "/api/custom-builds":
            self._send_json(200, read_custom_builds())
            return
        if path == "/api/backups":
            self._send_json(200, {"ok": True, "items": list_backups()})
            return
        if path == "/api/auto":
            qs = parse_qs(parsed.query)
            account = (qs.get("account") or [None])[0] or None
            self._send_json(200, auto_detect(account))
            return
        if path == "/api/session":
            self._send_json(200, auto_session())
            return
        if path.startswith("/api/"):
            self._send_json(404, {"ok": False, "error": "не найдено"})
            return
        self._serve_static(path)

    def _read_json_body(self):
        """Прочитать JSON-тело запроса → (data, None) или (None, (code, error_text))."""
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if length < 0:
            self.close_connection = True
            return None, (400, "некорректный Content-Length")
        if length > MAX_BODY:
            if length <= MAX_BODY * 8:
                # дочитываем тело, чтобы соединение осталось в синхроне
                remaining = length
                while remaining > 0:
                    chunk = self.rfile.read(min(remaining, 65536))
                    if not chunk:
                        break
                    remaining -= len(chunk)
            else:
                self.close_connection = True
            return None, (413, "слишком большое тело")
        raw = self.rfile.read(length) if length else b""
        try:
            return json.loads(raw.decode("utf-8")), None
        except (UnicodeDecodeError, ValueError):
            return None, (400, "битый JSON")

    def do_POST(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        if not self._guard(path):
            return
        if path not in ("/api/state", "/api/custom-builds", "/api/backups/restore"):
            self._send_json(404, {"ok": False, "error": "не найдено"})
            return
        if not self._content_type_json():
            # тело не читаем — закрываем соединение, чтобы не рассинхронизировать keep-alive
            self.close_connection = True
            self._send_json(415, {"ok": False, "error": "нужен Content-Type: application/json"})
            return
        data, err = self._read_json_body()
        if err is not None:
            self._send_json(err[0], {"ok": False, "error": err[1]})
            return
        if not isinstance(data, dict):
            self._send_json(400, {"ok": False, "error": "ожидается JSON-объект"})
            return
        if path == "/api/backups/restore":
            state, problem = restore_state_backup(data.get("name"))
            if problem is not None:
                self._send_json(problem[0], {"ok": False, "error": problem[1]})
                return
            self._send_json(200, {"ok": True, "state": state})
            return
        if path == "/api/state":
            try:
                state = write_state(data)
            except OSError as exc:
                self._send_json(500, {"ok": False, "error": "не удалось записать state.json: %s" % exc})
                return
            self._send_json(200, state)
            return
        problem = validate_build(data)
        if problem:
            self._send_json(400, {"ok": False, "error": problem})
            return
        try:
            bid = upsert_custom_build(data)
        except OSError as exc:
            self._send_json(500, {"ok": False, "error": "не удалось записать custom_builds.json: %s" % exc})
            return
        self._send_json(200, {"ok": True, "id": bid})

    def do_DELETE(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        if not self._guard(path):
            return
        if path != "/api/custom-builds":
            self._send_json(404, {"ok": False, "error": "не найдено"})
            return
        qs = parse_qs(parsed.query)
        bid = (qs.get("id") or [""])[0]
        if not _valid_build_id(bid):
            self._send_json(400, {"ok": False, "error": "некорректный id билда"})
            return
        try:
            delete_custom_build(bid)
        except OSError as exc:
            self._send_json(500, {"ok": False, "error": "не удалось записать custom_builds.json: %s" % exc})
            return
        self._send_json(200, {"ok": True})

    # --- static ------------------------------------------------------------
    def _serve_static(self, path):
        if path in ("", "/"):
            path = "/index.html"
        rel = path.lstrip("/").replace("\\", "/")
        if not rel or "\x00" in rel:
            self._not_found()
            return
        parts = [p for p in rel.split("/") if p not in ("", ".")]
        if not parts or any(p == ".." or p.startswith(".") for p in parts):
            self._not_found()
            return
        # внутренние данные (state.json, custom_builds.json, state.corrupt-*, backups/*) не отдаём
        if parts[0].lower() in HIDDEN_DIRS:
            self._not_found()
            return
        if len(parts) == 1:
            low = parts[0].lower()
            if (low in HIDDEN_STATIC
                    or (low.startswith("state.") and low.endswith(".json"))
                    or (low.startswith("custom_builds.") and low.endswith(".json"))):
                self._not_found()
                return
        ctype = STATIC_MIME.get(os.path.splitext(parts[-1])[1].lower())
        if ctype is None:
            self._not_found()
            return
        root_real = os.path.realpath(ROOT)
        full_real = os.path.realpath(os.path.join(ROOT, *parts))
        try:
            if os.path.commonpath([root_real, full_real]) != root_real:
                self._not_found()
                return
        except ValueError:
            self._not_found()
            return
        if os.path.normcase(full_real) in (
            os.path.normcase(os.path.realpath(STATE_PATH)),
            os.path.normcase(os.path.realpath(CUSTOM_PATH)),
        ):
            self._not_found()
            return
        if not os.path.isfile(full_real):
            self._not_found()
            return
        try:
            with open(full_real, "rb") as fh:
                body = fh.read()
        except OSError:
            self._not_found()
            return
        self._send_bytes(200, body, ctype, cache="no-cache")


class QuietServer(ThreadingHTTPServer):
    daemon_threads = True
    # на Windows SO_REUSEADDR позволяет занять уже занятый порт — не используем
    allow_reuse_address = os.name != "nt"

    def handle_error(self, request, client_address):
        pass


# --------------------------------------------------------------------------- main

def _already_running():
    try:
        with socket.create_connection((HOST, PORT), timeout=0.4):
            return True
    except OSError:
        return False


def main():
    if _already_running():
        return 0
    try:
        httpd = QuietServer((HOST, PORT), Handler)
    except OSError as exc:
        code = getattr(exc, "winerror", None) or exc.errno
        if code in (errno.EADDRINUSE, errno.EACCES, 10048, 10013, 10049):
            return 0  # порт занят — тихо выходим
        try:
            sys.stderr.write("server.py: не удалось занять %s:%d: %s\n" % (HOST, PORT, exc))
        except Exception:
            pass
        return 1
    try:
        httpd.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        pass
    finally:
        try:
            httpd.server_close()
        except Exception:
            pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
