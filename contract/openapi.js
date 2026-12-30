// The contract between the server and everything that uses it (the pages, phone apps, others), in the OpenAPI 3.1 format:
// for the page /docs and for tools such as Swagger, Postman or a generator of clients. openapi.json is made from it by
// build.js. server/test/openapi.test.js compares it with the real answers.
// Texts stand in the order English | German | Chinese. A field reads "type: text"; the types are below.

// The version of the interface, in every address: /api/v1/. It goes up only when something is removed or changes its meaning.
export const VERSION = 1, ROOT = `/api/v${VERSION}/`;

const BASE = {
  num: { type: 'number' }, int: { type: 'integer' }, str: { type: 'string' }, bool: { type: 'boolean' }, any: {},
  ms: { type: 'integer', format: 'int64', example: 1798293600000 }, time: { type: 'string', format: 'date-time' }, date: { type: 'string', format: 'date' },
};
// num? may be null, [num] a list, (num,num) a list of fixed length, a/b one of these words, Name another schema.
export function type(s) {
  if (s.endsWith('?')) { const t = type(s.slice(0, -1)); return t.$ref ? { anyOf: [t, { type: 'null' }] } : { ...t, type: [t.type, 'null'], ...(t.enum && { enum: [...t.enum, null] }) }; }
  if (s[0] === '[') return { type: 'array', items: type(s.slice(1, -1)) };
  if (s[0] === '(') { const l = s.slice(1, -1).split(','); return { type: 'array', prefixItems: l.map(type), minItems: l.length, maxItems: l.length }; }
  if (BASE[s]) return { ...BASE[s] };
  if (/^[A-Z]/.test(s)) return { $ref: '#/components/schemas/' + s };
  if (s.includes('/')) return { type: 'string', enum: s.split('/') };
  throw new Error('unknown type ' + s);
}

/* what the answers are made of; a name with ? at its end may be missing */
const RANGE = { from: 'date: First day | Erster Tag | 第一天', to: 'date: Last day, included | Letzter Tag, eingeschlossen | 最后一天（包含）' }, TODAY = { today: 'date: Today in the chosen time zone | Heute in der gewählten Zeitzone | 所选时区的今天' };
const PAGES = { pages: 'int: Number of pages | Zahl der Seiten | 总页数', total: 'int: Number of entries | Zahl der Einträge | 总条数', 'page?': 'int: This page; missing when asked with before | Diese Seite; fehlt bei Abfragen mit before | 当前页；使用 before 时没有', more: 'bool: Whether more follow | Ob weitere folgen | 后面是否还有' };
const DRIVE = {
  'dayCount?': 'int: Drives on this local day | Fahrten an diesem Tag | 当地当天行程次数', 'dayKm?': 'num: Total km on this local day | Gesamtkilometer dieses Tages | 当地当天总公里数',
  id: 'int', start_date: 'time', end_date: 'time?', distance: 'num?: km', duration_min: 'int?: Minutes at the wheel, without the stops | Minuten am Steuer, ohne die Zwischenstopps | 驾驶分钟数，不含途中停车', speed_max: 'num?: km/h', outside_temp_avg: 'num?: °C', from_place: 'str?', to_place: 'str?',
  from_lat: 'num?: Position at the start | Position am Anfang | 起点位置', from_lon: 'num?', to_lat: 'num?: Position at the end | Position am Ende | 终点位置', to_lon: 'num?',
  start_level: 'num?: Battery in % | Akku in % | 电量 %', end_level: 'num?: Battery in % | Akku in % | 电量 %', kwh: 'num?: Energy used | Verbrauchte Energie | 消耗的电能', partial: 'bool: Beginning or end was not recorded | Anfang oder Ende wurde nicht aufgezeichnet | 起点或终点没有记录到',
  stops: '[DriveStop]: Short stops that did not end the drive, see pause in pace | Kurze Zwischenstopps, die die Fahrt nicht beendet haben, siehe pause in pace | 没有结束行程的途中短停，参见 pace 中的 pause',
};
const DRIVES = {
  n: 'int: Number of drives | Zahl der Fahrten | 行程次数', km: 'num', min: 'num: Minutes | Minuten | 分钟', max_speed: 'num?: km/h', longest: 'num?: Longest drive in km | Längste Fahrt in km | 最长行程，公里', outside: 'num?: °C, weighted by distance | °C, nach Strecke gewichtet | °C，按里程加权', used: 'num?: kWh',
  whkm: 'num?: Wh/km', measured: 'bool: Energy from the measured power, as the rate of the car is not known yet | Energie aus der gemessenen Leistung, weil der Wert des Autos noch nicht bekannt ist | 车辆能耗系数未知时，由实测功率计算',
};
const CHARGE = {
  id: 'int', start_date: 'time', end_date: 'time?: null while charging | null während des Ladens | 充电中为 null', kwh: 'num?: Energy added | Geladene Energie | 充入电量', km: 'num?: km of range added | Geladene Reichweite in km | 充入的续航公里数', cost: 'num?: In the currency of the options | In der Währung der Optionen | 单位为设置中的货币',
  standard: 'bool: Cost worked out with the default price | Kosten mit dem Standardpreis berechnet | 费用按默认电价计算', start_level: 'num?: %', end_level: 'num?: %', duration_min: 'int?: Minutes | Minuten | 分钟', lat: 'num?', lon: 'num?', place: 'str?', peak_kw: 'num?: kW', dc: 'bool: Fast charging with direct current | Schnellladen mit Gleichstrom | 直流快充', supercharger: 'bool: At a Tesla Supercharger | An einem Tesla Supercharger | 在特斯拉超级充电站', partial: 'bool',
};
const CHARGES = {
  n: 'int', kwh: 'num', km: 'num?: km of range added | Geladene Reichweite in km | 充入的续航公里数', cost: 'num?', min: 'num: Minutes | Minuten | 分钟', price: 'num?: Average price per kWh | Durchschnittspreis je kWh | 每 kWh 平均价格', peak: 'num?: kW', dc: 'num: kWh charged with direct current | Mit Gleichstrom geladene kWh | 直流充入的 kWh', efficiency: 'num?: Added energy of what left the plug, in % | Anteil der geladenen an der bezogenen Energie in % | 充电效率 %',
};
const STAY = {
  id: 'int: Number of the drive before it, 0 before the first drive | Nummer der Fahrt davor, 0 vor der ersten Fahrt | 前一次行程的编号；第一次行程之前为 0', from: 'ms', to: 'ms?: null while the car still stands there | null, solange das Auto dort steht | 仍在驻车时为 null', min: 'num: Minutes | Minuten | 分钟', lat: 'num?', lon: 'num?', place: 'str?',
  levelA: 'num?: % at the start | % am Anfang | 开始时电量 %', levelB: 'num?: % at the end | % am Ende | 结束时电量 %', km: 'num?: Range lost | Verlorene Reichweite | 损失的续航', level: 'num?: % lost | Verlorene % | 损失的电量 %', kwh: 'num?: Energy lost | Verlorene Energie | 损失的电能', estimated: 'bool', charges: '[StayCharge]',
  chargeMin: 'num: Minutes of charging | Minuten beim Laden | 充电分钟数', asleep: 'num: Minutes asleep | Minuten im Schlaf | 休眠分钟数', sentry: 'num: Minutes with Sentry Mode | Minuten mit Wächtermodus | 哨兵模式分钟数', known: 'num: Minutes for which Sentry Mode is known | Minuten, für die der Wächtermodus bekannt ist | 已知哨兵状态的分钟数', watch: '[(ms,ms)]: Times with Sentry Mode, at most 50 | Zeiten mit Wächtermodus, höchstens 50 | 哨兵模式时段，最多 50 段',
};
const STAYS = {
  n: 'int', min: 'num', km: 'num?: Range lost | Verlorene Reichweite | 损失的续航', kwh: 'num?', level: 'num?: %', estimated: 'bool', asleep: 'num: Minutes | Minuten | 分钟', sentry: 'num: Minutes | Minuten | 分钟', known: 'num: Minutes | Minuten | 分钟', lossMin: 'num: Minutes over which the loss is spread | Minuten, auf die sich der Verlust verteilt | 计算损耗所用的分钟数', recorded: 'ms?: Since when Sentry Mode is recorded | Seit wann der Wächtermodus aufgezeichnet wird | 哨兵记录的开始时间',
};
const SPOT = { place: 'str?', lat: 'num?', lon: 'num?' }, BATTERY = { fullKm: 'num?: Range of a full battery | Reichweite bei vollem Akku | 满电续航', vsNew: 'num?: Difference to a new battery in % | Unterschied zum neuen Akku in % | 与新电池相比 %', kwh: 'num?: Capacity | Kapazität | 容量', rate: 'num?: kWh per km of range, estimated until enough was charged | kWh je km Reichweite, geschätzt, bis genug geladen wurde | 每公里续航所需 kWh，充电记录不足时为估算值' };
const TYRES = { fl: 'num?: bar', fr: 'num?: bar', rl: 'num?: bar', rr: 'num?: bar' }, WARMTH = { inside: 'num?: °C', outside: 'num?: °C' };
const USER = { id: 'int', name: 'str', role: 'admin/user', 'fixed?': 'bool: A shared account whose password stays | Ein gemeinsames Konto, dessen Passwort bleibt | 共用账号，密码不可更改' };
const PLACE = { name: 'str', lat: 'num', lon: 'num', radius: 'num: 10–2000 m', price: 'num?: Per kWh, 0 = free | Je kWh, 0 = kostenlos | 每 kWh，0 为免费', fee: 'num?: Per charge | Je Ladevorgang | 每次充电的固定费用' };
const OPTIONS = {
  google: 'str?: Google Maps key | Google-Maps-Schlüssel | Google 地图密钥', esri: 'bool: Satellite pictures by Esri | Satellitenbilder von Esri | Esri 卫星图', currency: 'str: ISO 4217', capacity: 'num?: Battery when new, 10–300 kWh | Akku im Neuzustand, 10–300 kWh | 新电池容量，10–300 kWh',
  addresses: 'bool: Look up addresses at OpenStreetMap | Adressen bei OpenStreetMap nachschlagen | 通过 OpenStreetMap 查询地址', roads: 'bool: Ask OSRM for the road to the destination | Den Weg zum Ziel bei OSRM erfragen | 向 OSRM 查询到目的地的路线', price: 'num?: Default price per kWh | Standardpreis je kWh | 默认电价（每 kWh）',
  pull: 'standard/saving: How often Tesla is asked | Wie oft Tesla gefragt wird | 向特斯拉拉取数据的频率',
};
const LOOK = { model: 'm3/m30/y/y0/s/s0/x/x0/c', colour: 'str: #rrggbb' }, WORK = { name: 'str', password: 'str', challenge: 'str', nonce: 'str: The number found, as text | Die gefundene Zahl als Text | 求得的数字（字符串）' };
const SOURCE_STATE = 'off/connecting/ok/unreachable/limit/login/refused/no_car: How the connection to Tesla is doing | Wie es um die Verbindung zu Tesla steht | 与特斯拉的连接状态', FIRST = { 'backup?': 'bool: false leaves out the backup before it | false lässt die Sicherung davor weg | false 表示不先备份' };
const some = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k + '?', v]));

const SCHEMAS = {
  Error: { error: 'str: One of the codes below | Einer der Codes unten | 错误代码，见下表', 'minutes?': 'int: With blocked | Bei blocked | 仅 blocked', 'detail?': 'str: With bad_sql | Bei bad_sql | 仅 bad_sql' }, Empty: {},
  NoCar: { 'source?': SOURCE_STATE, 'car?': 'any: Nothing is known about a car yet | Noch ist kein Auto bekannt | 还没有任何车辆数据' },
  User: USER, SignedIn: { user: 'User' }, Challenge: { challenge: 'str', bits: 'int: Leading zero bits wanted | Verlangte führende Nullbits | 要求的前导零位数' },
  Setup: { needed: 'bool: No account exists yet | Es gibt noch kein Konto | 还没有账号', open: 'bool: The first steps are not finished | Die ersten Schritte sind nicht abgeschlossen | 初始设置尚未完成', 'login?': 'SharedLogin' }, SharedLogin: { name: 'str', password: 'str' },
  Checks: { source: SOURCE_STATE, car: 'str?: Name of the car | Name des Autos | 车辆名称', capacity: 'bool', price: 'bool' },
  Status: {
    source: SOURCE_STATE,
    car: 'StatusCar', state: 'parked/driving/charging', connection: 'str?: online, asleep, offline …', updated: 'time?', level: 'num?: %', rangeKm: 'num?', lat: 'num?', lon: 'num?', ...WARMTH, odometer: 'num?: km', version: 'str?: Software', tyres: '(num?,num?,num?,num?): bar; front left, front right, rear left, rear right | bar; vorn links, vorn rechts, hinten links, hinten rechts | bar；左前、右前、左后、右后',
    place: 'str?', since: 'time?: Since when it is in this state | Seit wann es in diesem Zustand ist | 当前状态的开始时间', charge: 'ChargeNow?', drive: 'DriveNow?', lastDrive: 'Drive?',
  },
  StatusCar: { name: 'str?', model: 'str?', badge: 'str?' }, ChargeNow: { id: 'int', kw: 'num?', kwh: 'num?', km: 'num?: km of range added | Geladene Reichweite in km | 充入的续航公里数', cost: 'num?: Estimate | Schätzung | 估算' }, DriveNow: { id: 'int', speed: 'num?: km/h', kw: 'num?', km: 'num?' },
  Cockpit: { car: 'CockpitCar', driving: 'bool', age: 'num?: Milliseconds since the newest value | Millisekunden seit dem neuesten Wert | 距最新数据的毫秒数', now: 'CockpitNow?', trip: 'Trip?: The current drive or the last one | Die laufende oder die letzte Fahrt | 当前或上一次行程' }, CockpitCar: { name: 'str?', model: 'str?', rangeType: 'str' },
  CockpitNow: { lat: 'num?', lon: 'num?', speed: 'num?: km/h', power: 'num?: kW', elevation: 'num?: m', odometer: 'num?: km', level: 'num?: %', range_km: 'num?', climate: 'bool?', ...WARMTH, ...TYRES },
  Trip: { id: 'int', live: 'bool', min: 'num', km: 'num?', maxSpeed: 'num?', levelA: 'num?', levelB: 'num?', kwh: 'num?', use: 'num?: Wh/km', useAll: 'num?: Wh/km of all drives | Wh/km aller Fahrten | 全部行程的 Wh/km', curve: 'Curve?', track: '[(num,num,num?)]: Latitude, longitude, height | Breite, Länge, Höhe | 纬度、经度、海拔' }, Curve: { step: 'num: km', points: '[(num,num)]: km, Wh/km' },
  Extras: { now: 'ms', model: 'str?', today: 'DriveSum', week: 'Week', health: 'Health', charge: 'Charge?', parking: 'Stay?', day: '[(str,ms,ms)]: States of the last 24 hours | Zustände der letzten 24 Stunden | 最近 24 小时的状态', software: 'Software?', sentry: 'Sentry' },
  Week: { ...DRIVES, bars: '[num]: km per day | km je Tag | 每天公里数', first: 'date' }, Health: { ...BATTERY, cycles: 'num?: Full charges so far | Bisherige Vollladungen | 累计循环次数' }, Software: { version: 'str', since: 'ms?' }, Sentry: { since: 'ms?', today: 'num: Minutes | Minuten | 分钟', known: 'num: Minutes | Minuten | 分钟' }, Battery: BATTERY,
  Drive: DRIVE, DriveSum: DRIVES, DriveList: { ...RANGE, ...TODAY, sum: 'DriveSum?: null when asked with before | null bei Abfragen mit before | 使用 before 时为 null', items: '[Drive]: Newest first | Neueste zuerst | 最新的在前', ...PAGES },
  DriveDetail: { ...DRIVE, odometer: '(num?,num?): km at both ends | km an beiden Enden | 起止里程表读数', from: 'ms?', to: 'ms?', best: 'BestUse?: Use at which 1 km costs 1 km of range | Verbrauch, bei dem 1 km genau 1 km Reichweite kostet | 行驶 1 公里正好消耗 1 公里续航的能耗', use: '[UseAt]', points: '[DrivePoint]: At most about 400 | Höchstens etwa 400 | 最多约 400 个' },
  DriveStop: { start_date: 'time', end_date: 'time', min: 'num: Minutes | Minuten | 分钟', lat: 'num?', lon: 'num?', place: 'str?', kwh: 'num?: Energy lost during the stop, not part of the drive | Verlorene Energie während des Stopps, nicht in der Fahrt enthalten | 停车期间的损耗，不计入行程' },
  BestUse: { use: 'num: Wh/km', estimated: 'bool' }, UseAt: { at: 'ms', use: 'num: Wh/km' }, DrivePoint: { at: 'ms', lat: 'num?', lon: 'num?', speed: 'num?: km/h', elevation: 'num?: m', ...WARMTH },
  Charge: CHARGE, ChargeSum: CHARGES, ChargeList: { ...RANGE, ...TODAY, sum: 'ChargeSum?', 'completed?': 'CompletedCharges', items: '[ChargeItem]: Newest first | Neueste zuerst | 最新的在前', ...PAGES, 'placesTotal?': 'int', 'places?': '[ChargePlace]: Most energy first | Meiste Energie zuerst | 充电量最多的在前' },
  CompletedCharges: { ...CHARGES, paid: 'int: Priced completed charges including free ones | Abgerechnete Ladevorgänge inklusive kostenloser | 已计价的已完成充电次数，含免费' },
  ChargeItem: { ...CHARGE, no: 'int?: Number of its place in places | Nummer seines Ortes in places | 对应 places 中的编号' }, ChargePlace: { no: 'int', at: '(num,num)', place: 'str?', last: 'int: Newest charge | Neuester Ladevorgang | 最近一次充电', ...CHARGES, paid: 'int: Charges with a cost | Ladevorgänge mit Kosten | 有费用的充电次数' },
  ChargeDetail: { ...CHARGE, from: 'ms?', to: 'ms?', points: '[ChargePoint]' }, ChargePoint: { at: 'ms', kw: 'num?', level: 'num?: %', ...WARMTH },
  Stay: STAY, StayCharge: { id: 'int', kwh: 'num?', from: 'ms: Beginning of the charge | Beginn des Ladevorgangs | 充电开始时间', to: 'ms?: End; null while it goes on | Ende; null, solange er läuft | 结束时间，充电中为 null', dc: 'bool: Fast charging with direct current | Schnellladen mit Gleichstrom | 直流快充', supercharger: 'bool: At a Tesla Supercharger | An einem Tesla Supercharger | 在特斯拉超级充电站' }, StayItem: { ...STAY, no: 'int?: Number of its place in places | Nummer seines Ortes in places | 对应 places 中的编号' }, StaySum: STAYS, StayPlace: { no: 'int', at: '(num,num)', place: 'str?', last: 'int: Newest stay | Neuester Aufenthalt | 最近一次驻车', ...STAYS },
  StayList: { ...RANGE, ...TODAY, sum: 'StaySum?', items: '[StayItem]', ...PAGES, 'placesTotal?': 'int', 'places?': '[StayPlace]: Longest time first | Längste Zeit zuerst | 时间最长的在前' }, StayDetail: { id: 'int', from: 'ms', to: 'ms?', end: 'ms', points: '[WarmthPoint]' }, WarmthPoint: { at: 'ms', ...WARMTH },
  Stats: {
    ...RANGE, ...TODAY, unit: 'fixed/hour/day/week/month/year: What one bar stands for; fixed follows the period | Wofür ein Balken steht; fixed richtet sich nach dem Zeitraum | 每根柱子代表的时间；fixed 表示由 period 决定', km: 'num', drives: 'int', min: 'num', used: 'num?: kWh', whkm: 'num?', measured: 'bool', kwh: 'num: Charged | Geladen | 充电量', chargeKm: 'num?: km of range added | Geladene Reichweite in km | 充入的续航公里数', cost: 'num?', charges: 'int', chargeMin: 'num',
    paid: 'int: Charges with a known cost, including free charges | Ladevorgänge mit bekannten Kosten, auch kostenlose | 已计价的充电次数，含免费充电', unpriced: '[SpotCharge]: Up to five newest charges without a known cost | Bis zu fünf neueste Ladevorgänge ohne bekannte Kosten | 最近五次未计价的充电',
    spots: '[ChargeSpot]: Most energy first | Meiste Energie zuerst | 充电量最多的在前', spotsTotal: 'int',
    bars: '[num]: km', days: 'int: Days of the current month | Tage des laufenden Monats | 本月天数', battery: 'Battery', parked: 'StaySum', stays: '[StaySpot]', staysTotal: 'int',
  },
  ChargeSpot: { ...SPOT, ...CHARGES, paid: 'int: Charges with a cost | Ladevorgänge mit Kosten | 有费用的充电次数', last: '[SpotCharge]' }, SpotCharge: { id: 'int', start_date: 'time', kwh: 'num?', cost: 'num?', dc: 'bool' }, StaySpot: { ...SPOT, ...STAYS, last: '[SpotStay]' }, SpotStay: { id: 'int', from: 'ms', to: 'ms?', min: 'num' },
  Routes: { ...some(RANGE), 'total?': 'int: Drives in the period; only the newest are sent | Fahrten im Zeitraum; nur die neuesten kommen mit | 时段内行程总数；只返回最近的', items: '[Route]: Oldest first | Älteste zuerst | 最早的在前' }, Route: { ...DRIVE, track: '[(num,num)]: Latitude, longitude | Breite, Länge | 纬度、经度' },
  Frame: { link: 'bool: Connected to the car data | Mit den Autodaten verbunden | 是否连上车辆数据', age: 'num?: Milliseconds since the newest value | Millisekunden seit dem neuesten Wert | 距最新数据的毫秒数', v: 'any: Changed values by name; the first message has all of them. With `?road=1`, `road` is the likely way to the destination as [lat, lon] points | Geänderte Werte nach Namen; die erste Nachricht enthält alle. Mit `?road=1` ist `road` der wahrscheinliche Weg zum Ziel als Punkte [lat, lon] | 变化的值；第一条消息包含全部。使用 `?road=1` 时，`road` 是到目的地的大致路线，由 [lat, lon] 点组成' },
  Prefs: { pageSize: 'int: 5–50', tz: 'str?: IANA time zone, null = that of the caller | IANA-Zeitzone, null = die des Aufrufers | IANA 时区，null 表示使用调用方的时区' }, PrefsInput: some({ pageSize: 'int: 5–50', tz: 'str?' }),
  Look: LOOK, LookInput: { ...LOOK, model: 'm3/m30/y/y0/s/s0/x/x0/c?: null goes back to the car | null nimmt wieder das Auto | null 恢复为车辆本身', colour: undefined, 'colour?': 'str: #rrggbb' }, LookState: { own: 'Look?', car: 'CarLook?' }, OwnLook: { own: 'Look?' }, CarLook: { model: 'str?', exterior_color: 'str?', wheel_type: 'str?' },
  Options: OPTIONS, OptionsInput: some(OPTIONS), Place: { id: 'int', ...PLACE }, PlaceInput: { ...PLACE, price: undefined, fee: undefined, ...some({ price: PLACE.price, fee: PLACE.fee }) }, CostInput: { cost: 'num?: null removes it | null entfernt sie | null 表示清除' },
  Account: { ...USER, created: 'ms', sessions: 'int', seen: 'ms?' }, NewAccount: { name: 'str', role: 'admin/user', password: 'str' }, AccountInput: { name: 'str', role: 'admin/user', 'password?': 'str' }, LoginInput: WORK, SetupInput: { ...WORK, code: 'str' }, NameInput: { name: 'str' }, PasswordInput: { current: 'str', next: 'str' },
  Widget: { t: 'str: Kind | Art | 类型', s: 'str: Style | Stil | 样式', x: 'int', y: 'int', w: 'int', h: 'int', 'c?': 'str: Colour | Farbe | 颜色', 'f?': 'bool: false = without a frame | false = ohne Rahmen | false 表示无边框' },
  LayoutData: { bar: 'bool', l: '[Widget]?: Large screen, 24 × 40 | Großer Bildschirm, 24 × 40 | 大屏，24 × 40', p: '[Widget]?: Phone upright, 12 × 48 | Telefon hochkant, 12 × 48 | 手机竖屏，12 × 48', s: '[Widget]?: Phone sideways, 24 × 24 | Telefon quer, 24 × 24 | 手机横屏，24 × 24' },
  Layout: { id: 'int', name: 'str', data: 'LayoutData' }, LayoutInput: { name: 'str', data: 'LayoutData' }, Layouts: { list: '[Layout]', chosen: 'int?: 0 = Detailed, -1 = Simple (both built in) | 0 = Detailliert, -1 = Einfach (beide eingebaut) | 0 表示“详细”，-1 表示“简洁”（均为内置布局）' }, SavedLayout: { id: 'int', list: '[Layout]' }, LayoutsLeft: { list: '[Layout]' }, IdInput: { id: 'int' },
  Job: { id: 'int', kind: 'str', running: 'bool', step: 'str?', done: 'int', total: 'int', error: 'str?', result: 'any' }, Backup: { name: 'str', bytes: 'int', at: 'num' }, Pace: { drive: 'int: Seconds | Sekunden | 秒', charge: 'int: Seconds | Sekunden | 秒', pause: 'int: Minutes a stop may last without ending a drive; 0 = every stop ends it. Also counts for older drives | Minuten, die ein Stopp dauern darf, ohne die Fahrt zu beenden; 0 = jeder Stopp beendet sie. Gilt auch für ältere Fahrten | 停车不超过此分钟数时不结束行程；0 表示每次停车都结束。对以前的行程同样有效', choices: 'any' }, PaceInput: { 'drive?': 'int: 1, 2, 5, 10, 30, 60', 'charge?': 'int: 1, 5, 10, 30, 60', 'pause?': 'int: 0, 2, 5, 10, 15' },
  DbInfo: { sqlite: 'str', node: 'str', free: 'int', files: '[DbFile]', version: 'str' }, DbFile: { id: 'history/auth', name: 'str', bytes: 'int', wal: 'int', page: 'int', pages: 'int', unused: 'int', journal: 'str', encoding: 'str', tables: '[DbTable]' }, DbTable: { name: 'str', rows: 'int', bytes: 'int', index: 'int', columns: '[DbColumn]' },
  DbColumn: { name: 'str', type: 'str', key: 'bool', required: 'bool', secret: 'bool: Always comes out empty | Kommt immer leer heraus | 始终为空' }, DbRows: { columns: '[DbColumn]', total: 'int', page: 'int', pages: 'int', rows: '[any]' }, SqlInput: { sql: 'str' }, DbResult: { columns: '[str]', rows: '[any]', more: 'bool: Only the first 500 rows are given | Nur die ersten 500 Zeilen kommen | 只返回前 500 行', ms: 'int' },
  UploadInput: { size: 'int: Bytes' }, Upload: { id: 'int', part: 'int: Largest piece in bytes | Größtes Stück in Bytes | 每段最大字节数' }, Got: { got: 'int' }, ImportInput: FIRST, RestoreInput: { sure: 'bool: Must be true | Muss true sein | 必须为 true', 'name?': 'str: A backup kept here; otherwise the upload | Eine Sicherung hier; sonst der Upload | 服务器上的备份；否则用上传的文件', 'car?': 'bool', 'accounts?': 'bool', ...FIRST },
  SureInput: { sure: 'bool' }, 
  Source: { kind: 'owner/fleet?: null = not set up | null = nicht eingerichtet | null 表示尚未设置', state: SOURCE_STATE, since: 'ms', fixed: 'bool: Given by the installation | Von der Installation vorgegeben | 由部署方式固定', car: 'str?: Key of the car in use | Schlüssel des benutzten Autos | 当前车辆的标识', cars: '[SourceCar]', region: 'str?', connected: 'ms?: When it was connected last | Wann zuletzt verbunden wurde | 最近一次建立连接的时间', kinds: '[SourceKind]' }, SourceCar: { key: 'str', name: 'str' },
  SourceKind: { id: 'str', ready: 'bool: Can be chosen | Kann gewählt werden | 是否可选', official: 'bool', lacks: '[str]: Live values it cannot deliver | Livewerte, die sie nicht liefern kann | 无法提供的实时数据' },
  SourceInput: { kind: 'owner/fleet', 'region?': 'world/china', 'token?': 'str: Refresh token, for owner | Refresh-Token, bei owner | 刷新令牌，用于 owner', agree: 'bool: Must be true | Muss true sein | 必须为 true' }, CarInput: { key: 'str' },
  SignInInput: { kind: 'owner/fleet', 'region?': 'world/china', agree: 'bool: Must be true | Muss true sein | 必须为 true' }, SignInStart: { id: 'str: For GET helper/{id} | Für GET helper/{id} | 用于 GET helper/{id}', seconds: 'int: How long it can be used | Wie lange es gilt | 有效秒数', page: 'str: Sign-in page of Tesla whose last address can be copied from the browser | Anmeldeseite von Tesla, deren letzte Adresse sich aus dem Browser kopieren lässt | 特斯拉登录页，登录后的地址可从浏览器复制' },
  SignInEnd: { back: 'str: The address Tesla opened after the sign-in | Die Adresse, die Tesla nach der Anmeldung geöffnet hat | 登录后特斯拉打开的地址' },
};

/* what can go wrong: status and meaning */
export const ERRORS = {
  bad_request: [400, 'The request does not make sense. Also 403 for a missing or foreign Origin, 413 when too large, 415 without application/json | Die Anfrage ergibt keinen Sinn. Auch 403 bei fehlendem oder fremdem Origin, 413 wenn zu groß, 415 ohne application/json | 请求无效。Origin 缺失或来自其他网站时为 403，内容过大为 413，不是 application/json 时为 415'],
  signed_out: [401, 'Not signed in | Nicht angemeldet | 未登录'], bad_login: [401, 'Wrong name or password | Name oder Passwort falsch | 用户名或密码错误'], bad_code: [401, 'Wrong setup code | Falscher Einrichtungscode | 设置码错误'],
  forbidden: [403, 'Only for administrators | Nur für Administratoren | 仅限管理员'], sandbox: [403, 'Not possible in the sandbox | Im Sandkasten nicht möglich | 沙盒中不可用'], no_sandbox: [403, 'The sandbox is closed or needs a login | Der Sandkasten ist geschlossen oder verlangt eine Anmeldung | 沙盒已关闭或需要先登录'], fixed: [403, 'This account keeps its password | Dieses Konto behält sein Passwort | 此账号的密码不可更改'], no_consent: [403, 'agree is missing | agree fehlt | 缺少 agree'],
  challenge: [400, 'The puzzle is wrong, used or older than five minutes | Die Aufgabe ist falsch gelöst, verbraucht oder älter als fünf Minuten | 计算题错误、已使用或超过五分钟'], blocked: [429, 'Too many attempts; minutes tells how long to wait | Zu viele Versuche; minutes sagt, wie lange zu warten ist | 尝试过多；minutes 为需等待的分钟数'],
  'not found': [404, 'No such address or entry, or a parameter makes no sense | Adresse oder Eintrag fehlt, oder ein Parameter ergibt keinen Sinn | 地址或记录不存在，或参数无效'], missing: [404, 'No such account | Konto fehlt | 账号不存在'], missing_place: [404, 'No such place or charge | Ort oder Ladevorgang fehlt | 地点或充电记录不存在'], missing_layout: [404, 'No such layout | Layout fehlt | 布局不存在'], missing_backup: [404, 'No such backup | Sicherung fehlt | 备份不存在'], missing_table: [400, 'No such table; 404 for an export | Tabelle fehlt; 404 beim Export | 数据表不存在；导出时为 404'],
  bad_name: [400, 'Names have 2–64 letters, digits or . _ @ - | Namen haben 2–64 Buchstaben, Ziffern oder . _ @ - | 用户名为 2–64 个字母、数字或 . _ @ -'], short: [400, 'The password needs 2–200 characters | Das Passwort braucht 2–200 Zeichen | 密码需要 2–200 个字符'], weak: [400, 'The password is too weak | Das Passwort ist zu schwach | 密码强度不足'], same: [400, 'The new password is the old one | Das neue Passwort ist das alte | 新旧密码相同'], wrong_password: [400, 'The current password is wrong | Das jetzige Passwort ist falsch | 当前密码错误'],
  bad_place: [400, 'A value of the place is not allowed | Ein Wert des Ortes ist nicht erlaubt | 地点数据无效'], bad_key: [400, 'Not a Google Maps key | Kein Google-Maps-Schlüssel | Google 地图密钥无效'], bad_capacity: [400, '10–300 kWh'], bad_price: [400, 'Not a price | Kein Preis | 价格无效'], bad_layout_name: [400, 'Names have 1–40 characters | Namen haben 1–40 Zeichen | 名称为 1–40 个字符'], bad_sql: [400, 'SQLite refuses it; detail tells why | SQLite lehnt es ab; detail sagt warum | SQLite 拒绝执行；detail 说明原因'],
  too_slow: [408, 'Stopped after ten seconds | Nach zehn Sekunden abgebrochen | 超过十秒，已中止'], taken: [409, 'The name is taken | Der Name ist vergeben | 用户名已被占用'], self: [409, 'Nobody can remove themselves | Niemand kann sich selbst entfernen | 不能删除自己'], last_admin: [409, 'One administrator must remain | Ein Administrator muss bleiben | 至少保留一名管理员'], setup_done: [409, 'There is an account already | Es gibt schon ein Konto | 已有账号'], too_many_layouts: [409, 'At most 30 layouts | Höchstens 30 Layouts | 最多 30 个布局'],
  db_busy: [409, 'Another job is running | Eine andere Aufgabe läuft | 另一个任务正在运行'], bad_upload: [409, 'The upload is missing or out of order | Der Upload fehlt oder ist durcheinander | 上传不存在或顺序错误'], not_inside: [409, 'The file does not hold this | Das ist nicht in der Datei | 文件中没有该内容'], no_space: [507, 'Not enough space on the disk | Zu wenig Speicherplatz | 磁盘空间不足'],
  source_login: [502, 'Tesla does not accept the token | Tesla nimmt das Token nicht an | 特斯拉不接受该令牌'], source_refused: [502, 'Tesla refuses this kind of access | Tesla verweigert diese Art des Zugriffs | 特斯拉拒绝了这种访问方式'], source_limit: [502, 'Too many questions to Tesla for now | Vorerst zu viele Anfragen an Tesla | 对特斯拉的请求过多'], source_unreachable: [502, 'Tesla does not answer | Tesla antwortet nicht | 特斯拉没有响应'],
  source_no_car: [409, 'There is no car in this account | In diesem Konto ist kein Auto | 该账号中没有车辆'], source_busy: [409, 'A connection is being tried already | Es wird bereits eine Verbindung versucht | 正在尝试连接'], source_fixed: [409, 'The installation decides on the source | Die Installation legt die Quelle fest | 数据来源由部署方式固定'], source_not_ready: [409, 'This source cannot be chosen yet | Diese Quelle steht noch nicht zur Wahl | 该来源暂不可用'],
  signin_address: [400, 'Not the address Tesla opens after a sign-in | Nicht die Adresse, die Tesla nach einer Anmeldung öffnet | 不是特斯拉登录后打开的地址'], signin_over: [409, 'This sign-in is unknown, used or older than ten minutes | Diese Anmeldung ist unbekannt, verbraucht oder älter als zehn Minuten | 此次登录不存在、已使用或超过十分钟'], signin_failed: [502, 'Tesla did not complete the sign-in; begin again | Tesla hat die Anmeldung nicht abgeschlossen; neu beginnen | 特斯拉未完成登录，请重新开始'],
  busy: [503, 'Too much at once; try again later | Zu viel auf einmal; später erneut versuchen | 请求过多，请稍后再试'], unavailable: [503, 'Something went wrong on the server | Auf dem Server ging etwas schief | 服务器内部错误'],
};

const TAGS = {
  account: ['Sign-in | Anmeldung | 登录', 'A login takes three steps. 1. `POST /api/challenge` with the name gives `challenge` and `bits`. 2. Find a whole number `nonce` so that SHA-256 of `challenge:nonce` begins with `bits` zero bits; this takes a moment and slows down password guessing. 3. `POST /api/login` sets the session cookie, which goes with every further request. A session lasts 180 days, or 30 days without use. | Eine Anmeldung hat drei Schritte. 1. `POST /api/challenge` mit dem Namen liefert `challenge` und `bits`. 2. Eine ganze Zahl `nonce` suchen, mit der SHA-256 von `challenge:nonce` mit `bits` Nullbits beginnt; das dauert einen Moment und bremst das Raten von Passwörtern. 3. `POST /api/login` setzt das Sitzungscookie, das jede weitere Anfrage begleitet. Eine Sitzung hält 180 Tage, ohne Nutzung 30 Tage. | 登录分三步：1. 用用户名调用 `POST /api/challenge`，得到 `challenge` 和 `bits`；2. 找到一个整数 `nonce`，使 `challenge:nonce` 的 SHA-256 以 `bits` 个零位开头，这需要片刻，用来减缓密码猜测；3. 调用 `POST /api/login`，服务器设置会话 Cookie，之后的请求都要带上它。会话有效期 180 天，30 天不使用则失效。'],
  car: ['Car now | Auto jetzt | 车辆实时', 'What the car is doing. Units are always km, km/h, °C, bar, kW and kWh. | Was das Auto gerade tut. Einheiten sind immer km, km/h, °C, bar, kW und kWh. | 车辆当前状态。单位始终为 km、km/h、°C、bar、kW 和 kWh。'],
  record: ['Record | Aufzeichnung | 历史记录', 'Drives, charges and stays. Choose a time with `period`, or with `from` and `to`. | Fahrten, Ladevorgänge und Aufenthalte. Der Zeitraum wird mit `period` oder mit `from` und `to` gewählt. | 行程、充电和驻车。用 `period`，或用 `from` 和 `to` 选择时间段。'],
  own: ['Own settings | Eigene Einstellungen | 个人设置', 'Everyone changes only their own. | Jeder ändert nur die eigenen. | 每个用户只能修改自己的。'],
  admin: ['Installation | Installation | 系统设置', 'Places, prices, options and accounts. | Orte, Preise, Optionen und Konten. | 地点、电价、选项和账号。'],
  database: ['Database | Datenbank | 数据库', 'Only for administrators, and not in the sandbox. Long work runs as a job, one at a time; ask for its progress with `GET /api/db/job`. | Nur für Administratoren und nicht im Sandkasten. Lange Arbeiten laufen einzeln als Aufgabe; den Stand zeigt `GET /api/db/job`. | 仅限管理员，沙盒中不可用。耗时操作以任务方式逐个运行，用 `GET /api/db/job` 查询进度。'],
};

const TZ = ['tz', 'str', 'IANA time zone in which days begin; also as header X-Time-Zone. The one in the preferences comes first | IANA-Zeitzone, in der Tage beginnen; auch als Kopfzeile X-Time-Zone. Die der Einstellungen hat Vorrang | 划分日期所用的 IANA 时区，也可用请求头 X-Time-Zone；个人设置中的时区优先', 'Europe/Berlin'];
const TIME = [['period', 'day/7d/week/month/year/all', 'Usually all | Sonst all | 默认 all', 'month'], ['from', 'date', 'First day, together with to and in place of period | Erster Tag, zusammen mit to statt period | 第一天，与 to 同时使用并代替 period'], ['to', 'date', 'Last day | Letzter Tag | 最后一天'], TZ];
const LIST_PLACE = ['place', 'int', 'Filter records by map number, keeping period totals | Einträge nach Kartennummer filtern, Zeitraumwerte behalten | 按地图编号筛选记录，保留区间汇总'];
const LIST = [...TIME, ['page', 'int', 'Page, from 1 | Seite, ab 1 | 页码，从 1 开始'], ['size', 'int', '5–50, usually 20 | 5–50, sonst 20 | 5–50，默认 20', 5], ['before', 'int', 'Only what is older than this entry | Nur was älter ist als dieser Eintrag | 只返回比该记录更早的'], ['at', 'int', 'The page with this entry | Die Seite mit diesem Eintrag | 包含该记录的那一页']];
const ID = [['id', 'int', '', 1]], layout = { name: 'Test', data: { bar: true, l: null, p: null, s: null } }, sample = { name: 'Garage', lat: 48.87, lon: 2.35, radius: 100, price: .28, fee: null };

// [method and path, who, group, title, answer, more]. who: all, user or admin.
const OPS = [
  ['POST challenge', 'all', 'account', 'Get the puzzle for a login | Aufgabe für eine Anmeldung holen | 获取登录计算题', 'Challenge', { body: ['NameInput', { name: 'sandbox' }], errors: 'bad_name blocked' }],
  ['POST login', 'all', 'account', 'Sign in | Anmelden | 登录', 'SignedIn', { body: ['LoginInput', { name: 'sandbox', password: 'sandbox', challenge: '', nonce: '' }], errors: 'bad_login challenge bad_name blocked busy', cookie: true }],
  ['GET me', 'user', 'account', 'Who is signed in | Wer angemeldet ist | 当前登录的用户', 'SignedIn'],
  ['POST logout', 'user', 'account', 'Sign out | Abmelden | 退出登录', 'Empty', { body: ['Empty', {}] }],
  ['POST password', 'user', 'account', 'Change the own password | Eigenes Passwort ändern | 修改自己的密码', 'Empty', { closed: true, body: ['PasswordInput', { current: '', next: '' }], errors: 'wrong_password same weak short fixed blocked', text: 'Signs out all other devices. | Meldet alle anderen Geräte ab. | 其他设备会全部退出登录。' }],
  ['GET setup', 'all', 'account', 'State of the installation | Stand der Einrichtung | 初始设置状态', 'Setup'],
  ['POST setup', 'all', 'account', 'Create the first administrator | Ersten Administrator anlegen | 创建第一个管理员', 'SignedIn', { closed: true, body: ['SetupInput', { name: '', password: '', challenge: '', nonce: '', code: '' }], errors: 'setup_done bad_code challenge bad_name short blocked', cookie: true, text: 'The code is in the log of the server. | Der Code steht im Protokoll des Servers. | 设置码在服务器日志中。' }],

  ['GET status', 'user', 'car', 'Overview | Überblick | 概览', 'Status', { noCar: true }],
  ['GET cockpit', 'user', 'car', 'Values and trip of the Cockpit | Werte und Fahrt des Cockpits | 驾驶舱数据与行程', 'Cockpit', { noCar: true }],
  ['GET extras', 'user', 'car', 'Today, week, battery, Sentry Mode | Heute, Woche, Akku, Wächtermodus | 今日、本周、电池与哨兵', 'Extras', { noCar: true, params: [TZ] }],
  ['GET live', 'user', 'car', 'Live values as a stream | Livewerte als Datenstrom | 实时数据流', 'Frame', { params: [['road', 'str', '1: also send `road`, the way to the destination, if an administrator allows it. The web app does; the server asks the routing service only for those who want it | 1: auch `road` senden, den Weg zum Ziel, wenn ein Administrator es erlaubt. Die Web-App tut das; der Server fragt den Routendienst nur für die, die es wollen | 1：同时发送 `road`（到目的地的路线），需管理员允许。网页版会这样请求；服务器只为提出请求的连接查询路线服务']], type: 'text/event-stream', errors: 'not_found busy', text: 'Server-sent events that stay open. The first message has every known value, later ones only what changed; every 15 seconds comes one without values as a sign of life. | Server-Sent Events, die offen bleiben. Die erste Nachricht enthält alle bekannten Werte, spätere nur die geänderten; alle 15 Sekunden kommt eine ohne Werte als Lebenszeichen. | 保持连接的 Server-Sent Events。第一条消息包含全部已知值，之后只发送变化的值；每 15 秒发送一条不含数据的心跳。' }],

  ['GET drives', 'user', 'record', 'Drives | Fahrten | 行程列表', 'DriveList', { noCar: true, params: LIST, errors: 'not_found' }],
  ['GET drives/{id}', 'user', 'record', 'One drive with its curves | Eine Fahrt mit ihren Kurven | 单次行程及曲线', 'DriveDetail', { params: ID, errors: 'not_found' }],
  ['GET drives/{id}/track.kml', 'user', 'record', 'Track as KML | Strecke als KML | 导出 KML 轨迹', null, { params: [...ID, TZ], type: 'application/vnd.google-earth.kml+xml', errors: 'not_found' }],
  ['GET drives/{id}/track.gpx', 'user', 'record', 'Track as GPX | Strecke als GPX | 导出 GPX 轨迹', null, { params: [...ID, TZ], type: 'application/gpx+xml', errors: 'not_found' }],
  ['GET routes', 'user', 'record', 'Drives with their lines for a map | Fahrten mit ihren Linien für eine Karte | 用于地图的路线', 'Routes', { params: TIME, errors: 'not_found' }],
  ['GET charges', 'user', 'record', 'Charges | Ladevorgänge | 充电列表', 'ChargeList', { noCar: true, params: [...LIST, LIST_PLACE, ['missing', 'int', '1 = completed charges without a price | 1 = abgeschlossene Ladevorgänge ohne Preis | 1 = 未计价的已完成记录']], errors: 'not_found' }],
  ['GET charges/{id}', 'user', 'record', 'One charge with its curves | Ein Ladevorgang mit seinen Kurven | 单次充电及曲线', 'ChargeDetail', { params: ID, errors: 'not_found' }],
  ['GET parking', 'user', 'record', 'Stays and their places | Aufenthalte und ihre Orte | 驻车列表与地点', 'StayList', { noCar: true, params: [...LIST, LIST_PLACE], errors: 'not_found' }],
  ['GET parking/{id}', 'user', 'record', 'Temperatures of one stay | Temperaturen eines Aufenthalts | 单次驻车的温度', 'StayDetail', { params: ID, errors: 'not_found' }],
  ['GET stats', 'user', 'record', 'Statistics | Statistik | 统计', 'Stats', { noCar: true, params: TIME, errors: 'not_found' }],

  ['GET prefs', 'user', 'own', 'Preferences | Vorlieben | 偏好设置', 'Prefs'],
  ['POST prefs', 'user', 'own', 'Change preferences | Vorlieben ändern | 修改偏好', 'Prefs', { body: ['PrefsInput', { pageSize: 20 }] }],
  ['GET look', 'user', 'own', 'Picture of the car | Bild des Autos | 车辆外观', 'LookState'],
  ['POST look', 'user', 'own', 'Choose the picture | Bild wählen | 选择外观', 'OwnLook', { body: ['LookInput', { model: 'y', colour: '#1f6fe5' }] }],
  ['GET cockpits', 'user', 'own', 'Cockpit layouts | Cockpit-Layouts | 驾驶舱布局', 'Layouts'],
  ['POST cockpits', 'user', 'own', 'Save a new layout and use it | Neues Layout speichern und benutzen | 新建并使用布局', 'SavedLayout', { body: ['LayoutInput', layout], errors: 'bad_layout_name too_many_layouts' }],
  ['POST cockpits/{id}', 'user', 'own', 'Change a layout | Layout ändern | 修改布局', 'SavedLayout', { params: ID, body: ['LayoutInput', layout], errors: 'bad_layout_name missing_layout' }],
  ['DELETE cockpits/{id}', 'user', 'own', 'Delete a layout | Layout löschen | 删除布局', 'LayoutsLeft', { params: ID, errors: 'missing_layout' }],
  ['POST usecockpit', 'user', 'own', 'Choose the layout in use | Benutztes Layout wählen | 选择当前布局', 'Empty', { body: ['IdInput', { id: 0 }], errors: 'missing_layout' }],

  ['GET options', 'user', 'admin', 'Options | Optionen | 选项', 'Options'],
  ['POST options', 'admin', 'admin', 'Change options | Optionen ändern | 修改选项', 'Options', { body: ['OptionsInput', { currency: 'EUR', capacity: 75, price: .45 }], errors: 'bad_key bad_capacity bad_price' }],
  ['GET places', 'admin', 'admin', 'Places | Orte | 地点列表', '[Place]'],
  ['POST places', 'admin', 'admin', 'Add a place | Ort hinzufügen | 添加地点', '[Place]', { body: ['PlaceInput', sample], errors: 'bad_place' }],
  ['POST places/{id}', 'admin', 'admin', 'Change a place | Ort ändern | 修改地点', '[Place]', { params: ID, body: ['PlaceInput', sample], errors: 'bad_place missing_place' }],
  ['DELETE places/{id}', 'admin', 'admin', 'Delete a place | Ort löschen | 删除地点', '[Place]', { params: ID }],
  ['POST cost/{id}', 'admin', 'admin', 'Enter the cost of a charge | Kosten eines Ladevorgangs eintragen | 填写充电费用', 'Empty', { params: ID, body: ['CostInput', { cost: 12.5 }], errors: 'bad_place missing_place' }],
  ['GET users', 'admin', 'admin', 'Accounts | Konten | 账号列表', '[Account]'],
  ['POST users', 'admin', 'admin', 'Add an account | Konto hinzufügen | 添加账号', '[Account]', { closed: true, body: ['NewAccount', { name: '', role: 'user', password: '' }], errors: 'bad_name short taken' }],
  ['POST users/{id}', 'admin', 'admin', 'Change an account | Konto ändern | 修改账号', '[Account]', { closed: true, params: ID, body: ['AccountInput', { name: '', role: 'user' }], errors: 'bad_name short taken last_admin missing' }],
  ['DELETE users/{id}', 'admin', 'admin', 'Delete an account | Konto löschen | 删除账号', '[Account]', { closed: true, params: ID, errors: 'self last_admin missing' }],
  ['GET checks', 'admin', 'admin', 'What works and what is missing | Was läuft und was fehlt | 运行检查', 'Checks'],
  ['GET source', 'admin', 'admin', 'Connection to Tesla | Verbindung zu Tesla | 特斯拉连接', 'Source', { closed: true, text: 'Tokens never come out again. | Tokens werden nie wieder ausgegeben. | 令牌不会再次输出。' }],
  ['POST source', 'admin', 'admin', 'Choose the source and connect | Quelle wählen und verbinden | 选择来源并连接', 'Source', { closed: true, body: ['SourceInput', { kind: 'owner', region: 'world', token: '', agree: false }], errors: 'no_consent source_fixed source_busy source_not_ready source_no_car source_login source_refused source_limit source_unreachable' }],
  ['POST signin', 'admin', 'admin', 'Begin a sign-in at Tesla | Anmeldung bei Tesla beginnen | 开始登录特斯拉', 'SignInStart', { closed: true, body: ['SignInInput', { kind: 'owner', region: 'world', agree: false }], errors: 'no_consent source_fixed source_not_ready' }],
  ['POST signedin', 'admin', 'admin', 'Finish the sign-in and connect | Anmeldung abschließen und verbinden | 完成登录并连接', 'Source', { closed: true, body: ['SignInEnd', { back: '' }], errors: 'signin_address signin_over signin_failed source_fixed source_busy source_no_car source_login source_refused source_limit source_unreachable' }],
  ['GET helper/{id}', 'all', 'admin', 'Script that brings the answer of Tesla back to the page | Skript, das die Antwort von Tesla zur Seite zurückbringt | 将特斯拉的登录结果带回网页的脚本', null, { closed: true, params: [['id', 'str', '', 'x'], ['system', 'mac/linux/windows', ''], ['lang', 'en/de/zh', '']], type: 'text/plain; charset=utf-8', errors: 'not_found', text: 'It can be read without a login, because a terminal fetches it. It holds no token and is gone after ten minutes. | Ohne Anmeldung lesbar, weil ein Terminal es holt. Es enthält kein Token und verschwindet nach zehn Minuten. | 由终端获取，因此无需登录即可读取。其中不含令牌，十分钟后失效。' }],
  ['DELETE source', 'admin', 'admin', 'Disconnect and forget the token | Trennen und das Token vergessen | 断开并清除令牌', 'Source', { closed: true, errors: 'source_fixed' }],
  ['POST usecar', 'admin', 'admin', 'Choose the car of the account | Auto des Kontos wählen | 选择账号中的车辆', 'Source', { closed: true, body: ['CarInput', { key: '' }], errors: 'source_fixed' }],
  ['POST setupdone', 'admin', 'admin', 'Finish the first steps | Erste Schritte abschließen | 结束初始设置', 'Empty', { body: ['Empty', {}] }],

  ...[
    ['GET ', 'Files and tables | Dateien und Tabellen | 文件与数据表', 'DbInfo'],
    ['GET rows', 'Rows of a table | Zeilen einer Tabelle | 查看表数据', 'DbRows', { params: [['file', 'history/auth', '', 'history'], ['table', 'str', '', 'drives'], ['page', 'int', ''], ['size', 'int', '5–50'], ['sort', 'str', 'Column | Spalte | 排序列'], ['desc', 'int', '1 = descending | 1 = absteigend | 1 为降序']], errors: 'missing_table busy' }],
    ['POST query', 'Reading SQL query | Lesende SQL-Abfrage | 只读 SQL 查询', 'DbResult', { body: ['SqlInput', { sql: 'SELECT count(*) AS n FROM drives' }], errors: 'bad_sql too_slow busy' }],
    ['GET job', 'Progress of the job | Stand der Aufgabe | 任务进度', 'Job?'],
    ['POST stop', 'Stop the job | Aufgabe anhalten | 停止任务', 'Job?', { body: ['Empty', {}] }],
    ['POST check', 'Check the files | Dateien prüfen | 检查文件完整性', 'Job', { body: ['Empty', {}], errors: 'db_busy' }],
    ['GET backups', 'Backups on the server | Sicherungen auf dem Server | 服务器上的备份', '[Backup]'],
    ['GET backups/{name}', 'Download a backup | Sicherung herunterladen | 下载备份', null, { params: [['name', 'str', '']], type: 'application/gzip', errors: 'missing_backup' }],
    ['POST backups', 'Make a backup | Sicherung anlegen | 创建备份', 'Job', { body: ['Empty', {}], errors: 'db_busy' }],
    ['DELETE backups/{name}', 'Delete a backup | Sicherung löschen | 删除备份', '[Backup]', { params: [['name', 'str', '']], errors: 'missing_backup db_busy' }],
    ['GET export', 'Export one table, or everything | Eine Tabelle oder alles exportieren | 导出单表或全部数据', null, { params: [['table', 'str', 'Without it: everything as ndjson.gz | Ohne: alles als ndjson.gz | 不填则导出全部（ndjson.gz）'], ['format', 'json/csv', '']], type: 'application/octet-stream', errors: 'missing_table busy' }],
    ['POST upload', 'Begin an upload | Upload beginnen | 开始上传', 'Upload', { body: ['UploadInput', { size: 1 }], errors: 'db_busy no_space' }],
    ['POST part', 'Send one piece | Ein Stück senden | 上传一段', 'Got', { params: [['id', 'int', ''], ['at', 'int', 'Bytes sent so far | Bisher gesendete Bytes | 已上传字节数', 0]], raw: true, errors: 'bad_upload' }],
    ['POST inspect', 'Look into the uploaded file | Hochgeladene Datei ansehen | 检查上传的文件', 'Job', { body: ['IdInput', { id: 1 }], errors: 'bad_upload db_busy' }],
    ['POST import', 'Add what is missing | Fehlendes hinzufügen | 导入缺少的数据', 'Job', { body: ['ImportInput', {}], errors: 'bad_upload not_inside db_busy' }],
    ['POST restore', 'Replace everything | Alles ersetzen | 恢复（替换全部数据）', 'Job', { body: ['RestoreInput', { sure: false }], errors: 'missing_backup bad_upload db_busy' }],
    ['GET pace', 'How often lines are recorded, and which stops belong to a drive | Wie oft aufgezeichnet wird und welche Stopps zur Fahrt gehören | 记录间隔与短停合并', 'Pace'],
    ['POST pace', 'Change these choices | Diese Auswahl ändern | 修改记录间隔与短停合并', 'Pace', { body: ['PaceInput', { drive: 1, charge: 1, pause: 5 }] }],
  ].map(([way, title, answer, more]) => { const [m, p] = way.split(' '); return [`${m} db${p && '/' + p}`, 'admin', 'database', title, answer, { closed: true, ...more }]; }),
];

const INFO = 'All answers are JSON and all addresses begin with `/api/v1`. Sign in first; a cookie keeps the session. Requests that change something need `Content-Type: application/json` and an `Origin` header with the address of this server, which browsers add by themselves. Failures answer with `{"error": "code"}`. Within version 1, addresses and fields may be added, but none is removed or changes its meaning; ignore fields you do not know. | Alle Antworten sind JSON, alle Adressen beginnen mit `/api/v1`. Zuerst anmelden; ein Cookie hält die Sitzung. Anfragen, die etwas ändern, brauchen `Content-Type: application/json` und eine Kopfzeile `Origin` mit der Adresse dieses Servers, die Browser von selbst mitschicken. Fehler antworten mit `{"error": "code"}`. Innerhalb von Version 1 können Adressen und Felder hinzukommen, aber keine entfallen oder ihre Bedeutung ändern; unbekannte Felder bitte übergehen. | 所有响应均为 JSON，所有地址以 `/api/v1` 开头。先登录，会话由 Cookie 保持。会修改数据的请求需要 `Content-Type: application/json`，以及值为本服务器地址的 `Origin` 请求头（浏览器会自动添加）。出错时返回 `{"error": "代码"}`。在版本 1 内，可能新增地址和字段，但不会删除已有内容或改变其含义；遇到不认识的字段请忽略。';
const SERVERS = [['/sandbox', 'Sandbox: an invented car | Sandkasten: ein erfundenes Auto | 沙盒：虚构的车辆'], ['/', 'This server | Dieser Server | 本服务器']];

const LANGS = ['en', 'de', 'zh'], made = new Map();
export default function openapi(lang, version) {
  const at = Math.max(0, LANGS.indexOf(lang)); if (made.has(at)) return made.get(at);
  const say = s => { const l = s.split(' | '); return l[at] ?? l[0]; };
  const field = s => { const i = s.indexOf(': '), t = type(i < 0 ? s : s.slice(0, i)); return i < 0 ? t : { ...t, description: say(s.slice(i + 2)) }; };
  const object = o => { const l = Object.entries(o).filter(([, v]) => v !== undefined), must = l.filter(([k]) => !k.endsWith('?')).map(([k]) => k); return { type: 'object', properties: Object.fromEntries(l.map(([k, v]) => [k.replace('?', ''), field(v)])), ...(must.length && { required: must }) }; };
  const paths = {}, SAFE = 'bad_request';
  for (const [way, who, tag, title, answer, o = {}] of OPS) {
    const [method, path] = way.split(' '), full = ROOT + path, change = method !== 'GET', codes = new Set([...(o.errors ?? '').split(' ').filter(Boolean).map(c => c === 'not_found' ? 'not found' : c), ...(change || tag === 'database' ? [SAFE] : []), ...(who === 'all' ? [] : ['signed_out']), ...(who === 'admin' ? ['forbidden'] : [])]), by = {};
    for (const c of codes) (by[ERRORS[c][0]] ??= []).push(c);
    if (change) (by[403] ??= []).push(SAFE);
    const schema = answer && (o.noCar ? { anyOf: [type(answer), type('NoCar')] } : type(answer));
    (paths[full] ??= {})[method.toLowerCase()] = {
      tags: [tag], operationId: method.toLowerCase() + path.replace(/[{}]/g, '').replace(/(^|[^a-z]+)([a-z])/g, (_, a, b) => b.toUpperCase()), summary: say(title), ...(o.text && { description: say(o.text) }), 'x-role': who, ...(o.closed && { 'x-sandbox': false }), ...(who === 'all' && { security: [] }),
      ...(o.params && { parameters: o.params.map(([name, t, text, example]) => { const inPath = path.includes(`{${name}}`); return { name, in: inPath ? 'path' : 'query', required: inPath, schema: type(t), ...(text && { description: say(text) }), ...(example !== undefined && { example }) }; }) }),
      ...(o.body && { requestBody: { required: true, content: { 'application/json': { schema: type(o.body[0]), example: o.body[1] } } } }), ...(o.raw && { requestBody: { required: true, content: { 'application/octet-stream': { schema: {} } } } }),
      responses: {
        200: { description: 'OK', ...(o.cookie && { headers: { 'Set-Cookie': { schema: { type: 'string' } } } }), content: { [o.type ?? 'application/json']: { schema: schema ?? { type: 'string' } } } },
        ...Object.fromEntries(Object.entries(by).map(([status, l]) => [status, { description: l.map(c => '`' + c + '`').join(', '), content: { 'application/json': { schema: type('Error') } } }])),
      },
    };
  }
  const spec = {
    openapi: '3.1.0', info: { title: 'Nikolane API', version, description: say(INFO), license: { name: 'AGPL-3.0-or-later', identifier: 'AGPL-3.0-or-later' } },
    servers: SERVERS.map(([url, text]) => ({ url, description: say(text) })), tags: Object.entries(TAGS).map(([name, [title, text]]) => ({ name, 'x-title': say(title), description: say(text) })), security: [{ session: [] }], paths,
    components: {
      securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'nikolane_sid', description: say('Over https the name is __Host-nikolane_sid, in the sandbox nikolane_sandbox or __Host-nikolane_sandbox. | Über https heißt es __Host-nikolane_sid, im Sandkasten nikolane_sandbox oder __Host-nikolane_sandbox. | 通过 https 访问时名称为 __Host-nikolane_sid；沙盒中为 nikolane_sandbox 或 __Host-nikolane_sandbox。') } },
      schemas: Object.fromEntries(Object.entries(SCHEMAS).map(([k, v]) => [k, object(v)])),
    },
    'x-errors': Object.entries(ERRORS).map(([code, [status, text]]) => ({ code, status, description: say(text) })),
  };
  made.set(at, spec); return spec;
}
