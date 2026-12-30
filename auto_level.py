#!/usr/bin/env python3
# ruff: noqa: BLE001, S110 — по контракту detect() и чтение лога/сети никогда не бросают исключений
"""auto_level.py — автоуровень для трекера «Дуэлянт — журнал прокачки» (Path of Exile 2, 1.0).

Публичные функции
-----------------
detect(account=None, client_log=None, use_config=True, api_timeout=3.0) -> dict
session_stats(client_log=None, use_config=True) -> dict   # лента сессии из хвоста лога

Возвращает JSON-сериализуемый словарь и НИКОГДА не бросает исключений:

    {
      "ok":        bool,          # True, если определено хоть что-то (зона/акт или уровень)
      "level":     int | None,    # уровень персонажа
      "act":       str | None,    # "Акт 1".."Акт 6" | "После кампании" | None
      "zone":      str | None,    # название зоны как в логе игры
      "character": str | None,    # имя персонажа
      "source":    str,           # "log" | "api" | "log+api" | "none"
      "error":     str | None,    # понятная русская причина, если ok == False
      "api_error": str | None,    # причина, по которой не получен профиль pathofexile.com
    }

Источники
---------
1. Лог игры Client.txt (хвост файла, ~256 КБ, при необходимости — больше):
   - зона: строки ``[SCENE] Set Source [<Зона>]`` (русская и английская локализация),
     ``[LOADING SCREEN] (<Зона>) Duration`` и ``You have entered <Зона>.``;
   - уровень и имя персонажа: системные строки чата о левел-апе
     ``: Name (Class) is now level N`` / ``: Name (Класс) достигает N уровня``.
     После экрана выбора персонажа (``Set Source [(unknown)]``), запуска игры
     (``LOG FILE OPENING`` / ``[STARTUP] Loading Start``) уровень из лога
     сбрасывается — иначе можно приписать уровень прошлого персонажа.
2. Профиль pathofexile.com (необязательно, таймаут 3 с):
   - официальный OAuth API ``https://api.pathofexile.com/character/poe2``,
     если в окружении задан токен ``POE_API_TOKEN`` (значение не читается в отчёт);
   - старый публичный ``https://www.pathofexile.com/character-window/get-characters?accountName=...``
     (если задан ``POE_SESSID`` в окружении — уходит cookie POESESSID).
   На декабрь 2026 без авторизации оба варианта закрыты (403/401) — это не ошибка
   падения, причина пишется в ``api_error``.

Конфиг (необязателен): ``auto_config.json`` рядом с этим файлом,
поля ``account`` (ник на pathofexile.com) и ``client_log`` (путь к Client.txt).
Параметр ``account`` важнее конфига.

Запуск вручную:  python auto_level.py [account] [--log PATH] [--no-config] [--session]
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
CONFIG_PATH = BASE_DIR / "auto_config.json"

LOG_TAIL_BYTES = 256 * 1024
# если в последних 256 КБ не нашлось зоны — пробуем более широкие окна
LOG_TAIL_WINDOWS = (LOG_TAIL_BYTES, 1024 * 1024, 4 * 1024 * 1024)

API_TIMEOUT = 3.0
MAX_HTTP_BYTES = 2_000_000

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "poe2-duelist-journal/1.0 (local auto-level helper)"
)

# ---------------------------------------------------------------------------
# Таблица «зона → акт» для кампании Path of Exile 2 1.0 (6 актов).
# Английские и русские (официальная локализация) названия сверены с poe2db.tw/ru/Act_1..6
# (данные из файлов игры) и с реальным русским Client.txt.
# ---------------------------------------------------------------------------

ACT_ENDGAME = "После кампании"


def _act(n: int) -> str:
    return f"Акт {n}"


# (номер акта, английское название, русское название или None)
_ZONE_ROWS: tuple[tuple[int, str, str | None], ...] = (
    # ---------------- Акт 1: Огам ----------------
    (1, "The Riverbank", "Берег реки"),
    (1, "Clearfell Encampment", "Лагерь Клирфелл"),
    (1, "Clearfell", "Клирфелл"),
    (1, "Mud Burrow", "Грязевая нора"),
    (1, "The Grelwood", "Грельвуд"),
    (1, "Lost Catacombs", "Затерянные катакомбы"),
    (1, "The Red Vale", "Красная Долина"),
    (1, "The Grim Tangle", "Мрачные заросли"),
    (1, "Cemetery of the Eternals", "Кладбище Вечных"),
    (1, "Mausoleum of the Praetor", "Мавзолей претора"),
    (1, "Tomb of the Consort", "Супружеская гробница"),
    (1, "Root Hollow", "Яма в корнях"),
    (1, "Hunting Grounds", "Охотничьи угодья"),
    (1, "Freythorn", "Фрейторн"),
    (1, "Ogham Farmlands", "Фермерские земли Огама"),
    (1, "Ogham Village", "Деревня Огам"),
    (1, "The Manor Ramparts", "Стены замка"),
    (1, "Ogham Manor", "Замок Огам"),
    # боковые зоны Акта 1 (в т.ч. «Завоеватели Рэкласта»)
    (1, "Forest Outpost", "Лесной аванпост"),
    (1, "Corrupted Hamlet", "Осквернённое селение"),
    (1, "Threatened Village", "Деревня под угрозой"),
    (1, "Crimson Cemetery", "Алый погост"),
    (1, "Ogham Prison", "Огамская тюрьма"),
    # ---------------- Акт 2: Вастири ----------------
    (2, "Vastiri Outskirts", "Окраины Вастири"),
    (2, "The Ardura Caravan", "Караван Ардура"),
    (2, "Traitor's Passage", "Тропа Изменницы"),
    (2, "The Halani Gates", "Ворота Халани"),
    (2, "Keth", "Кет"),
    (2, "The Lost City", "Затерянный город"),
    (2, "Buried Shrines", "Захоронённые святилища"),
    (2, "Mastodon Badlands", "Бесплодные земли мастодонтов"),
    (2, "The Bone Pits", "Костяные ямы"),
    (2, "Lightless Passage", "Бессветный проход"),
    (2, "The Well of Souls", "Колодец душ"),
    (2, "Valley of the Titans", "Долина Титанов"),
    (2, "The Titan Grotto", "Грот Титанов"),
    (2, "Deshar", "Дешар"),
    (2, "Path of Mourning", "Путь скорби"),
    (2, "The Spires of Deshar", "Шпили Дешара"),
    (2, "Mawdun Quarry", "Каменоломня Маудун"),
    (2, "Mawdun Mine", "Шахта Маудун"),
    (2, "Dreadnought", "Дредноут"),
    (2, "The Dreadnought's Wake", None),
    (2, "Trial of the Sekhemas", "Испытание Сехем"),
    (2, "Skull of the Titan", "Череп Титана"),
    (2, "Bandit Caravan", "Караван бандитов"),
    (2, "Sacred Temple", "Священный храм"),
    (2, "Arid Reservoir", "Высохший резервуар"),
    (2, "Serpent Clan Stronghold", "Твердыня Клана змеи"),
    (2, "Fortified Gate", "Укреплённые ворота"),
    # ---------------- Акт 3: Утцааль ----------------
    (3, "Sandswept Marsh", "Занесённое песком болото"),
    (3, "Ziggurat Encampment", "Лагерь на зиккурате"),
    (3, "Infested Barrens", "Заражённые земли"),
    (3, "Mystic Refuge", "Убежище мистика"),
    (3, "The Matlan Waterways", "Водотоки Матлан"),
    (3, "Jungle Ruins", "Развалины в джунглях"),
    (3, "The Venom Crypts", "Ядовитые крипты"),
    (3, "Chimeral Wetlands", "Топи химеридов"),
    (3, "Jiquani's Machinarium", "Машинариум Джиквани"),
    (3, "Jiquani's Sanctum", "Святилище Джиквани"),
    (3, "The Azak Bog", "Болото Азак"),
    (3, "The Drowned City", "Затопленный город"),
    (3, "The Molten Vault", "Расплавленные залы"),
    (3, "The Temple of Chaos", "Храм Хаоса"),
    (3, "Trial of Chaos", "Испытание Хаоса"),
    (3, "Apex of Filth", "Вершина мерзости"),
    (3, "Temple of Kopec", "Храм Копека"),
    (3, "Utzaal", "Утцааль"),
    (3, "Library of Kamasa", None),
    (3, "Aggorat", "Аггорат"),
    (3, "The Black Chambers", "Чёрные залы"),
    (3, "Azak Village", "Азакская деревня"),
    (3, "Imperilled Encampment", "Лагерь в опасности"),
    (3, "Menacing Ritual Site", "Место угрожающего ритуала"),
    (3, "Foreboding Village", "Зловещее селение"),
    # ---------------- Акт 4: Кингсмарш ----------------
    (4, "Kingsmarch", "Кингсмарш"),
    (4, "Isle of Kin", "Остров Рода"),
    (4, "Volcanic Warrens", "Вулканические лабиринты"),
    (4, "Kedge Bay", "Кеджский залив"),
    (4, "Journey's End", "Конец странствия"),
    (4, "Whakapanu Island", "Остров Вакапану"),
    (4, "Singing Caverns", "Поющие пещеры"),
    (4, "Eye of Hinekora", "Глаз Хинекоры"),
    (4, "Halls of the Dead", "Залы мёртвых"),
    (4, "Trial of the Ancestors", "Испытание предков"),
    (4, "Abandoned Prison", "Заброшенная тюрьма"),
    (4, "Solitary Confinement", "Одиночные камеры"),
    (4, "Shrike Island", "Остров сорокопутов"),
    (4, "Arastas", "Арастас"),
    (4, "The Excavation", "Раскопки"),
    (4, "Isle of Decay", None),
    (4, "Ngakanu", "Нгакану"),
    (4, "Heart of the Tribe", "Сердце племени"),
    (4, "Plunder's Point", "Мыс грабителя"),
    (4, "Brinerot Cove", None),
    (4, "Kinfolk Bestiary", "Бестиарий родичей"),
    (4, "Lost Men Ritual Site", "Ритуальные земли заблудших"),
    (4, "Raider Village", "Деревня рейдеров"),
    (4, "Embattled Tribe", "Притесняемое племя"),
    # ---------------- Акт 5: Ориат ----------------
    (5, "Oriath Harbour", "Гавань Ориата"),
    (5, "The Hideaway", "Укрытие"),
    (5, "Slums of Theopolis", "Трущобы Теополиса"),
    (5, "The Cisterns", "Водохранилища"),
    (5, "Den of Pleasure", "Притон удовольствий"),
    (5, "Plaza of Patrons", "Площадь покровителей"),
    (5, "The Grand Arena", "Великая арена"),
    (5, "Eternal Pantheon", "Вечный Пантеон"),
    (5, "The Hallowed Tombs", "Освящённый погост"),
    (5, "Blighted Crypt", "Заражённая крипта"),
    (5, "Gardens of Cecilia", "Сады Сесилии"),
    (5, "Fallen Estates", "Павшие усадьбы"),
    (5, "Estate of the High Templar", "Особняк Верховного жреца"),
    (5, "The Undercroft", "Подполье"),
    (5, "Cradle of the Nine", "Колыбель Девяти"),
    (5, "The Procession Hall", "Шественная зала"),
    (5, "Noble Terraces", "Террасы знати"),
    (5, "Square of the Saviour", "Сквер Спасителя"),
    (5, "Garrisoned Estate", "Усадьба с гарнизоном"),
    (5, "Twilight Watchtower", "Сторожевая башня Ордена"),
    (5, "Enslavement Quarry", "Рабская каменоломня"),
    (5, "Heretical Temple", "Храм ереси"),
    # ---------------- Акт 6: то, что осталось ----------------
    (6, "All That Remains", "Уцелевшее"),
    (6, "Corrupted Expanse", "Осквернённые просторы"),
    (6, "Asala's Dream", "Сон Асалы"),
    (6, "Doryani's Dream", "Сон Дориани"),
    (6, "Tavakai's Dream", "Сон Тавакаи"),
    (6, "Oriana's Dream", "Сон Орианы"),
    (6, "Domain of the Beast", "Территория Зверя"),
    (6, "Nexus of Nightmare", "Средоточие кошмара"),
    (6, "The Ziggurat Refuge", "Убежище в зиккурате"),
)

# Частые варианты названий из русских гайдов (не официальная локализация, но встречаются).
_RU_ALIASES: dict[str, str] = {
    "площадь спасителя": _act(5),
    "цистерны": _act(5),
    "владения зверя": _act(6),
    "все что осталось": _act(6),  # «Всё, что осталось» после нормализации ё→е
    "нексус кошмара": _act(6),
}

# Экран Атласа (эндгейм) — в логе выглядит как Set Source [Атлас] / [Atlas].
_SPECIAL_ACTS: dict[str, str] = {
    "атлас": ACT_ENDGAME,
    "atlas": ACT_ENDGAME,
}


def _norm(name: str) -> str:
    """Нормализация названия зоны: регистр, ё→е, пунктуация → пробел."""
    s = (name or "").strip().lower().replace("ё", "е")
    s = s.replace("’", "'").replace("`", "'").replace("«", " ").replace("»", " ")
    s = re.sub(r"[^\w\s]|_", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _build_zone_index() -> dict[str, str]:
    idx: dict[str, str] = {}
    for num, en, ru in _ZONE_ROWS:
        label = _act(num)
        for raw in (en, ru):
            if not raw:
                continue
            variants = [raw]
            if "'" in raw:  # «Jiquani's» ↔ «Jiquanis», «Traitor's» ↔ «Traitors»
                variants.append(raw.replace("'", ""))
            for v in variants:
                key = _norm(v)
                if key and key not in idx:
                    idx[key] = label
    idx.update(_RU_ALIASES)
    return idx


_ZONE_ACT: dict[str, str] = _build_zone_index()


def resolve_act(zone: str | None) -> str | None:
    """Акт по названию зоны (английскому или русскому). Неизвестная зона → None."""
    if not zone:
        return None
    key = _norm(zone)
    if not key:
        return None
    if key in _SPECIAL_ACTS:
        return _SPECIAL_ACTS[key]
    if key in _ZONE_ACT:
        return _ZONE_ACT[key]
    # «The Grelwood» ↔ «Grelwood», «The Riverbank» ↔ «Riverbank»
    if key.startswith("the ") and key[4:] in _ZONE_ACT:
        return _ZONE_ACT[key[4:]]
    if ("the " + key) in _ZONE_ACT:
        return _ZONE_ACT["the " + key]
    return None


# ---------------------------------------------------------------------------
# Конфиг
# ---------------------------------------------------------------------------

def load_config() -> dict:
    """auto_config.json рядом с файлом. Нет файла / битый JSON → {}."""
    try:
        with open(CONFIG_PATH, "r", encoding="utf-8-sig") as fh:
            data = json.load(fh)
        if isinstance(data, dict):
            return data
    except FileNotFoundError:
        pass
    except Exception:
        pass
    return {}


# ---------------------------------------------------------------------------
# Лог игры
# ---------------------------------------------------------------------------

# Пути по умолчанию (Windows): Steam (Program Files, библиотеки на C–F), GGG standalone.
def _candidate_log_paths() -> list[Path]:
    paths: list[Path] = []
    seen: set[str] = set()

    def add(p: Path | str) -> None:
        key = str(p).lower()
        if key not in seen:
            seen.add(key)
            paths.append(Path(p))

    prog86 = os.environ.get("ProgramFiles(x86)") or r"C:\Program Files (x86)"
    prog = os.environ.get("ProgramFiles") or r"C:\Program Files"

    add(Path(prog86) / "Steam" / "steamapps" / "common" / "Path of Exile 2" / "logs" / "Client.txt")
    add(Path(prog) / "Steam" / "steamapps" / "common" / "Path of Exile 2" / "logs" / "Client.txt")
    for base in (prog86, prog):
        add(Path(base) / "Grinding Gear Games" / "Path of Exile 2" / "logs" / "Client.txt")

    for drive in ("C", "D", "E", "F"):
        root = f"{drive}:\\"
        add(root + r"SteamLibrary\steamapps\common\Path of Exile 2\logs\Client.txt")
        add(root + r"Steam\steamapps\common\Path of Exile 2\logs\Client.txt")
        add(root + r"Grinding Gear Games\Path of Exile 2\logs\Client.txt")

    return paths


_RE_SCENE = re.compile(r"\[SCENE\]\s+Set Source\s+\[(.+?)\]\s*$")
_RE_LOADING = re.compile(r"\[LOADING SCREEN\]\s+\((.+?)\)\s+Duration")
_RE_ENTERED = re.compile(r"(?:You have entered|Вы вошли в)\s+(.+?)\.?\s*$")
_RE_LEVEL_RU = re.compile(
    r"^:?\s*([^\s()]+)\s+\(([^()]+)\)\s+(?:достигает|достиг(?:ла)?)\s+(\d+)\s+уровня"
)
_RE_LEVEL_EN = re.compile(
    r"^:?\s*([^\s()]+)\s+\(([^()]+)\)\s+"
    r"(?:is now level|has reached level|reaches level|reached level)\s+(\d+)"
)
_RE_ACT_SPLASH = re.compile(r"^(?:акт|act)\s*\d+$|^интерлюдия$|^interlude$", re.IGNORECASE)


def _is_placeholder(name: str) -> bool:
    """Служебные «зоны» из лога: (null), (unknown), заставка «Акт N», «Интерлюдия»."""
    n = (name or "").strip()
    if not n or n in ("(null)", "(unknown)"):
        return True
    return bool(_RE_ACT_SPLASH.match(n))


def parse_log_text(text: str) -> dict:
    """Разбирает текст лога. Возвращает zone/zone_kind/act/level/character."""
    zone: str | None = None
    zone_kind: str | None = None
    level: int | None = None
    character: str | None = None

    for line in text.splitlines():
        # Граница персонажа: экран выбора персонажа / запуск клиента.
        # Уровень и имя из прошлой сессии к новому персонажу не относятся.
        if (
            "Set Source [(unknown)]" in line
            or "LOG FILE OPENING" in line
            or "[STARTUP] Loading Start" in line
        ):
            level = None
            character = None
            continue

        # Строки чата (#глобальный, $торговый) не считаем сигналами.
        if "] #" in line or "] $" in line:
            continue

        if "Set Source [" in line:
            m = _RE_SCENE.search(line)
            if m:
                name = m.group(1).strip()
                if not _is_placeholder(name):
                    zone, zone_kind = name, "scene"
            continue

        if "[LOADING SCREEN]" in line:
            m = _RE_LOADING.search(line)
            if m:
                name = m.group(1).strip()
                if not _is_placeholder(name):
                    zone, zone_kind = name, "loading"
            continue

        if ("entered" in line) or ("вошли" in line):
            m = _RE_ENTERED.search(line)
            if m:
                name = m.group(1).strip().rstrip(".")
                if not _is_placeholder(name):
                    zone, zone_kind = name, "entered"
            continue

        if "] " in line and "(" in line and ")" in line:
            msg = line.split("] ", 1)[1].strip()
            m = _RE_LEVEL_RU.match(msg) or _RE_LEVEL_EN.match(msg)
            if m:
                try:
                    lvl = int(m.group(3))
                except ValueError:
                    lvl = 0
                if 1 <= lvl <= 100:
                    character = m.group(1)
                    level = lvl

    return {
        "zone": zone,
        "zone_kind": zone_kind,
        "act": resolve_act(zone),
        "level": level,
        "character": character,
    }


def _decode_log(raw: bytes) -> str:
    if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        try:
            return raw.decode("utf-16", errors="replace")
        except Exception:
            pass
    text = raw.decode("utf-8", errors="replace")
    if text.count("\x00") > 20:
        try:
            text = raw.decode("utf-16-le", errors="replace")
        except Exception:
            pass
    return text


def _tail_text(path: Path, nbytes: int, size: int) -> str:
    start = max(0, size - nbytes)
    with open(path, "rb") as fh:
        fh.seek(start)
        raw = fh.read()
    text = _decode_log(raw)
    if start > 0:
        nl = text.find("\n")
        if nl >= 0:
            text = text[nl + 1:]
    return text


def read_log(log_path: str | None = None) -> dict:
    """Читает хвост Client.txt. Возвращает zone/act/level/character/error/path."""
    out: dict = {
        "zone": None,
        "act": None,
        "level": None,
        "character": None,
        "error": None,
        "path": None,
    }

    path: Path | None = None
    if log_path:
        try:
            path = Path(str(log_path)).expanduser()
        except Exception:
            path = None
        if path is None or not path.is_file():
            out["error"] = (
                f"Файл лога не найден: {log_path}. "
                "Проверь путь в auto_config.json → client_log."
            )
            return out
    else:
        for cand in _candidate_log_paths():
            try:
                if cand.is_file():
                    path = cand
                    break
            except OSError:
                continue
        if path is None:
            out["error"] = (
                "Лог игры Path of Exile 2 (Client.txt) не найден в папках Steam и "
                "Grinding Gear Games на дисках C–F. Если игра установлена в другое место — "
                'укажи путь к Client.txt в auto_config.json в поле "client_log".'
            )
            return out

    out["path"] = str(path)
    try:
        size = path.stat().st_size
    except OSError as exc:
        out["error"] = f"Не удалось открыть лог игры: {exc}"
        return out

    best: dict = {"zone": None, "zone_kind": None, "act": None, "level": None, "character": None}
    try:
        for window in LOG_TAIL_WINDOWS:
            text = _tail_text(path, window, size)
            res = parse_log_text(text)
            best = res
            if res["zone"] is not None or window >= size:
                break
    except OSError as exc:
        out["error"] = f"Не удалось прочитать лог игры: {exc}"
        return out

    out["zone"] = best.get("zone")
    out["act"] = best.get("act")
    out["level"] = best.get("level")
    out["character"] = best.get("character")

    if out["zone"] is None and out["level"] is None:
        out["error"] = (
            f"В логе игры ({path}) не нашлось ни строки входа в зону, ни сообщения "
            "о повышении уровня (проверено до 4 МБ с конца файла)."
        )
    return out


# ---------------------------------------------------------------------------
# Лента сессии из лога (session_stats)
# ---------------------------------------------------------------------------

# хвост лога, который разбираем для ленты сессии (~1 МБ ≈ несколько часов игры)
SESSION_TAIL_BYTES = 1024 * 1024
# Эвристика «времени в игре»: каждая пара соседних строк лога с таймстемпами
# в хвосте даёт отрезок времени. Разрыв больше SESSION_MAX_GAP_SEC (30 мин) —
# это пауза / выход из игры, такой отрезок пропускается целиком. Отрезок
# длиннее SESSION_CAP_SEC (15 мин) засчитывается максимум как 15 минут.
# Отрезок, пересёкший полночь, делится пропорционально между днями.
SESSION_MAX_GAP_SEC = 30 * 60
SESSION_CAP_SEC = 15 * 60
SESSION_EVENTS_LIMIT = 15
SESSION_ZONES_LIMIT = 5
SESSION_LEVELUPS_LIMIT = 20

_RE_LOG_TS = re.compile(r"^(\d{4})/(\d{2})/(\d{2}) (\d{2}):(\d{2}):(\d{2}) ")
_RE_DEATH_RU = re.compile(
    r"^:?\s*(\S+)\s+(?:был[а]?\s+повержен[а]?|погиб[ла]?)\.?\s*$"
)
_RE_DEATH_EN = re.compile(
    r"^:?\s*(\S+)\s+(?:has been slain|was slain|has died)\.?\s*$",
    re.IGNORECASE,
)


def _session_empty(error: str | None = None) -> dict:
    return {
        "ok": False,
        "error": error,
        "today_minutes": 0,
        "total_minutes": 0,
        "today": date.today().isoformat(),
        "last_events": [],
        "top_zones": [],
        "zones_today": [],
        "level_ups": [],
        "zone": None,
        "act": None,
        "character": None,
    }


def _session_log_path(client_log, use_config):
    """Путь к Client.txt: аргумент → auto_config.json → типовые пути.

    Возвращает (Path, None) или (None, понятная русская причина).
    """
    log_arg = client_log
    if not log_arg and use_config:
        cfg = load_config()
        raw_log = cfg.get("client_log")
        if raw_log:
            try:
                lp = Path(str(raw_log)).expanduser()
                if not lp.is_absolute():
                    lp = BASE_DIR / lp
                log_arg = str(lp)
            except Exception:
                log_arg = None
    if log_arg:
        try:
            path = Path(str(log_arg)).expanduser()
        except Exception:
            path = None
        if path is None or not path.is_file():
            return None, (
                f"Файл лога не найден: {log_arg}. "
                "Проверь путь в auto_config.json → client_log."
            )
        return path, None
    for cand in _candidate_log_paths():
        try:
            if cand.is_file():
                return cand, None
        except OSError:
            continue
    return None, (
        "Лог игры Path of Exile 2 (Client.txt) не найден в папках Steam и "
        "Grinding Gear Games на дисках C–F. Если игра установлена в другое место — "
        'укажи путь к Client.txt в auto_config.json в поле "client_log".'
    )


def _split_by_days(start_ts: float, end_ts: float) -> list[tuple[date, float]]:
    """Разбить отрезок [start_ts, end_ts] по локальным полуночам → [(дата, секунды)]."""
    out: list[tuple[date, float]] = []
    cur = start_ts
    while cur < end_ts:
        d = datetime.fromtimestamp(cur)
        nxt_day = d.date() + timedelta(days=1)
        next_mid = datetime(nxt_day.year, nxt_day.month, nxt_day.day).timestamp()
        end = min(next_mid, end_ts)
        if end <= cur:  # защита от странных часовых поясов/перевода часов
            end = end_ts
        out.append((d.date(), end - cur))
        cur = end
    return out


def session_stats(client_log: str | None = None, use_config: bool = True) -> dict:
    """Статистика игры по хвосту Client.txt. Никогда не бросает исключений.

    Возвращает JSON-сериализуемый словарь:

        {
          "ok": bool, "error": str | None,
          "today_minutes": int,      # минут в игре сегодня (локальная дата системы)
          "total_minutes": int,      # минут в игре за весь разобранный хвост лога
          "today": "YYYY-MM-DD",
          "last_events": [           # новые сверху, до 15
            {"ts": int, "time": "ЧЧ:ММ", "kind": "zone"|"level"|"death"|"other",
             "text": str, ...}
          ],
          "top_zones": [             # до 5 зон за весь хвост, по убыванию времени
            {"zone": str, "act": str | None, "minutes": int, "seconds": int}
          ],
          "zones_today": [... то же самое, но только за сегодня ...],
          "level_ups": [             # новые сверху, до 20
            {"ts": int, "time": "ЧЧ:ММ", "level": int, "text": "Уровень N"}
          ],
          "zone": str | None,        # последняя зона из лога
          "act": str | None,
          "character": str | None,   # имя из последнего левел-апа
        }

    Что парсится (русский и английский Client.txt PoE 2 1.0, хвост ~1 МБ):
      - вход в зону: ``[SCENE] Set Source [<Зона>]`` (основной сигнал, служебные
        ``(null)`` / ``(unknown)`` / заставки «Акт N» пропускаются),
        ``[LOADING SCREEN] (<Зона>) Duration``, ``You have entered <Зона>.`` /
        ``Вы вошли в <Зона>.``;
      - левел-ап: ``: Name (Class) достигает N уровня`` / ``... is now level N``;
      - смерть: ``: Name был повержен.`` / ``: Name has been slain.``;
      - строки чата (``] #`` и ``] $``) и строки без таймстемпа не учитываются.

    Эвристика времени в игре: идём по строкам с таймстемпом ``YYYY/MM/DD HH:MM:SS``
    по порядку; каждая пара соседних строк даёт отрезок. Если разрыв больше
    SESSION_MAX_GAP_SEC (30 мин) — считаем, что игра закрыта/пауза, отрезок не
    идёт в зачёт. Иначе в зачёт идёт min(разрыв, SESSION_CAP_SEC = 15 мин).
    Время отрезка относится к зоне, активной до текущей строки; отрезок через
    полночь делится между днями пропорционально. «Сегодня» — локальная дата
    системы (date.today()); если лог старее, today_minutes будет 0.
    """
    out = _session_empty()
    try:
        path, err = _session_log_path(client_log, use_config)
        if path is None:
            out["error"] = err or "Лог игры не найден."
            return out
        try:
            size = path.stat().st_size
            text = _tail_text(path, min(size, SESSION_TAIL_BYTES), size)
        except OSError as exc:
            out["error"] = f"Не удалось прочитать лог игры: {exc}"
            return out

        today = date.today()
        prev_ts: float | None = None
        current_key: str | None = None
        last_event_key: str | None = None
        last_zone_name: str | None = None
        character: str | None = None
        total_sec = 0.0
        today_sec = 0.0
        zones: dict[str, dict] = {}
        events: list[dict] = []
        level_ups: list[dict] = []

        for line in text.splitlines():
            m_ts = _RE_LOG_TS.match(line)
            if not m_ts:
                continue
            try:
                y, mo, d, hh, mm, ss = (int(x) for x in m_ts.groups())
                ts = datetime(y, mo, d, hh, mm, ss).timestamp()
            except (ValueError, OverflowError, OSError):
                continue

            # 1) время между прошлой строкой и этой — в активную до этого зону
            if prev_ts is not None and ts > prev_ts:
                gap = ts - prev_ts
                if gap <= SESSION_MAX_GAP_SEC:
                    counted = gap if gap <= SESSION_CAP_SEC else float(SESSION_CAP_SEC)
                    total_sec += counted
                    if current_key is not None:
                        zones[current_key]["seconds"] += counted
                    for day, part in _split_by_days(prev_ts, ts):
                        if day != today:
                            continue
                        share = counted * (part / gap)
                        today_sec += share
                        if current_key is not None:
                            zones[current_key]["today"] += share
            prev_ts = ts

            # строки чата не считаем сигналами ленты
            if "] #" in line or "] $" in line:
                continue
            time_str = f"{hh:02d}:{mm:02d}"

            # 2) вход в зону
            zone_name: str | None = None
            if "[SCENE] Set Source [" in line:
                m_z = _RE_SCENE.search(line)
                if m_z:
                    zone_name = m_z.group(1).strip()
            elif "[LOADING SCREEN]" in line:
                m_z = _RE_LOADING.search(line)
                if m_z:
                    zone_name = m_z.group(1).strip()
            elif ("entered" in line) or ("вошли" in line):
                m_z = _RE_ENTERED.search(line)
                if m_z:
                    zone_name = m_z.group(1).strip().rstrip(".")
            if zone_name and _is_placeholder(zone_name):
                zone_name = None
            if zone_name:
                key = _norm(zone_name)
                if key:
                    if key != current_key:
                        current_key = key
                        if key not in zones:
                            zones[key] = {
                                "zone": zone_name,
                                "seconds": 0.0,
                                "today": 0.0,
                            }
                        last_zone_name = zones[key]["zone"]
                    if key != last_event_key:
                        last_event_key = key
                        act = resolve_act(zone_name)
                        text_ev = f"{act} · {zone_name}" if act else zone_name
                        events.append(
                            {
                                "ts": int(ts),
                                "time": time_str,
                                "kind": "zone",
                                "text": text_ev,
                                "zone": zone_name,
                                "act": act,
                            }
                        )
                    continue

            # 3) левел-ап и смерть — системные строки после "] "
            if "] " not in line:
                continue
            msg = line.split("] ", 1)[1].strip()
            if not msg:
                continue

            if "(" in msg and ")" in msg:
                m_lvl = _RE_LEVEL_RU.match(msg) or _RE_LEVEL_EN.match(msg)
                if m_lvl:
                    try:
                        lvl = int(m_lvl.group(3))
                    except ValueError:
                        lvl = 0
                    if 1 <= lvl <= 100:
                        character = m_lvl.group(1)
                        text_lvl = f"Уровень {lvl}"
                        events.append(
                            {
                                "ts": int(ts),
                                "time": time_str,
                                "kind": "level",
                                "text": text_lvl,
                                "level": lvl,
                            }
                        )
                        level_ups.append(
                            {
                                "ts": int(ts),
                                "time": time_str,
                                "level": lvl,
                                "text": text_lvl,
                            }
                        )
                    continue

            m_death = _RE_DEATH_RU.match(msg) or _RE_DEATH_EN.match(msg)
            if m_death:
                who = m_death.group(1).strip()
                events.append(
                    {
                        "ts": int(ts),
                        "time": time_str,
                        "kind": "death",
                        "text": f"Погиб: {who}",
                        "character": who,
                    }
                )

        if prev_ts is None:
            out["error"] = (
                f"В логе игры ({path}) нет строк с датой и временем — "
                "похоже, файл пуст или ещё не заполнен."
            )
            return out

        def zone_list(source: dict[str, dict], field: str) -> list[dict]:
            rows = []
            for z in source.values():
                secs = z[field]
                if secs <= 0:
                    continue
                minutes = round(secs / 60.0)
                rows.append(
                    (
                        secs,
                        {
                            "zone": z["zone"],
                            "act": resolve_act(z["zone"]),
                            "minutes": minutes,
                            "seconds": round(secs),
                        },
                    )
                )
            rows.sort(key=lambda item: (-item[0], item[1]["zone"]))
            return [item[1] for item in rows[:SESSION_ZONES_LIMIT]]

        out.update(
            {
                "ok": True,
                "error": None,
                "today_minutes": round(today_sec / 60.0),
                "total_minutes": round(total_sec / 60.0),
                "today": today.isoformat(),
                "last_events": events[-SESSION_EVENTS_LIMIT:][::-1],
                "top_zones": zone_list(zones, "seconds"),
                "zones_today": zone_list(zones, "today"),
                "level_ups": level_ups[-SESSION_LEVELUPS_LIMIT:][::-1],
                "zone": last_zone_name,
                "act": resolve_act(last_zone_name),
                "character": character,
            }
        )
        return out
    except Exception as exc:  # последняя линия обороны — наружу не летит
        return _session_empty(f"Внутренняя ошибка статистики сессии: {exc}")


# ---------------------------------------------------------------------------
# Профиль pathofexile.com
# ---------------------------------------------------------------------------

_ACCOUNT_RE = re.compile(r"^[A-Za-z0-9_\-\.#]{2,64}$")


def _http_json(url: str, headers: dict | None = None, timeout: float = API_TIMEOUT):
    """GET url → (status, data | None, error | None). Исключений не бросает."""
    hdrs = {"Accept": "application/json", "User-Agent": USER_AGENT}
    if headers:
        hdrs.update(headers)
    try:
        req = urllib.request.Request(url, headers=hdrs, method="GET")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = getattr(resp, "status", 200) or 200
            raw = resp.read(MAX_HTTP_BYTES)
    except urllib.error.HTTPError as exc:
        status = exc.code
        try:
            raw = exc.read(200_000)
        except Exception:
            raw = b""
    except urllib.error.URLError as exc:
        return 0, None, f"нет связи с pathofexile.com ({getattr(exc, 'reason', exc)})"
    except Exception as exc:  # таймаут, обрыв и т.п.
        return 0, None, f"сетевая ошибка ({exc.__class__.__name__})"

    if not raw:
        return status, None, f"pathofexile.com ответил {status} с пустым ответом"

    text = raw.decode("utf-8", errors="replace")
    try:
        return status, json.loads(text), None
    except ValueError:
        low = text.lstrip()[:300].lower()
        if "<html" in low or "<!doctype" in low:
            return status, None, (
                f"pathofexile.com ответил {status} HTML-страницей вместо JSON "
                "(Cloudflare или страница входа)"
            )
        return status, None, f"pathofexile.com ответил {status} не-JSON"


def _describe_http_error(status: int, data) -> str:
    detail = ""
    if isinstance(data, dict):
        err = data.get("error")
        if isinstance(err, dict):
            detail = str(err.get("message") or "").strip()
        elif isinstance(err, str):
            detail = err.strip()
    base = f"pathofexile.com ответил {status}"
    if status == 401:
        return base + ": нужен вход в аккаунт (OAuth-токен)"
    if status == 403:
        return base + ": публичный список персонажей закрыт, нужен вход в аккаунт"
    if status == 404:
        return base + ": аккаунт не найден"
    if status == 429:
        return base + ": слишком много запросов, попробуй позже"
    if status >= 500:
        return base + ": сервер pathofexile.com недоступен"
    return base + (f": {detail}" if detail else "")


def _pick_character(items) -> tuple[str, int] | None:
    """Персонаж с максимальным уровнем (при равенстве — последний в списке)."""
    if not isinstance(items, list):
        return None
    best: tuple[str, int] | None = None
    for it in items:
        if not isinstance(it, dict):
            continue
        name = it.get("name")
        lvl = it.get("level")
        if name is None or lvl is None:
            continue
        try:
            lvl_i = int(lvl)
        except (TypeError, ValueError):
            continue
        if not (1 <= lvl_i <= 100):
            continue
        if best is None or lvl_i >= best[1]:
            best = (str(name), lvl_i)
    return best


def fetch_profile(account: str | None, timeout: float = API_TIMEOUT) -> dict:
    """Уровень и имя персонажа с pathofexile.com. Возвращает level/character/error."""
    out: dict = {"level": None, "character": None, "error": None}
    account = (account or "").strip()

    # 1) Официальный OAuth API (если в окружении есть токен). Значение токена не светим.
    token = os.environ.get("POE_API_TOKEN", "").strip()
    if token:
        status, data, err = _http_json(
            "https://api.pathofexile.com/character/poe2",
            {"Authorization": "Bearer " + token},
            timeout,
        )
        if err:
            out["error"] = "официальный профиль: " + err
            return out
        if status >= 400 or not isinstance(data, dict):
            out["error"] = "официальный профиль: " + _describe_http_error(status, data)
            return out
        picked = _pick_character(data.get("characters"))
        if not picked:
            out["error"] = "официальный профиль: в ответе нет персонажей PoE 2 с уровнем"
            return out
        out["character"], out["level"] = picked
        return out

    if not account:
        return out

    if not _ACCOUNT_RE.match(account):
        out["error"] = "ник аккаунта выглядит некорректно (ожидаются латиница, цифры, _ - . #)"
        return out

    # 2) Старый публичный эндпоинт (сейчас без сессии отдаёт 403 — не падаем).
    url = (
        "https://www.pathofexile.com/character-window/get-characters?accountName="
        + urllib.parse.quote(account, safe="")
    )
    headers = {
        "Referer": "https://www.pathofexile.com/",
        "Origin": "https://www.pathofexile.com",
    }
    sessid = os.environ.get("POE_SESSID", "").strip()
    if sessid:
        headers["Cookie"] = "POESESSID=" + sessid

    status, data, err = _http_json(url, headers, timeout)
    if err:
        out["error"] = err
        return out
    if status >= 400:
        out["error"] = _describe_http_error(status, data)
        return out

    if isinstance(data, list):
        items = data
    elif isinstance(data, dict) and isinstance(data.get("characters"), list):
        items = data["characters"]
    elif isinstance(data, dict) and data.get("error"):
        out["error"] = _describe_http_error(status, data)
        return out
    else:
        out["error"] = "неожиданный формат ответа pathofexile.com"
        return out

    picked = _pick_character(items)
    if not picked:
        out["error"] = "в ответе pathofexile.com нет персонажей (аккаунт пуст или профиль скрыт)"
        return out
    out["character"], out["level"] = picked
    return out


# ---------------------------------------------------------------------------
# Публичная функция
# ---------------------------------------------------------------------------

def detect(
    account: str | None = None,
    client_log: str | None = None,
    use_config: bool = True,
    api_timeout: float = API_TIMEOUT,
) -> dict:
    """Определяет уровень/акт/зону персонажа. Никогда не бросает исключений."""
    result: dict = {
        "ok": False,
        "level": None,
        "act": None,
        "zone": None,
        "character": None,
        "source": "none",
        "error": None,
        "api_error": None,
    }
    try:
        cfg = load_config() if use_config else {}

        acct = account
        if acct is None or not str(acct).strip():
            acct = cfg.get("account")
        acct = str(acct).strip() if acct else None

        log_arg = client_log
        if not log_arg and use_config:
            raw_log = cfg.get("client_log")
            if raw_log:
                try:
                    lp = Path(str(raw_log)).expanduser()
                    if not lp.is_absolute():
                        lp = BASE_DIR / lp
                    log_arg = str(lp)
                except Exception:
                    log_arg = None

        try:
            log_res = read_log(log_arg)
        except Exception as exc:
            log_res = {
                "zone": None, "act": None, "level": None, "character": None,
                "error": f"Ошибка чтения лога игры: {exc}", "path": None,
            }

        api_res: dict = {"level": None, "character": None, "error": None}
        if acct or os.environ.get("POE_API_TOKEN", "").strip():
            try:
                api_res = fetch_profile(acct, api_timeout)
            except Exception as exc:
                api_res = {
                    "level": None, "character": None,
                    "error": f"ошибка запроса профиля ({exc.__class__.__name__})",
                }

        level = log_res.get("level")
        character = log_res.get("character")
        if level is None and api_res.get("level") is not None:
            level = api_res.get("level")
            character = api_res.get("character")

        zone = log_res.get("zone")
        act = log_res.get("act") or resolve_act(zone)

        log_has = bool(zone or log_res.get("level") is not None)
        api_has = api_res.get("level") is not None
        if log_has and api_has:
            source = "log+api"
        elif log_has:
            source = "log"
        elif api_has:
            source = "api"
        else:
            source = "none"

        ok = bool(act or zone or level is not None)

        result.update(
            {
                "ok": ok,
                "level": level,
                "act": act,
                "zone": zone,
                "character": character,
                "source": source,
                "api_error": api_res.get("error"),
            }
        )

        if not ok:
            parts: list[str] = []
            if log_res.get("error"):
                parts.append(str(log_res["error"]))
            if api_res.get("error"):
                parts.append("Профиль pathofexile.com: " + str(api_res["error"]))
            if not parts:
                parts.append(
                    "Не удалось определить ни зону из лога игры, ни уровень из профиля pathofexile.com."
                )
            result["error"] = " ".join(parts)
        return result
    except Exception as exc:  # последняя линия обороны — наружу не летит
        result["ok"] = False
        result["source"] = "none"
        result["error"] = f"Внутренняя ошибка автоуровня: {exc}"
        return result


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main(argv: list[str] | None = None) -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
    except Exception:
        pass
    args = list(sys.argv[1:] if argv is None else argv)
    account = None
    client_log = None
    use_config = True
    i = 0
    while i < len(args):
        a = args[i]
        if a == "--log" and i + 1 < len(args):
            client_log = args[i + 1]
            i += 2
            continue
        if a == "--no-config":
            use_config = False
            i += 1
            continue
        if account is None and not a.startswith("--"):
            account = a
        i += 1
    if "--session" in args:
        data = session_stats(client_log=client_log, use_config=use_config)
        print(json.dumps(data, ensure_ascii=False, indent=2))
        return 0
    data = detect(account=account, client_log=client_log, use_config=use_config)
    print(json.dumps(data, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
