/* features/glossary.js — «Словарь новичка»: панель в #slot-footer, инлайн-термины в #now/#road
   и поповер с определением в #slot-layer. Подключается после app.js; использует только
   window.BuildApp (v1) и слоты #slot-footer / #slot-layer. Стили встроены в этот же файл. */
(function(){
  'use strict';

  var App = window.BuildApp;
  var doc = document;

  /* ======================= ТЕРМИНЫ =======================
     forms — словоформы для поиска в русском тексте: регистр не важен, совпадение с начала слова.
     Суффикс "$" в form — только целая словоформа (защита от «личный» вместо «лич» и от обрубков слов).
     Для терминов с официальным русским названием оставлено несколько английских форм-запасок
     (Glory, Rage, Frenzy Charges, weapon set, leech, DPS) — на случай, если в тексте они ещё не переведены.
     aliases — скрытые старые английские имена, только для поиска в панели (в тексте не видны). */
  var TERMS = [
    /* ---------- общие термины ---------- */
    {
      id: 'resists',
      name: 'Сопротивления (резисты)',
      def: 'Защита от стихий: огня, холода и молнии, а также отдельно от хаоса. К концу кампании держи огонь, холод и молнию на 75% — после Акта 3 игра снижает их на 20%.',
      forms: ['резист$', 'резиста$', 'резисту$', 'резистом$', 'резисте$', 'резисты$', 'резистов$', 'резистам$', 'резистами$', 'резистах$',
        'сопротивление$', 'сопротивления$', 'сопротивлению$', 'сопротивлением$', 'сопротивлении$',
        'сопротивлений$', 'сопротивлениям$', 'сопротивлениями$', 'сопротивлениях$', 'огонь-рез'],
      aliases: ['resists', 'resistances']
    },
    {
      id: 'spirit',
      name: 'Дух',
      def: 'Ресурс, за который включаются постоянные навыки вроде «Вестника пепла» или «Берсерка». Дух дают за квесты и боссов (например, по +30 за некоторых), поэтому чем его больше, тем больше усилений можно держать.',
      forms: ['дух$', 'духа$', 'духу$', 'духом$', 'духе$', 'духи$', 'духов$', 'духам$', 'духами$', 'духах$'],
      aliases: ['spirit']
    },
    {
      id: 'stance',
      name: 'Оружие наизготовку (стойка)',
      def: 'Боевое состояние Дуэлянта: «Окровавленный клинок», если его держать, переводит в стойку, и следующие приёмы бьют сильнее — «Заряженный разрез» в стойке превращается во вращающийся удар с электрическими снарядами. Большинство навыков тратят стойку, но крики можно использовать, не выходя из неё.',
      forms: ['оружие наизготовку', 'оружия наизготовку', 'оружию наизготовку', 'оружием наизготовку', 'оружии наизготовку',
        'стойка$', 'стойке$', 'стойку$', 'стойки$', 'стойкой$', 'стойкою$', 'стоек$', 'стойкам$', 'стойками$', 'стойках$', 'ready stance'],
      aliases: ['stance', 'ready stance']
    },
    {
      id: 'weapon-set',
      name: 'Набор оружия',
      def: 'Комплект оружия, за которым закреплены навыки: персонаж сам достаёт нужный набор, когда применяет навык. В билде их три — меч под «Вихрь», двуруч под «Разрубатель миров» и молот с «Наскоком» в третьем наборе, который открывает Manifold Master.',
      forms: ['набор оружия', 'набора оружия', 'набору оружия', 'набором оружия', 'наборе оружия',
        'наборы оружия', 'наборов оружия', 'наборам оружия', 'наборами оружия', 'наборах оружия', 'weapon set', 'weapon-set'],
      aliases: ['weapon set']
    },
    {
      id: 'ascendancy',
      name: 'Восхождение',
      def: 'Подкласс персонажа, который открывается за испытания (Сехем, Хаос и другие). Очки восхождения (всего 8) тратятся на его пассивки; у Дуэлянта это «Мастер оружия».',
      forms: ['восхождение$', 'восхождения$', 'восхождению$', 'восхождением$', 'восхождении$',
        'восхождений$', 'восхождениям$', 'восхождениями$', 'восхождениях$'],
      aliases: ['ascendancy']
    },
    {
      id: 'sekhemas',
      name: 'Испытание Сехем',
      def: 'Первое испытание восхождения: подъём по этажам с ловушками и испытаниями, открывается в Акте 2 по ходу сюжета. За первое прохождение даёт 2 очка восхождения; не получилось — вернись через 2–3 уровня.',
      forms: ['испытание сехем', 'испытания сехем', 'испытанию сехем', 'испытанием сехем', 'испытании сехем', 'испытаний сехем', 'сехем$',
        'испытание сехмет', 'испытания сехмет', 'испытанию сехмет', 'испытанием сехмет', 'испытании сехмет', 'испытаний сехмет',
        'сехмет$', 'сехметы$', 'сехметам$', 'сехметами$', 'сехметах$'],
      aliases: ['sekhemas', 'trial of the sekhemas', 'сехмет']
    },
    {
      id: 'chaos-trials',
      name: 'Испытания Хаоса',
      def: 'Второе испытание восхождения в Акте 3: четыре испытания подряд, а ключ входа выпадает с босса. За первое прохождение — ещё 2 очка восхождения.',
      forms: ['испытание хаоса', 'испытания хаоса', 'испытанию хаоса', 'испытанием хаоса', 'испытании хаоса',
        'испытаний хаоса', 'испытаниям хаоса', 'испытаниями хаоса', 'испытаниях хаоса'],
      aliases: ['chaos trials', 'trial of chaos']
    },
    {
      id: 'leech',
      name: 'Лич (похищение жизни)',
      def: 'Возврат здоровья за нанесённый урон: часть урона от твоих ударов возвращается тебе жизнью. В билде лич работает от огня благодаря «Артефактам ваал» — поэтому он так важен вместе с самоподжогом «Жертвы Оро».',
      forms: ['лич$', 'лича$', 'личу$', 'личем$', 'личе$', 'похищение$', 'похищения$', 'похищению$', 'похищением$', 'похищении$', 'leech$'],
      aliases: ['leech']
    },
    {
      id: 'charm',
      name: 'Оберег',
      def: 'Предмет в поясе, который сам срабатывает при условии и на время даёт эффект, расходуя заряды (они восстанавливаются у колодцев и за убийства). В билде «Избранник Нгамаху» — рубиновый оберег, дающий свирепость, когда по тебе попадают огнём.',
      forms: ['оберег$', 'оберега$', 'оберегу$', 'оберегом$', 'обереге$', 'обереги$', 'оберегов$', 'оберегам$', 'оберегами$', 'оберегах$'],
      aliases: ['charm', 'charms']
    },
    {
      id: 'alch',
      name: 'Сфера Алхимии',
      def: 'Валюта, которая превращает обычный предмет в редкий (жёлтый) со случайными свойствами. В кампании трать её только на оружие — например, на двуручный меч 16+ уровня.',
      forms: ['сфера алхимии', 'сферы алхимии', 'сфере алхимии', 'сферу алхимии', 'сферой алхимии', 'сферою алхимии',
        'сфер алхимии', 'сферам алхимии', 'сферами алхимии', 'сферах алхимии'],
      aliases: ['orb of alchemy', 'alch']
    },
    {
      id: 'rage',
      name: 'Свирепость (ярость)',
      def: 'Боевой ресурс, который копится от атак и криков (в билде — камень «Свирепость», «Клич преисподней» и оберег «Избранник Нгамаху») и усиливает удары. «Боевой транс» поднимает максимум свирепости, а «Берсерк» делает её эффект сильнее.',
      forms: ['свирепость$', 'свирепости$', 'свирепостью$', 'rage$'],
      aliases: ['rage']
    },
    {
      id: 'frenzy',
      name: 'Заряды ярости',
      def: 'Заряды-топливо: сами по себе ничего не дают, но нужны для усиленных приёмов. «Кровавый угар» и «Жертва Оро» (на максимуме зарядов) их набирают, а «Отдающиеся удары» тратят все заряды, чтобы копии повторили следующий удар; «Постоянный заряд» даёт шанс их не потратить.',
      forms: ['заряд ярости', 'заряда ярости', 'заряду ярости', 'зарядом ярости', 'заряде ярости',
        'заряды ярости', 'зарядов ярости', 'зарядам ярости', 'зарядами ярости', 'зарядах ярости', 'frenzy charges', 'frenzy charge'],
      aliases: ['frenzy charges', 'frenzy charge', 'frenzy']
    },
    {
      id: 'glory',
      name: 'Слава',
      def: 'Ресурс для сильных условных навыков, который копится у каждого из них по-своему. «Песчаный взрыв» требует 100 славы и копится ударами, «Клич предков» — тоже 100, но славу дают подожжённые враги.',
      forms: ['слава$', 'славы$', 'славе$', 'славу$', 'славой$', 'славою$', 'glory$'],
      aliases: ['glory']
    },
    {
      id: 'shock',
      name: 'Шок и шоковая земля',
      def: 'Шок — состояние от молнии: враг получает на 20% больше урона. Шоковая земля — лужа, которая шокает всех, кто в неё встал; «Проводящий клинок» оставляет её под боссом, чтобы следующие удары били больнее.',
      forms: ['шок-лужа$', 'шок-лужи$', 'шок-лужу$', 'шок-луже$', 'шок-лужей$', 'шок-лужой$', 'шок-лужою$',
        'шок-земля$', 'шок-земли$', 'шок-землю$', 'шок-земле$', 'шок-землёй$', 'шок-землей$',
        'шоковая земля$', 'шоковой земли$', 'шоковую землю$', 'шоковой земле$',
        'шоковая$', 'шоковой$', 'шоковую$', 'шоковою$', 'шоковое$', 'шоковые$', 'шоковых$', 'шоковым$', 'шоковыми$',
        'шок$', 'шока$', 'шоку$', 'шоком$', 'шоке$', 'шоки$', 'шоков$'],
      aliases: ['shock', 'shocked ground']
    },
    {
      id: 'ignite',
      name: 'Поджог',
      def: 'Состояние от огня: враг горит и получает урон со временем. «Жертва Оро» всегда поджигает врагов на полном здоровье, а подожжённые враги дают славу для «Клича предков».',
      forms: ['самоподжог$', 'самоподжога$', 'самоподжогу$', 'самоподжогом$', 'самоподжоге$',
        'поджог$', 'поджога$', 'поджогу$', 'поджогом$', 'поджоге$', 'поджоги$', 'поджогов$',
        'поджигает$', 'поджигают$', 'поджигать$', 'поджигая$', 'поджигал$', 'поджигала$', 'поджигали$', 'поджигаешь$', 'поджигаем$',
        'подожжён$', 'подожжённый$', 'подожжённого$', 'подожжённая$', 'подожжённые$', 'подожжённых$', 'подожжённым$', 'подожжёнными$', 'подожжёт$', 'подожжёшь$', 'подожжём$',
        'подожжен$', 'подожженный$', 'подожженного$', 'подожженная$', 'подожженные$', 'подожженных$', 'подожженным$', 'подожженными$', 'подожжет$', 'подожжешь$', 'подожжем$'],
      aliases: ['ignite']
    },
    {
      id: 'dps',
      name: 'Урон в секунду',
      def: 'Сколько урона персонаж в среднем наносит за секунду. Удобная мерка силы билда: гайд ориентирует примерно на 300 тысяч урона в секунду в эндгейме.',
      forms: ['урон в секунду', 'урона в секунду', 'урону в секунду', 'уроном в секунду', 'уроне в секунду', 'dps$'],
      aliases: ['dps', 'damage per second']
    },
    {
      id: 'skill-gem',
      name: 'Камень навыка',
      def: 'Камень, из которого получается активный навык: «Вихрь», «Проводящий клинок», «Вестник пепла» и другие. «Камень духа» — тот же камень, но для навыков, которые резервируют дух.',
      forms: ['камень навыка', 'камня навыка', 'камню навыка', 'камнем навыка', 'камне навыка',
        'камни навыка', 'камней навыка', 'камням навыка', 'камнями навыка', 'камнях навыка',
        'камень духа', 'камня духа', 'камню духа', 'камнем духа', 'камне духа',
        'камни духа', 'камней духа', 'камням духа', 'камнями духа', 'камнях духа'],
      aliases: ['skill gem', 'skill gems']
    },
    {
      id: 'support-gem',
      name: 'Камень поддержки',
      def: 'Камень, который вставляется в сокет навыка и меняет его работу: добавляет урон, скорость, шанс шока и тому подобное (например, «Быстрые атаки», «Свирепость», «Зов предков»).',
      forms: ['камень поддержки', 'камня поддержки', 'камню поддержки', 'камнем поддержки', 'камне поддержки',
        'камни поддержки', 'камней поддержки', 'камням поддержки', 'камнями поддержки', 'камнях поддержки'],
      aliases: ['support gem', 'support gems']
    },
    {
      id: 'links',
      name: 'Связка (сокеты)',
      def: 'Навык вместе с камнями поддержки в его сокетах. В игре поддержки вставляются прямо в окно навыка, а не в дырки на одежде.',
      forms: ['связка$', 'связки$', 'связку$', 'связке$', 'связкой$', 'связкою$', 'связок$', 'связкам$', 'связками$', 'связках$',
        'сокет$', 'сокета$', 'сокету$', 'сокетом$', 'сокете$', 'сокеты$', 'сокетов$', 'сокетам$', 'сокетами$', 'сокетах$'],
      aliases: ['links', 'sockets', 'socket']
    },
    {
      id: 'endgame',
      name: 'Эндгейм',
      def: 'Содержимое после кампании, на 60+ уровнях: карты, боссы и доводка билда. В журнале это последний этап — сначала закрой 54-й уровень и надень «Жертву Оро».',
      forms: ['эндгейм$', 'эндгейма$', 'эндгейму$', 'эндгеймом$', 'эндгейме$'],
      aliases: ['endgame']
    },
    {
      id: 'act',
      name: 'Акт',
      def: 'Глава кампании со своими локациями, боссами и наградами. В журнале этапы идут по актам (от Акта 1 до Акта 6), а после них начинается эндгейм.',
      forms: ['акт$', 'акта$', 'акту$', 'актом$', 'акте$', 'акты$', 'актов$', 'актам$', 'актами$', 'актах$'],
      aliases: ['act']
    },
    {
      id: 'attributes',
      name: 'Атрибуты: Сила, Ловкость, Интеллект',
      def: 'Три характеристики персонажа: они дают здоровье, точность и ману и нужны, чтобы надеть оружие и камни. Например, «Жертва Оро» требует 62 силы и 44 ловкости.',
      forms: ['атрибут$', 'атрибута$', 'атрибуту$', 'атрибутом$', 'атрибуте$', 'атрибуты$', 'атрибутов$', 'атрибутам$', 'атрибутами$', 'атрибутах$',
        'ловкость$', 'ловкости$', 'ловкостью$', 'интеллект$', 'интеллекта$', 'интеллекту$', 'интеллектом$', 'интеллекте$'],
      aliases: ['attributes', 'strength', 'dexterity', 'intelligence']
    },
    {
      id: 'defences',
      name: 'Броня, уклонение, энергощит',
      def: 'Три вида защиты: броня снижает физический урон от ударов, уклонение даёт шанс уклониться от удара, энергощит — дополнительный запас «здоровья», который восстанавливается сам после паузы без урона.',
      forms: ['уклонение$', 'уклонения$', 'уклонению$', 'уклонением$', 'уклонении$',
        'энергощит$', 'энергощита$', 'энергощиту$', 'энергощитом$', 'энергощите$',
        'броня$', 'брони$', 'броне$', 'броню$', 'броней$', 'бронёй$', 'бронею$', 'бронёю$'],
      aliases: ['defences', 'armour', 'evasion', 'energy shield']
    },

    /* ---------- термины билда ---------- */
    {
      id: 'cyclone',
      name: 'Вихрь',
      def: 'Главный навык зачистки: держишь кнопку — персонаж крутится и рубит всё вокруг, попутно двигаясь. Каждую секунду тратит ману, поэтому без «Вечного движения» быстро садится в ноль.',
      forms: ['вихрь$', 'вихря$', 'вихрю$', 'вихрем$', 'вихре$', 'вихри$', 'вихрей$', 'вихрям$', 'вихрями$', 'вихрях$'],
      aliases: ['cyclone']
    },
    {
      id: 'bloodied-blade',
      name: 'Окровавленный клинок',
      def: 'Стартовый удар с мечом: если держать навык, персонаж входит в «Оружие наизготовку». В стойке «Заряженный разрез» и другие приёмы бьют сильнее, поэтому в начале игры цикл такой: «Окровавленный клинок» → «Заряженный разрез».',
      forms: ['окровавленный клинок', 'окровавленного клинка', 'окровавленному клинку', 'окровавленным клинком', 'окровавленном клинке',
        'окровавленный$', 'окровавленного$', 'окровавленному$', 'окровавленным$', 'окровавленном$',
        'окровавленная$', 'окровавленную$', 'окровавленные$', 'окровавленных$', 'окровавленными$'],
      aliases: ['bloodied blade']
    },
    {
      id: 'charged-slash',
      name: 'Заряженный разрез',
      def: 'Основной удар ранней игры: разрез с молнией, а из «Оружия наизготовку» — вращающийся удар с цепными электрическими снарядами. Им бьёшь после «Окровавленного клинка», пока не появился «Вихрь».',
      forms: ['заряженный разрез', 'заряженного разреза', 'заряженному разрезу', 'заряженным разрезом', 'заряженном разрезе',
        'заряженный$', 'заряженного$', 'заряженному$', 'заряженным$', 'заряженном$',
        'заряженная$', 'заряженную$', 'заряженные$', 'заряженных$', 'заряженными$'],
      aliases: ['charged slash']
    },
    {
      id: 'blade-conduit',
      name: 'Проводящий клинок',
      def: 'Навык-молния с перезарядкой: бьёт по площади и оставляет шоковую землю, в которой враги получают больше урона. В билде его кидают первым под босса или толпу, а потом бьют в луже.',
      forms: ['проводящий клинок', 'проводящего клинка', 'проводящему клинку', 'проводящим клинком', 'проводящем клинке',
        'проводящий$', 'проводящего$', 'проводящему$', 'проводящим$', 'проводящем$',
        'проводящая$', 'проводящую$', 'проводящие$', 'проводящих$', 'проводящими$'],
      aliases: ['blade conduit']
    },
    {
      id: 'worldcutter',
      name: 'Разрубатель миров',
      def: 'Тяжёлый удар по площади с зарядкой: чем дольше держишь, тем сильнее, и только с двуручным мечом. В билде стоит во втором наборе оружия и добивает боссов на 41–53 уровнях («Кровавый угар» → «Отдающиеся удары» → «Разрубатель миров»).',
      forms: ['разрубатель миров', 'разрубателя миров', 'разрубателю миров', 'разрубателем миров', 'разрубателе миров',
        'разрубатель$', 'разрубателя$', 'разрубателю$', 'разрубателем$', 'разрубателе$', 'разрубатели$', 'разрубателей$'],
      aliases: ['worldcutter']
    },
    {
      id: 'infernal-step',
      name: 'Адский шаг',
      def: 'Главная кнопка после перехода на «Жертву Оро»: телепортируешься к врагам и сразу бьёшь. Каждое использование даёт заряд «Жертвенного пламени» (до 3) — урона больше, но и сам получаешь по 400 огня за каждый заряд; на 3 зарядах «Жертва Оро» даёт заряд ярости.',
      forms: ['адский шаг', 'адского шага', 'адскому шагу', 'адским шагом', 'адском шаге',
        'адские шаги', 'адских шагов', 'адским шагам', 'адскими шагами', 'адских шагах'],
      aliases: ['infernal step']
    },
    {
      id: 'echoing-strikes',
      name: 'Отдающиеся удары',
      def: 'Усиление с долгой перезарядкой: тратит все заряды ярости, и следующий удар повторяют копии-послеобразы в других местах. Поэтому его жмут только на боссах и редких врагах, а не на пачках.',
      forms: ['отдающиеся удары', 'отдающихся ударов', 'отдающимся ударам', 'отдающимися ударами', 'отдающихся ударах',
        'отдающийся удар', 'отдающегося удара', 'отдающемуся удару', 'отдающимся ударом', 'отдающемся ударе'],
      aliases: ['echoing strikes']
    },
    {
      id: 'infernal-cry',
      name: 'Клич преисподней',
      def: 'Крик с перезарядкой: усиливает следующие атаки огнём, а враги, убитые под ним, взрываются и поджигают соседей. В билде его жмут перед «Адским шагом» — он даёт урон и свирепость.',
      forms: ['клич преисподней', 'клича преисподней', 'кличу преисподней', 'кличем преисподней', 'кличе преисподней', 'кличи преисподней', 'преисподней$'],
      aliases: ['infernal cry']
    },
    {
      id: 'sandblast',
      name: 'Песчаный взрыв',
      def: 'Навык, который срабатывает на 100 славы: создаёт вокруг тебя песчаный диск, который несколько секунд режет врагов рядом. Слава копится от ударов по врагам.',
      forms: ['песчаный взрыв', 'песчаного взрыва', 'песчаному взрыву', 'песчаным взрывом', 'песчаном взрыве',
        'песчаные взрывы', 'песчаных взрывов', 'песчаными взрывами'],
      aliases: ['sandblast']
    },
    {
      id: 'ancestral-cry',
      name: 'Клич предков',
      def: 'Крик за 100 славы (её дают подожжённые враги): на 8 секунд удары усиливаются, а при движении под тобой взрывается земля. Жмут по готовности, когда слава набрана.',
      forms: ['клич предков', 'клича предков', 'кличу предков', 'кличем предков', 'кличе предков', 'кличи предков'],
      aliases: ['ancestral cry']
    },
    {
      id: 'herald-of-ash',
      name: 'Вестник пепла',
      def: 'Постоянная аура за 30 духа: когда твой удар с запасом добивает врага, тот взрывается огнём и поджигает соседей. Включается один раз и работает сама — удобно для пачек.',
      forms: ['вестник пепла', 'вестника пепла', 'вестнику пепла', 'вестником пепла', 'вестнике пепла',
        'вестник$', 'вестника$', 'вестнику$', 'вестником$', 'вестнике$'],
      aliases: ['herald of ash']
    },
    {
      id: 'berserk',
      name: 'Берсерк',
      def: 'Постоянное усиление за 30 духа: повышает эффект свирепости, но пока свирепость не тратится, понемногу съедает здоровье. В билде — усиление урона, когда накоплена свирепость.',
      forms: ['берсерк$', 'берсерка$', 'берсерку$', 'берсерком$', 'берсерке$'],
      aliases: ['berserk']
    },
    {
      id: 'leap-slam',
      name: 'Наскок',
      def: 'Прыжок с молотом: перелетаешь через врагов и препятствия и бьёшь по площади при приземлении. В билде живёт в третьем наборе оружия (молот) — для мобильности.',
      forms: ['наскок$', 'наскока$', 'наскоку$', 'наскоком$', 'наскоке$'],
      aliases: ['leap slam']
    },
    {
      id: 'intimidate',
      name: 'Устрашение',
      def: 'Боевой клич: пугает врагов рядом и усиливает следующие атаки ближнего боя — они вызывают ударную волну при попадании. В билде его жмут перед «Окровавленным клинком» на боссах.',
      forms: ['устрашение$', 'устрашения$', 'устрашению$', 'устрашением$', 'устрашении$'],
      aliases: ['intimidate']
    },
    {
      id: 'parry',
      name: 'Парирование',
      def: 'Защитный приём с баклером или тарджетом: ловишь следующий удар, блокируешь его и отвечаешь быстрой подсечкой, выбивая врага из равновесия. В билде — по желанию, если не хватает урона по боссам.',
      forms: ['парирование$', 'парирования$', 'парированию$', 'парированием$', 'парировании$',
        'парировать$', 'парируешь$', 'парирует$', 'парируя$', 'парируй$'],
      aliases: ['parry']
    },
    {
      id: 'blood-rage',
      name: 'Кровавый угар',
      def: 'Навык с перезарядкой: поглощает всю накопленную свирепость и даёт заряды ярости — шанс зависит от того, сколько свирепости поглощено. В билде его берут примерно к 40 уровню: это главный источник зарядов для «Отдающихся ударов».',
      forms: ['кровавый угар', 'кровавого угара', 'кровавому угару', 'кровавым угаром', 'кровавом угаре'],
      aliases: ['blood rage']
    },
    {
      id: 'oros',
      name: 'Жертва Оро',
      def: 'Уникальный двуручный меч («Сумеречный длинный меч», 54 уровень, 62 силы / 44 ловкости), ради которого всё затевалось: даёт «Адский шаг», полностью переводит урон в огонь и всегда поджигает врагов на полном здоровье. Сам жжёт владельца: каждый «Адский шаг» наносит тебе 400 огня за каждый заряд «Жертвенного пламени» (до 3) — поэтому нужны сопротивление огню, лич и «Избранник Нгамаху».',
      forms: ['жертва оро', 'жертвы оро', 'жертве оро', 'жертву оро', 'жертвой оро', 'жертвою оро', 'оро$'],
      aliases: ['oros sacrifice', "oro's sacrifice", 'oros']
    },
    {
      id: 'ngamahu',
      name: 'Избранник Нгамаху',
      def: 'Уникальный рубиновый оберег: сам срабатывает, когда по тебе попадают огнём, и даёт до максимума свирепость. Так как «Адский шаг» жжёт тебя огнём, оберег заряжается от твоего же удара.',
      forms: ['избранник нгамаху', 'избранника нгамаху', 'избраннику нгамаху', 'избранником нгамаху', 'избраннике нгамаху', 'нгамаху$'],
      aliases: ['ngamahu chosen', "ngamahu's chosen", 'ngamahu']
    },
    {
      id: 'manifold-master',
      name: 'Manifold Master',
      def: 'Пассивка восхождения «Мастер оружия»: даёт третий набор оружия (в билде — молот с «Наскоком») и по одному бесплатному оружейному мастерству на каждый набор.',
      forms: ['manifold master'],
      aliases: ['manifold master']
    },
    {
      id: 'formative-years',
      name: 'Formative Years',
      def: 'Пассивка восхождения «Мастер оружия»: даёт на выбор один из трёх приёмов — «Клинки Чёрной стражи», «Кровь арены» или «Песок дюн». В билде берут «Песок дюн».',
      forms: ['formative years'],
      aliases: ['formative years']
    },
    {
      id: 'sand-of-the-dunes',
      name: 'Песок дюн',
      def: 'Навык, который даёт Formative Years: когда ты тяжёлым ударом оглушаешь врага, появляется песчаный диск и несколько секунд бьёт по площади сам. Работает без кнопки.',
      forms: ['песок дюн', 'песка дюн', 'песку дюн', 'песком дюн', 'песке дюн'],
      aliases: ['sand of the dunes']
    },
    {
      id: 'traditions-of-combat',
      name: 'Традиции боя',
      def: 'Пассивка восхождения «Мастер оружия»: выбор одной из трёх боевых традиций, у каждой свой набор бонусов. В билде берут «Артефакты ваал» ради лича от огня.',
      forms: ['традиции боя', 'традиций боя', 'традициям боя', 'традициями боя', 'традициях боя', 'традицию боя', 'традицией боя', 'традициею боя'],
      aliases: ['traditions of combat']
    },
    {
      id: 'vaal-artefacts',
      name: 'Артефакты ваал',
      def: 'Выбор ваал в «Традициях боя»: огонь тоже лечит тебя через лич (как физический урон), требования к атрибутам оружия снижены на 30%, а удары могут усиливать кровотечение. Главное здесь — лич от огня, который работает вместе с «Жертвой Оро».',
      forms: ['артефакты ваал', 'артефактов ваал', 'артефактам ваал', 'артефактами ваал', 'артефактах ваал',
        'артефакт$', 'артефакта$', 'артефакту$', 'артефактом$', 'артефакте$', 'артефакты$', 'артефактов$', 'артефактам$', 'артефактами$', 'артефактах$'],
      aliases: ['vaal artefacts', 'vaal artifacts']
    },
    {
      id: 'giants-blood',
      name: 'Кровь гиганта',
      def: 'Ключевая пассивка дерева: двуручное оружие можно держать одной рукой — так «Жертву Оро» носят вместе со щитом. Цена: втрое выше требования к атрибутам оружия и вдвое меньше здоровья от силы, поэтому «Артефакты ваал» с их −30% к требованиям очень кстати.',
      forms: ['кровь гиганта', 'крови гиганта', 'кровью гиганта', 'гиганта$'],
      aliases: ["giant's blood", 'giants blood']
    },
    {
      id: 'perpetual-motion',
      name: 'Вечное движение',
      def: 'Пассивка дерева: канальные навыки вроде «Вихря» расходуют ману на 25% эффективнее. Без неё «Вихрь» съедает всю ману, поэтому её берут сразу вместе с навыком на 23 уровне.',
      forms: ['вечное движение', 'вечного движения', 'вечному движению', 'вечным движением', 'вечном движении'],
      aliases: ['perpetual motion']
    },
    {
      id: 'battle-trance',
      name: 'Боевой транс',
      def: 'Пассивка дерева: +8 к максимуму свирепости. По словам авторов гайдов, это большая часть урона билда, поэтому её берут сразу после «Вечного движения».',
      forms: ['боевой транс', 'боевого транса', 'боевому трансу', 'боевым трансом', 'боевом трансе'],
      aliases: ['battle trance']
    },
    {
      id: 'abundance',
      name: 'Изобилие',
      def: 'Один из трёх защитных стилей восхождения «Мастер оружия» — вместе со «Сдержанностью» и «Уловкой»; лич в нём может поднимать здоровье выше максимума. В билде «Изобилие» берут на 60+ уровнях.',
      forms: ['изобилие$', 'изобилия$', 'изобилию$', 'изобилием$', 'изобилии$'],
      aliases: ['abundance']
    }
  ];

  /* Фразы, которые не даём оборачивать (часть других названий, а не наш термин). */
  var AVOID = ['blood rage'];

  var byId = {};
  TERMS.forEach(function(t){ byId[t.id] = t; });

  /* ======================= СТИЛИ ======================= */
  var CSS = [
    /* панель словаря */
    '.gl-panel .sec-head{margin-bottom:6px}',
    '.gl-hint{margin:0 0 12px;color:var(--ink-dim);font-size:13.5px;line-height:1.45}',
    '.gl-filter{display:block;width:100%;max-width:430px;margin:0 0 6px;padding:9px 12px;background:#120e0b;border:1px solid var(--line-2);border-radius:2px;color:var(--ink);font:500 14px/1.3 var(--f-body);outline:none;caret-color:var(--ember)}',
    '.gl-filter::placeholder{color:var(--mute);opacity:.9}',
    '.gl-filter:focus{border-color:var(--ember);box-shadow:0 0 0 2px rgba(255,138,61,.16)}',
    '.gl-cols{columns:2;column-gap:28px;margin-top:6px}',
    '@media (max-width:820px){.gl-cols{columns:1}}',
    '.gl-item{break-inside:avoid;-webkit-column-break-inside:avoid;border-top:1px solid var(--line)}',
    '.gl-item[hidden]{display:none}',
    '.gl-item summary{display:flex;align-items:baseline;gap:9px;padding:8px 0;cursor:pointer;list-style:none;outline:none}',
    '.gl-item summary::-webkit-details-marker{display:none}',
    '.gl-item summary::before{content:"";flex:none;width:5px;height:5px;background:var(--line-2);transform:rotate(45deg) translateY(-1px);transition:background .15s ease}',
    '.gl-item[open] summary::before{background:var(--ember)}',
    '.gl-item summary:hover .gl-name{color:#f0c987}',
    '.gl-item summary:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',
    '.gl-name{font:400 14.5px/1.35 var(--f-display);color:var(--brass);letter-spacing:.01em}',
    '.gl-def{margin:0 0 11px 14px;color:var(--ink-dim);font-size:14px;line-height:1.5}',
    '.gl-empty{margin:10px 0 0;color:var(--mute);font-size:13.5px}',
    '.gl-empty[hidden]{display:none}',

    /* инлайн-термины в тексте */
    '.gl-term{color:inherit;cursor:help;text-decoration:underline dotted rgba(217,178,106,.75);text-decoration-thickness:1px;text-underline-offset:3px;border-radius:2px}',
    '.gl-term:hover{text-decoration-color:var(--ember)}',
    '.gl-term:focus-visible{outline:2px solid var(--ember);outline-offset:2px}',

    /* поповер в #slot-layer */
    '.gl-pop{position:fixed;z-index:70;box-sizing:border-box;width:max-content;max-width:min(320px,calc(100vw - 16px));background:#1e1611;border:1px solid var(--line-2);border-radius:4px;padding:13px 14px;color:var(--ink);box-shadow:0 14px 36px rgba(0,0,0,.6),0 0 0 1px rgba(0,0,0,.35)}',
    '.gl-pop[hidden]{display:none}',
    '.gl-pop-name{margin:0 0 6px;font:400 15px/1.3 var(--f-display);color:var(--brass);letter-spacing:.01em}',
    '.gl-pop-def{margin:0;color:var(--ink);font-size:14px;line-height:1.5}'
  ];

  function injectStyles(){
    if (doc.getElementById('glossary-styles')) return;
    var st = doc.createElement('style');
    st.id = 'glossary-styles';
    st.textContent = CSS.join('\n');
    (doc.head || doc.documentElement).appendChild(st);
  }

  /* ======================= МАТЧИНГ ======================= */
  /* \b в JS не дружит с кириллицей, поэтому границы слова — через Unicode-свойства и lookaround. */
  var WORD = '\\p{L}\\p{N}_';

  function escapeRe(s){
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  var FORMS = TERMS.map(function(t){
    return t.forms.map(function(f){
      var exact = f.charAt(f.length - 1) === '$';
      var body = exact ? f.slice(0, -1) : f;
      var src = '(?<![' + WORD + '])' + escapeRe(body) + (exact ? '(?![' + WORD + '])' : '');
      return new RegExp(src, 'giu');
    });
  });

  var AVOID_RES = AVOID.map(function(ph){
    return new RegExp('(?<![' + WORD + '])' + escapeRe(ph) + '(?![' + WORD + '])', 'giu');
  });

  function avoidSpans(text){
    var spans = [];
    for (var i = 0; i < AVOID_RES.length; i++){
      var re = AVOID_RES[i];
      re.lastIndex = 0;
      var m;
      while ((m = re.exec(text))){
        if (!m[0].length){ re.lastIndex++; continue; }
        spans.push([m.index, m.index + m[0].length]);
      }
    }
    return spans;
  }

  /* Выбирает не пересекающиеся совпадения: раньше по тексту, при равенстве — длиннее;
     каждый термин — не больше одного раза на блок (used). */
  function selectMatches(text, used){
    var cands = [];
    for (var ti = 0; ti < FORMS.length; ti++){
      var list = FORMS[ti];
      for (var fi = 0; fi < list.length; fi++){
        var re = list[fi];
        re.lastIndex = 0;
        var m;
        while ((m = re.exec(text))){
          if (!m[0].length){ re.lastIndex++; continue; }
          cands.push({ start: m.index, end: m.index + m[0].length, ti: ti });
        }
      }
    }
    if (!cands.length) return [];

    var avoids = avoidSpans(text);
    cands.sort(function(a, b){
      return a.start - b.start || (b.end - b.start) - (a.end - a.start) || a.ti - b.ti;
    });

    var out = [], lastEnd = -1;
    for (var i = 0; i < cands.length; i++){
      var c = cands[i];
      if (c.start < lastEnd) continue;
      var id = TERMS[c.ti].id;
      if (used[id]) continue;
      var bad = false;
      for (var j = 0; j < avoids.length; j++){
        if (c.start < avoids[j][1] && c.end > avoids[j][0]){ bad = true; break; }
      }
      if (bad) continue;
      used[id] = true;
      out.push(c);
      lastEnd = c.end;
    }
    return out;
  }

  /* ======================= ОБЁРТКА ТЕКСТА ======================= */
  var SHOW_TEXT = (window.NodeFilter && window.NodeFilter.SHOW_TEXT) || 4;
  /* Внутрь этих элементов не заходим. Текст заданий лежит в label.task > .txt —
     только для него делаем исключение (клики по .gl-term перехватываются ниже). */
  var HARD_SKIP = 'button,a,input,textarea,select,option,script,style,noscript,mark,.tag,.tag-pair,.ru-tag,.ru-name,.task-tag,.gl-term,.gl-pop,.gl-panel,.gl-item';
  var BLOCK_SEL = 'li,p,h1,h2,h3,h4,.txt,.skill-role,.weapon-line,.lead,.clean-debts,.sec-head,.skill-name';

  function isSkipped(el){
    if (el.closest(HARD_SKIP)) return true;
    var lab = el.closest('label');
    if (lab && !(lab.classList.contains('task') && el.closest('.txt'))) return true;
    return false;
  }

  function eligibleTextNodes(root){
    var res = [];
    var walker = doc.createTreeWalker(root, SHOW_TEXT, null, false);
    var n;
    while ((n = walker.nextNode())){
      if (!n.nodeValue || !/\S/.test(n.nodeValue)) continue;
      var p = n.parentElement;
      if (!p) continue;
      if (isSkipped(p)) continue;
      res.push(n);
    }
    return res;
  }

  var processedBlocks = new WeakSet();

  function wrapTextNode(node, matches){
    var text = node.nodeValue;
    var frag = doc.createDocumentFragment();
    var pos = 0;
    for (var i = 0; i < matches.length; i++){
      var m = matches[i];
      if (m.start > pos) frag.appendChild(doc.createTextNode(text.slice(pos, m.start)));
      var sp = doc.createElement('span');
      sp.className = 'gl-term';
      sp.setAttribute('tabindex', '0');
      sp.setAttribute('role', 'button');
      sp.setAttribute('data-term', TERMS[m.ti].id);
      sp.setAttribute('aria-haspopup', 'dialog');
      sp.setAttribute('aria-expanded', 'false');
      sp.textContent = text.slice(m.start, m.end);
      frag.appendChild(sp);
      pos = m.end;
    }
    if (pos < text.length) frag.appendChild(doc.createTextNode(text.slice(pos)));
    node.parentNode.replaceChild(frag, node);
  }

  function processRoot(root){
    if (!root) return;
    var nodes = eligibleTextNodes(root);
    if (!nodes.length) return;

    /* группируем текстовые узлы по блокам, чтобы «первое вхождение термина» считалось на блок */
    var groups = new Map(), order = [];
    for (var i = 0; i < nodes.length; i++){
      var node = nodes[i];
      var p = node.parentElement;
      if (!p) continue;
      var block = (p.closest && p.closest(BLOCK_SEL)) || p;
      if (processedBlocks.has(block)) continue;
      if (!groups.has(block)){ groups.set(block, []); order.push(block); }
      groups.get(block).push(node);
    }

    for (var b = 0; b < order.length; b++){
      var blk = order[b];
      processedBlocks.add(blk);
      var used = {};
      var list = groups.get(blk);
      for (var k = 0; k < list.length; k++){
        var tn = list[k];
        if (!tn.parentNode) continue;
        var matches = selectMatches(tn.nodeValue, used);
        if (matches.length) wrapTextNode(tn, matches);
      }
    }
  }

  function enhance(){
    closePop();
    processRoot(doc.getElementById('now'));
    processRoot(doc.getElementById('road'));
  }

  /* ======================= ПОПОВЕР ======================= */
  var pop = null, popName = null, popDef = null, activeTerm = null;

  function ensurePopover(){
    if (pop && pop.parentNode) return;
    var layer = doc.getElementById('slot-layer') || doc.body;
    pop = doc.getElementById('gl-pop');
    if (!pop){
      pop = doc.createElement('div');
      pop.className = 'gl-pop';
      pop.id = 'gl-pop';
      pop.hidden = true;
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', 'Определение термина');
      popName = doc.createElement('div');
      popName.className = 'gl-pop-name';
      popDef = doc.createElement('p');
      popDef.className = 'gl-pop-def';
      pop.appendChild(popName);
      pop.appendChild(popDef);
      layer.appendChild(pop);
    } else {
      popName = pop.querySelector('.gl-pop-name');
      popDef = pop.querySelector('.gl-pop-def');
    }
  }

  function openPop(termEl){
    var id = termEl.getAttribute('data-term');
    var t = byId[id];
    if (!t) return;
    ensurePopover();
    if (activeTerm && activeTerm !== termEl) activeTerm.setAttribute('aria-expanded', 'false');
    activeTerm = termEl;
    termEl.setAttribute('aria-expanded', 'true');
    popName.textContent = t.name;
    popDef.textContent = t.def;
    pop.hidden = false;
    pop.style.left = '0px';
    pop.style.top = '0px';

    var r = termEl.getBoundingClientRect();
    var pr0 = pop.getBoundingClientRect();
    /* если на body висит zoom (режим «крупный шрифт»), координаты вьюпорта и CSS-пиксели расходятся */
    var scale = pop.offsetWidth ? pr0.width / pop.offsetWidth : 1;
    if (!isFinite(scale) || scale <= 0 || Math.abs(scale - 1) < 0.01) scale = 1;
    var pw = pr0.width, ph = pr0.height;
    var vw = window.innerWidth || doc.documentElement.clientWidth;
    var vh = window.innerHeight || doc.documentElement.clientHeight;
    var pad = 8, gap = 8;

    var left = r.left;
    if (left + pw > vw - pad) left = vw - pad - pw;
    if (left < pad) left = pad;

    var top = r.bottom + gap;
    if (top + ph > vh - pad){
      var above = r.top - gap - ph;
      if (above >= pad) top = above;
      else top = Math.max(pad, vh - pad - ph);
    }
    pop.style.left = Math.round(left / scale) + 'px';
    pop.style.top = Math.round(top / scale) + 'px';
  }

  function closePop(){
    if (activeTerm){
      activeTerm.setAttribute('aria-expanded', 'false');
      activeTerm = null;
    }
    if (pop) pop.hidden = true;
  }

  function closestTerm(target){
    return (target && target.closest) ? target.closest('.gl-term') : null;
  }

  /* клик по термину: не даём label переключить чекбокс и не пускаем событие дальше */
  doc.addEventListener('click', function(e){
    var term = closestTerm(e.target);
    if (term){
      e.preventDefault();
      e.stopPropagation();
      if (activeTerm === term) closePop(); else openPop(term);
      return;
    }
    if (activeTerm){
      if (pop && pop.contains(e.target)) return;
      closePop();
    }
  }, true);

  doc.addEventListener('keydown', function(e){
    var key = e.key;
    if (key === 'Escape' || key === 'Esc'){
      if (activeTerm || (pop && !pop.hidden)){ e.preventDefault(); closePop(); }
      return;
    }
    var term = closestTerm(e.target);
    if (term && (key === 'Enter' || key === ' ' || key === 'Spacebar')){
      e.preventDefault();
      e.stopPropagation();
      if (activeTerm === term) closePop(); else openPop(term);
      return;
    }
    if (key === 'Tab' && activeTerm) closePop();
  }, true);

  window.addEventListener('scroll', function(){ if (activeTerm) closePop(); }, true);
  window.addEventListener('resize', function(){ if (activeTerm) closePop(); });

  /* ======================= ПАНЕЛЬ СЛОВАРЯ ======================= */
  function normalize(s){
    return String(s || '').toLowerCase().replace(/ё/g, 'е');
  }

  function mountPanel(){
    var slot = doc.getElementById('slot-footer');
    if (!slot || doc.getElementById('glossary')) return;
    var i, t;

    var sec = doc.createElement('section');
    sec.className = 'slot-panel gl-panel';
    sec.id = 'glossary';
    sec.setAttribute('aria-labelledby', 'gl-title');

    var head = doc.createElement('div');
    head.className = 'sec-head';
    var h2 = doc.createElement('h2');
    h2.id = 'gl-title';
    h2.textContent = 'Словарь новичка';
    var meta = doc.createElement('span');
    meta.className = 'meta';
    meta.id = 'gl-count';
    meta.textContent = TERMS.length + ' терминов';
    head.appendChild(h2);
    head.appendChild(meta);

    var hint = doc.createElement('p');
    hint.className = 'gl-hint';
    hint.textContent = 'Нажми на термин в тексте или найди его здесь';

    var filter = doc.createElement('input');
    filter.type = 'search';
    filter.id = 'gl-filter';
    filter.className = 'gl-filter';
    filter.placeholder = 'Поиск: вихрь, дух, сопротивление…';
    filter.setAttribute('aria-label', 'Поиск по словарю терминов');
    filter.setAttribute('autocomplete', 'off');
    filter.setAttribute('spellcheck', 'false');

    var cols = doc.createElement('div');
    cols.className = 'gl-cols';
    cols.id = 'gl-list';

    var empty = doc.createElement('p');
    empty.className = 'gl-empty';
    empty.hidden = true;
    empty.textContent = 'Ничего не найдено. Попробуй другое слово или очисти поиск.';

    var items = [];
    for (i = 0; i < TERMS.length; i++){
      t = TERMS[i];
      var d = doc.createElement('details');
      d.className = 'gl-item';
      d.setAttribute('data-id', t.id);
      var s = doc.createElement('summary');
      var nm = doc.createElement('span');
      nm.className = 'gl-name';
      nm.textContent = t.name;
      s.appendChild(nm);
      var df = doc.createElement('p');
      df.className = 'gl-def';
      df.textContent = t.def;
      d.appendChild(s);
      d.appendChild(df);
      cols.appendChild(d);
      var extra = (t.aliases || []).join(' ') + ' ' + t.forms.map(function(f){ return f.replace(/\$$/, ''); }).join(' ');
      items.push({ el: d, hay: normalize(t.name + ' ' + t.def + ' ' + extra) });
    }

    sec.appendChild(head);
    sec.appendChild(hint);
    sec.appendChild(filter);
    sec.appendChild(cols);
    sec.appendChild(empty);
    slot.appendChild(sec);

    function applyFilter(){
      var q = normalize(filter.value).trim();
      var tokens = q ? q.split(/\s+/) : [];
      var shown = 0;
      for (var k = 0; k < items.length; k++){
        var it = items[k];
        var ok = true;
        for (var j = 0; j < tokens.length; j++){
          if (it.hay.indexOf(tokens[j]) === -1){ ok = false; break; }
        }
        it.el.hidden = !ok;
        it.el.open = ok && tokens.length > 0;
        if (ok) shown++;
      }
      meta.textContent = tokens.length
        ? ('Найдено ' + shown + ' из ' + TERMS.length)
        : (TERMS.length + ' терминов');
      empty.hidden = shown !== 0;
    }

    filter.addEventListener('input', applyFilter);
  }

  /* ======================= СТАРТ ======================= */
  function init(){
    injectStyles();
    mountPanel();
    ensurePopover();
    enhance();
    if (App && typeof App.on === 'function'){
      App.on('render', enhance);
    }
  }

  if (doc.readyState === 'loading'){
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
