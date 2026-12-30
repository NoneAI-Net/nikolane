// Side views of the Tesla models, drawn for this app. The proportions follow the dimensions in the owner's manuals.
// Points are "x,y"; "|" starts a new edge, points within an edge are joined by a smooth curve.
// w: centres of the wheels, cy: their height, r: tyre, a: radius of the wheel arch, s: lower edge of the sill, g: ground, k: scale to the common size.
const CARS = {
  y: { name: 'Model Y', years: '2025+', w: [82, 383], cy: 156, r: 34, a: 48, ring: 1, s: 175, k: .96, len: 478,
    base: '0,161|2,165 20,168 42,174|60,175|60,150|400,150|400,170|428,169 450,166 471,161|473,150|477,131|440,122|400,150|128,160|40,163|0,161',
    body: '0,162|1,148 0,136 0,122|10,112.2 20,107.2 40,99.5 60,92.3 80,87 100,82.2 120,78|140,66.5 160,55.3 180,46 200,38.5 220,33 240,30 260,28.2 280,28 300,28.8 320,30.4 340,33 360,37 380,42 400,47.2 420,53.2 440,60 455,65 471,67.500|467,78|469,92 474,110 477,131|462,134|452,152|432,157|335,164|128,166|40,165|0,162',
    glass: '139,87|150,77.500 165,66.500 182,56 200,47.500 220,41 240,36.500 262,34 282,34 305,35 325,38 345,41.500 365,46 385,51 403,57|394,64 384,68.500 370,71.500 358,73|260,79|150,85.500|139,87',
    win: ['165,71|187,56 214,45 242,39.5 265,38|257,77|157,83|165,71', '278,38|302,39 330,42.5 351,47|348,71|271,76|278,38', '362,50|395,58|384,65 362,70|362,50'],
    lamp: '5,117|18,110.500 32,107.500 45,106|40,110.500 26,114.500 8,118|5,117', dark: ['8,128|30,126|27,132.500|11,133|8,128'],
    tail: '427,80|468,80|462,84.500|463,94|450,94|427,80', seam: '139,87|134,95 132,120 133,146 136,164M264,79|257,100 255,130 258,163M363,72|370,82|368,95 363,110', bar: '229,95.500|251,93M336,90.500|356,88', mirror: '152,84|157,74 164,70.500 173,71|175,80|166,83|152,84', cam: '114,107|130,105.500|120,111|114,107', lip: '452,67.500|471,67.500|467,77' },
  y0: { name: 'Model Y', years: '2020–2024', w: [80.5, 386], cy: 157, r: 34, a: 49, ring: 1, s: 177, k: .945, len: 475,
    base: '1,161|4,166 20,170 40,176|60,176|60,150|400,150|400,172|432,170 452,165 471,159|474,140|474,136|440,122|400,150|130,163|40,166|1,161',
    body: '2,163|0,150 1,135 0,118|10,111.6 20,107.300 35,100.500 50,95 65,90.500 80,86.700 100,81.500 118,78|140,66 160,54.600 180,45.200 200,38 220,32.800 240,29.500 260,27.700 280,27.600 300,28.600 320,29.900 340,32.800 360,36 380,41.100 400,46.300 420,52.500 440,58.800 457,64 471,66|467,78|469,95 473,113 475,136|462,143|452,157|436,161|340,166|130,168|40,167|2,163',
    glass: '137,87|150,76.500 165,65.500 182,55.500 200,47 220,40.500 240,36 262,33.500 282,33.500 305,35 325,37.500 345,41.500 365,46 385,50.500 406,56|396,63 384,68 368,71.500|262,79|150,85|137,87',
    win: ['165,71|187,56 214,45 242,39.5 265,38|257,77|157,83|165,71', '278,38|302,39 330,42.5 351,47|348,71|271,76|278,38', '362,50|396,58|384,65 362,70|362,50'],
    lamp: '11,116|24,107.500 38,102 53,98|46,104.500 30,112 14,117.500|11,116', dark: ['3,145.500|18,145.500|17,150|6,150|3,145.500'],
    tail: '431,79|465,80|468,92|453,95|431,79', seam: '137,87|132,98 130,120 132,146 134,167M266,79|258,100 256,130 259,166M369,72|374,82|371,95 366,112', bar: '229,96.500|250,94M338,91.500|359,89', mirror: '152,84|156,73 164,69.500 173,70.500|176,80|167,83|152,84', cam: '111,107|128,105|117,111|111,107', lip: '452,63|471,66|467,77' },
  m3: { name: 'Model 3', years: '2024+', w: [81, 380], cy: 158.5, r: 33.5, a: 39.5, s: 177, k: .96, len: 472,
    base: '60,150|400,150|432,172|450,170|468,164|470,147|440,135|400,150|330,178|122,178|60,170|60,150',
    body: '0,168|0,161|5,156 2,145 0,132.700|10,125.800 20,120.900 30,116.800 40,112.500 50,109.100 60,106.200 80,102 100,99.200 118,96.800|140,84.400 160,74.600 180,65.900 200,58.800 220,53.200 240,50 260,47.800 280,46.500 300,47 320,48.700 340,51.200 360,55 380,59.900 400,65.700 420,72.500 440,80 452,84 465,86.500|461,99|463,114 467,125 471,134|470,147|456,153|448,167|422,175|338,175|122,175|42,177|15,173 0,168',
    glass: '138,101|150,92.500 170,80.500 190,71 210,63.800 230,59 250,56.300 270,55 290,55.700 310,57.700 330,61 350,64.700 372,69.500 395,75.500|388,81 377,85.500 363,88|260,94|150,99.500|138,101',
    win: ['186,83|202,73.500 220,67.500 240,64 260,62.500|250,92.500|186,95.500|186,83', '278,63|300,63.300 322,65.500 344,70|341,87.500|276,91.500|278,63', '367,73.500|380,77|368,81|367,73.500'],
    lamp: '10,130|22,122.500 36,118.500 52,116.500|42,122 28,126 12,130.500|10,130', dark: ['0,163|10,169|0,167|0,163'],
    tail: '423,94|455,95|461,101|460,109|444,109|423,94', seam: '139,101|136,115 136,140 140,166|300,164.500 322,157 345,131 370,96|364,87M259,95|255,115 255,143 256,164', bar: '227,108|247,105.500M332,103.500|352,101.500', mirror: '157,96|161,88 168,85 177,86|180,95|170,96.500|157,96', cam: '115,116.500|131,115.500|120,122|115,116.500', lip: '447,83.500|465,86.500|461,98' },
  m30: { name: 'Model 3', years: '2017–2023', w: [117, 396], cy: 148, r: 32.5, a: 38, s: 165, k: 1.03, x: 57, len: 413, g: 180.5,
    base: '100,140|400,140|433,161|456,157|466,142|430,130|400,140|350,166|158,166|100,160|100,140',
    body: '59,152|62,146 58,140 58,130 58,123|69,113.500 80,106.500 100,98.700 120,94.700 140,91.800 162,88.500|180,78 200,68.100 220,59.500 240,53.400 260,49.200 280,46.600 300,45.500 320,46 340,47.700 360,50.600 380,55.300 400,61.200 420,68.100 440,75 450,78.200 461,81|458,92|461,110 469,124|467,140 463,147|455,154|432,160|355,163|158,163|85,165|66,161 59,152',
    glass: '180,92.500|195,82 212,72.500 230,63.500 250,56.800 272,53 295,51.500 320,52.700 345,56 370,61 388,66 402,71|391,77 378,80.500 362,82.500|280,87.500|190,91.800|180,92.500',
    win: ['222,79|236,70 256,64.500 281,62.500|272,86|226,88.500|222,79', '301,61.500|325,63.500 350,71|346,82|296,86|301,61.500'],
    lamp: '64,118|78,107 90,102.500 101,100.500|92,108.500 78,115.500 66,119|64,118', dark: ['61,137|70,136|69,141|62,141|61,137'],
    tail: '433,87.500|461,88|459,100|450,99.500|433,87.500', seam: '174,94|169,110 169,140 172,155|320,152.500 338,147 360,123 386,88|379,81M284,88|279,105 279,152', line: '254,99.500|274,98M351,96.500|371,94.500', mirror: '188,92|192,83 199,79 207,80|210,89|200,92|188,92', cam: '149,109|165,107.500|154,113|149,109', lip: '443,76|461,81|458,91' },
  s: { name: 'Model S', years: '2021+', w: [85, 400], cy: 160.5, r: 35.5, a: 42, s: 181, k: .94, x: -4, len: 511, g: 196,
    base: '60,150|420,150|445,180|470,178 490,173 505,164|507,151|470,140|420,150|330,182|120,182|60,170|60,150',
    body: '-5,175|3,168 0,155 -4,146 0,132|10,124.300 20,118.700 35,112 50,107.500 65,103.500 80,100.900 100,98.300 130,95|145,87.200 160,79.500 180,70.500 200,62.700 220,56.200 240,51.500 260,48.800 280,47 300,47 320,48 340,49.700 360,52.400 380,56 400,60.800 420,67 440,73.800 460,81 477,87|486,90|496,92|497,108 502,125 507,140|507,151|495,157|486,170|445,178|360,181|125,181|45,182|18,180 -5,175',
    glass: '163,98.500|180,87 197,76.500 215,68 235,61.200 257,56.700 280,55 305,55.700 330,58 355,62 382,67.500 410,73.500|400,80 385,85 365,88|270,94|175,97.800|163,98.500',
    win: ['208,82|225,72.500 248,67 275,64.500|264,92.500|210,96|208,82', '296,64|320,65 345,68.500|354,87|292,92|296,64'],
    lamp: '3,130|14,121.500 30,116.500 51,115|40,120.500 28,130|16,132|3,130', dark: ['4,154.500|24,151|26,153|19,157|5,158|4,154.500'],
    tail: '456,108|465,100.500 475,97.500 496,100|497,108|490,111|460,111|456,108', seam: '163,99|156,108 155,135 157,171|330,170|360,134 384,105 390,93|381,86M274,94|273,110 273,170', bar: '240,108|262,105.500M349,102|371,99', mirror: '175,97.500|181,88 190,83.500 201,84|202,95|190,97|175,97.500', cam: '118,116.500|138,115.500|126,122|118,116.500', spoil: '478,90|501,87|499,92|486,93|478,90' },
  s0: { name: 'Model S', years: '2012–2020', w: [93, 390], cy: 155, r: 34, a: 39, s: 174, k: .985, len: 497, g: 189, silver: 1,
    base: '70,150|410,150|430,174|475,170 490,162|496,150|470,140|410,150|330,175|130,175|70,165|70,150',
    body: '0,168|2,158 1,145 2,131|10,122.300 20,117.500 35,111.800 50,107.200 65,103.500 80,100.200 100,96.200 132,91|146,84.300 160,77.500 180,67.900 200,59.600 220,53.300 240,48.900 260,46.500 280,45.300 300,45.300 320,46.400 340,48.500 360,51.600 380,55.600 400,60.700 420,66.800 440,73.600 455,79 470,84|485,87|484,97|485,110 490,126 497,138|496,150|484,155|474,167|430,172|350,173|132,174|58,174|28,173 0,168',
    glass: '172,93.500|188,82.500 205,73 225,64.500 250,58.500 276,56 300,56 325,58 350,62 372,66.500 384,70.500|389,75 385,79.500 372,83 356,85.500|270,92|182,93.500|172,93.500',
    win: ['210,83|228,69.500 250,64 275,61.500|264,91|215,92.700|210,83', '296,61.500|320,62.500 344,65.500|354,84.500|293,89.500|296,61.500'],
    lamp: '16,126|27,118.500 43,113.500 62,112|50,120 36,125.500|16,126', dark: ['10,152|24,148 40,147|37,160|14,163|10,152'],
    tail: '440,108.500|454,97.500 468,95 485,95|486,108.500|440,108.500', seam: '168,94.500|159,103 158,135 160,165|325,164|355,128 372,103 378,92|370,84M274,92.500|269,105 269,164', line: '237,105|258,103M340,100|362,97.500', mirror: '175,94|181,85 190,81.500 202,82.500|206,93|192,95|175,94', cam: '131,112.500|146,111.500|137,117|131,112.500', spoil: '468,89|490,85|487,90|476,91|468,89' },
  x: { name: 'Model X', years: '2021+', w: [131, 415], cy: 151, r: 34, a: 47, ring: 1, s: 166, k: 1.04, x: 53, len: 451, g: 185,
    base: '54,148|60,155 75,158 92,164|110,165|110,140|430,140|440,164|468,163 485,158 498,153|503,137|480,125|440,125|178,157|90,157|54,148',
    body: '54,148|56,140 53,125 55,105|65,97.500 80,89.800 100,82.900 120,77.400 140,72.700 158,68.500|180,59.500 200,50 220,41.300 240,34 260,28.700 280,25.200 300,23 320,22 340,22.200 360,23.600 380,26 400,29.300 420,33.800 440,39.600 460,46.500 480,54.500|502,64|500,80|504,105 503,130|498,138|466,144|372,151|178,155|90,156|68,154 54,148',
    glass: '168,84.500|183,74.500 200,63.500 220,52.500 240,43.800 262,37.800 286,34.500 310,33.500 340,34.200 370,37.200 400,42.500 430,49.500 457,56.500|446,63 430,66.500|305,77|185,83.800|168,84.500',
    win: ['224,62|242,49.500 266,42.500 293,40|290,73|222,78.500|224,62', '324,37|350,37.500 378,41|373,63|319,68.500|324,37'],
    lamp: '60,106|70,100 85,97.500 99,98|90,107|66,110|60,106', dark: ['55,130|72,129|69,133|58,133|55,130'],
    tail: '471,93|485,82 497,77|500,94|471,93', seam: '185,84|180,95 178,125 179,154M308,34|300,90 296,125 294,153M415,40|420,68 413,107', bar: '280,90|300,87.500 320,86.500', mirror: '190,82|195,73 203,69.500 212,71.500|213,80|203,82|190,82', cam: '160,101|175,99.500|166,104.500|160,101', spoil: '477,55|490,54|501,52|500,57|486,58|477,55' },
  x0: { name: 'Model X', years: '2015–2020', w: [98, 395], cy: 156, r: 34, a: 48.5, ring: 1, s: 171, k: .985, len: 504, g: 190, silver: 1,
    base: '1,157|14,163 34,167 56,172|80,172|80,150|420,150|430,172|455,170 480,162 502,153|504,136|480,125|440,125|147,150|50,150|6,152|1,157',
    body: '2,157|3,148 1,135 0,116|10,104.700 20,100 35,94.500 50,89.800 65,85.700 80,82.200 100,78.300 120,76|140,65 160,54.500 180,45.300 200,37.500 220,31 240,26.500 260,23.700 280,22 300,21.300 320,21.500 340,22.600 360,24.700 380,27.500 400,31.200 420,36.200 440,42.400 460,49.800 480,58|502,68|500,85|504,112 503,136|494,141|447,147|346,153|147,157|50,159|25,159 2,157',
    glass: '146,82.500|160,73 176,62.500 195,51 215,42.300 240,36 265,33 292,32 320,32.300 350,35 380,40 405,46.500 432,57|429,62 416,65 400,67|290,75|160,81.500|146,82.500',
    win: ['186,62|206,49 236,41 268,38|260,77|183,80|186,62', '301,38|332,38.500 369,43|367,69|297,74|301,38'],
    lamp: '14,111|25,103.500 44,99.800 66,99|56,107.500 40,112.500 18,114|14,111', dark: ['28,135|36,133|33,152|27,152|28,135'],
    tail: '453,95|470,82 485,77 495,80|493,95|453,95', seam: '154,83|150,95 149,130 151,156M285,32|276,90 270,125 268,154M400,40|401,68 392,106', line: '253,90|275,88 298,87', mirror: '160,81|166,71 175,66.500 184,68.500|186,79|174,81.500|160,81', cam: '130,101.500|145,100|136,104.500|130,101.500', spoil: '476,60|490,58|503,55|500,60|486,64|476,60' },
  c: { name: 'Cybertruck', years: '2023+', w: [85, 452], cy: 150, r: 43, a: 0, s: 165, k: .92, x: -3, len: 573, g: 193, steel: 1,
    base: '-3,130|0,150|5,155|34,166|70,164|60,120|460,120|500,164|540,160|560,155|568,126|515,126|500,124|390,152|150,153|40,124|2,124|-3,130',
    body: '2,92|232,12|360,27|565,58|558,118|515,121|502,124|484,90|416,92|390,130|384,152|150,152|148,134|116,93|53,95|40,124|2,124|2,92',
    top: '2,92|232,12|360,27|565,58|360,67|28,84|2,92', low: '150,134|389,131|384,152|150,152|150,134', front: '2,92|28,85|30,124|2,124|2,92',
    glass: '77,73|236,19|360,33|361,56|77,73', win: ['168,52|236,24 248,24 254,30|255,60|186,66|168,52', '275,34|284,28 340,34 346,40|345,55|283,59 275,53|275,34'],
    trim: ['28,126|53,90|118,87|150,133|150,166|138,166|138,136|112,95|60,97|42,126|34,166|22,160|28,126', '382,153|384,130|416,86|484,84|515,124|503,166|502,128|478,93|423,95|398,135|397,171|382,153'],
    well: ['42,126|60,97|112,95|138,136|138,164|36,164|42,126', '398,135|423,95|478,93|502,128|502,164|398,164|398,135'],
    lamp: '3,92.500|28,84.500|28,87|3,95|3,92.500', dark: [], tail: '536,122.500|548,122|547,125.500|537,126|536,122.500', seam: '152,75|149,83|149,131M263,63|260,70|259,150M362,60|360,150', mirror: '152,68|172,47|183,60|181,68|152,68', mirrorDark: 1 },
};
export const MODELS = ['m3', 'm30', 'y', 'y0', 's', 's0', 'x', 'x0', 'c'];
export const carName = m => `${CARS[m].name} ${CARS[m].years}`;
export const carLabel = m => [CARS[m].name, CARS[m].years];

// Tesla's colours, as close as a screen shows them.
export const PAINTS = { pearl: '#f1f2f3', silver: '#c3c7ca', quick: '#9b9fa3', stealth: '#55595d', midnight: '#3b4046', black: '#17191c', blue: '#1d4487', glacier: '#8fa9bd', red: '#a81f2a', ultra: '#8e0f1c', cherry: '#4d0d16', steel: '#b3b6b8' };

const n = v => +v.toFixed(1);
// One edge as [its first point, SVG path data]: a Catmull-Rom curve through all points, written as Bézier curves.
function edge(text) {
  const p = text.trim().split(' ').map(q => q.split(',').map(Number));
  let d = '';
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], e = p[i + 2] ?? c;
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return [p[0], d];
}
// A whole outline: "M" separates lines, "|" edges that meet in a corner.
const path = text => text.split('M').map(s => s.split('|').map((e, i) => { const [[x, y], d] = edge(e); return `${i ? 'L' : 'M'}${x} ${y}${d}`; }).join('')).join('');
const drawn = new Map();
let count = 0;

// The same gradients are compiled into iOS assets and Android vector drawables.
// Use object-relative coordinates so each reflecting surface follows the model's proportions.
function gradients(id) {
  const stops = list => list.map(([offset, colour, opacity = 1]) => `<stop offset="${offset}" stop-color="#${colour}" stop-opacity="${opacity}"/>`).join('');
  const linear = (name, list, x = 0, y = 1) => `<linearGradient id="${id}${name}" x1="0" y1="0" x2="${x}" y2="${y}">${stops(list)}</linearGradient>`;
  const radial = (name, list) => `<radialGradient id="${id}${name}">${stops(list)}</radialGradient>`;
  const lamps = (front = true, rear = true) =>
    linear('mirror', [[0,'e1f4ff',.63],[.26,'afcfea',.18],[.63,'08172a',.36],[.7,'041427',.88],[1,'030a10',.7]]) +
    (front ? linear('lamp', [[0,'405064'],[.33,'f9fdff'],[.58,'c3e1ff'],[.62,'ffffff'],[.8,'e4f6ff'],[1,'53657b']]) : '') +
    (rear ? linear('tail', [[0,'740616'],[.22,'e32b38'],[.38,'ff8779'],[.46,'ff3024'],[.64,'901122'],[.91,'400616'],[1,'ed2637']]) : '');
  return { linear, radial, lamps };
}
function defs(id, c) {
  const { linear, radial, lamps } = gradients(id);
  const bright = c.silver;
  return '<defs>' +
    radial('ground', [[0,'03060a',.72],[.5,'03060a',.48],[1,'03060a',0]]) +
    linear('paint', c.steel
      ? [[0,'ffffff',.5],[.32,'d8e6f5',.12],[.36,'172032',.28],[.82,'071021',.08],[1,'00030a',.5]]
      : [[0,'ffffff',.76],[.09,'c1deff',.24],[.24,'152033',.06],[.35,'c0dcff',.19],[.41,'e2f1ff',.28],[.48,'c5dcff',.08],[.55,'335488',.06],[.715,'06102a',.34],[.79,'030818',.39],[.89,'789dd1',.08],[.942,'030a1c',.31],[1,'000412',.7]]) +
    linear('panels', [[0,'020710',.5],[.06,'1e355c',.09],[.165,'c7e4ff',.16],[.27,'030a17',.26],[.44,'152743',0],[.64,'d0e6ff',.07],[.72,'07122a',.16],[.84,'d6e8ff',.22],[.92,'a9c5e0',.03],[1,'000412',.5]],1,0) +
    linear('shoulder', [[0,'ffffff',.02],[.25,'cbe2ff',.14],[.46,'eff7ff',.37],[.61,'c5ddff',.02],[1,'101828',.03]]) +
    linear('glint', [[0,'ffffff',0],[.13,'ffffff',.63],[.39,'d5e9ff',.11],[.72,'ffffff',.44],[1,'ffffff',0]],1,0) +
    linear('sill', [[0,'7ca9e0',0],[.53,'92b7f1',.07],[.76,'cee7ff',.21],[.87,'0a1832',.16],[1,'000412',.55]]) +
    linear('roof', [[0,'8795a7'],[.065,'344251'],[.19,'151e28'],[.63,'05090f'],[1,'343e4a']]) +
    linear('window', [[0,'768ca5'],[.25,'40536b'],[.61,'1b2837'],[.79,'0c1622'],[1,'1f2c39']]) +
    linear('reflection', [[0,'e7f2ff',.08],[.32,'f1f8ff',.23],[.34,'bacde0',.16],[.73,'132842',.09],[1,'061222',.48]],.95,.23) +
    linear('privacy', [[0,'a8c1d9',.04],[.58,'09101c',.58],[.62,'13202e',.52],[1,'0a121f',.65]],.9,.26) +
    linear('fender', [[0,'abcfff',.04],[.18,'e3f0ff',.27],[.55,'c1deff',.04],[.84,'102238',.2],[1,'020810',0]],1,0) +
    lamps() +
    linear('trim', [[0,'404957'],[.34,'202630'],[.8,'101419'],[1,'29323b']]) +
    radial('tyre', [[0,'06090c'],[.74,'050608'],[.81,'252a30'],[.85,'14181e'],[.96,'0a0c11'],[1,'2b3038']]) +
    linear('lip', [[0,'f0f3f7'],[.26,'778491'],[.46,'353d49'],[.8,'c5d1d9'],[1,'616b75']],.28,1) +
    linear('alloy', [[0,'f3f7fc'],[.32,bright?'d3dae0':'949ea9'],[.54,bright?'8c99a5':'465161'],[.87,'bbc6d0'],[1,'f6fcff']],.22,1) +
    radial('disc', [[0,'16191c'],[.51,'30363c'],[.57,'626b77'],[.9,'444d57'],[1,'242a30']]) + '</defs>';
}

// Two planes on each spoke pick up the light differently.
function wheel(cx, cy, r, c, id) {
  const circle = (q, fill, rim, width = 1) => `<circle cx="${cx}" cy="${cy}" r="${n(r * q)}" fill="${fill}"${rim ? ` stroke="${rim}" stroke-width="${width}"` : ''}/>`;
  const at = (a, q) => `${n(cx + Math.cos(a) * q * r)} ${n(cy + Math.sin(a) * q * r)}`;
  const count = c.steel ? 7 : 10, metal = `url(#${id}alloy)`;
  let blades = '', edges = '', bolts = '';
  for (let i = 0; i < count; i++) {
    const a = i * 2 * Math.PI / count - Math.PI / 2;
    if (c.steel) {
      blades += `M${at(a - .48,.16)}L${at(a - .18,.765)}L${at(a + .18,.765)}L${at(a + .48,.16)}Z`;
      edges += `M${at(a,.18)}L${at(a - .18,.765)}L${at(a,.74)}Z`;
    } else {
      blades += `M${at(a - .4,.16)}L${at(a - .115,.715)}L${at(a + .17,.715)}L${at(a + .17,.64)}L${at(a + .04,.53)}L${at(a + .13,.16)}Z`;
      edges += `M${at(a - .27,.18)}L${at(a - .09,.727)}L${at(a + .13,.727)}L${at(a - .015,.646)}L${at(a - .13,.18)}Z`;
    }
    if (i < 5) bolts += `M${at(i * 2 * Math.PI / 5,.141)}h.1`;
  }
  return circle(1,`url(#${id}tyre)`,'#080b10',.7) + circle(.927,'none','#30353c',.5) +
    circle(.76,`url(#${id}lip)`) + circle(.71,'#090d13') + circle(.586,`url(#${id}disc)`) +
    `<path d="${blades}" fill="${c.steel ? '#343942' : '#242b34'}" stroke="#10151c" stroke-width=".7"/><path d="${edges}" fill="${metal}"/>` +
    circle(.205,'#222933','#0d131b',.8) + `<path d="${bolts}" stroke="#08090c" stroke-width="1.7" stroke-linecap="round"/>` +
    circle(.089,'#121820',metal,.9);
}

// Light runs along the shoulder, then folds back at the rocker panel between the wheel arches.
function highlights(c, id) {
  const [f, r] = c.w, a = c.a, left = f + a, right = r - a, mid = (f + r) / 2;
  const belt = +c.glass.split('|')[0].split(',')[1] + 8, floor = c.s - (c.ring ? 12 : 5);
  const x = f - 27, y = belt + 7, end = r + 30;
  const sheen = (d, name) => `<path d="${d}" fill="url(#${id}${name})"/>`;
  const flank = `M${x} ${y} Q${f} ${belt - 9} ${left} ${belt - 5} Q${mid} ${belt - 2} ${r} ${belt - 17} L${end} ${belt - 15} Q${r} ${belt + 5} ${mid} ${belt + 12} Q${left} ${belt + 17} ${x} ${y}Z`;
  const crease = `M${x} ${y} Q${f} ${belt - 7} ${left} ${belt} Q${mid} ${belt + 4} ${end} ${belt - 15} Q${mid} ${belt + 7} ${left} ${belt + 2} Q${f} ${belt - 6} ${x} ${y}Z`;
  const rocker = `M${left} ${floor} Q${left + 26} ${floor - 23} ${mid} ${floor - 25} L${right - 6} ${floor - 42} L${right} ${floor - 2}Z`;
  const blade = `M${left + 4} ${floor - 8} Q${mid} ${floor - 17} ${right - 4} ${floor - 26} Q${mid} ${floor - 12} ${left + 4} ${floor - 8}Z`;
  const arches = c.w.map(cx => sheen(`M${cx - a - 3} ${c.cy} C${cx - a} ${n(c.cy - a * 1.56)} ${cx + a} ${n(c.cy - a * 1.47)} ${cx + a + 2} ${c.cy} A${a + 2.5} ${a + 2.5} 0 0 0 ${cx - a - 3} ${c.cy}Z`,'fender')).join('');
  return sheen(flank,'shoulder') + sheen(crease,'glint') + sheen(rocker,'sill') + sheen(blade,'glint') + arches;
}
// The glass roof: a dark band under the outline, from the windscreen to the rear window.
function roof(c) {
  const from = c.w[0] + 38, pts = c.body.split(/[| ]/).map(q => q.split(',').map(Number)).filter(([x, y]) => y < 100 && x > from);
  const i = pts.findIndex(([, y]) => y < (c.body.includes('162,88') ? 89 : 200)), top = pts.slice(i).filter(([x]) => x < c.w[1] + 48);
  const [a, b] = [top[0][0], top.at(-1)[0]], low = top.map(([x, y]) => [x, n(y + 5.500 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - a) / (b - a)))) ** .6)]).reverse();
  return path([top, low].map(l => l.map(q => q.join(',')).join(' ')).join('|') + '|' + top[0].join(','));
}
// The whole side view, from the shadow on the ground up to the windows. `id` keeps the colour gradients of several pictures apart.
function shape(m) {
  const c = CARS[m], g = c.g ?? c.cy + c.r, body = path(c.body);
  const arch = (cx, r) => `M${cx - r} ${c.s}V${c.cy}A${r} ${r} 0 0 1 ${cx + r} ${c.cy}V${c.s}Z`;
  const arches = id => c.trim ? `<path fill="#3a3e42" d="${c.trim.map(path).join('')}"/><path fill="#07090c" d="${c.well.map(path).join('')}"/>`
    : c.w.map(x => (c.ring ? `<path fill="url(#${id}trim)" d="${arch(x, c.a)}"/>` : '') + `<path fill="#0c0d0f" d="${arch(x, c.ring ? c.a - 4.500 : c.a)}"/>`).join('');
  const line = (d, extra) => d ? `<path fill="none" stroke-linecap="round" stroke-linejoin="round" d="${path(d)}" ${extra}/>` : '';
  const fill = (d, extra) => d ? `<path d="${path(d)}" ${extra}/>` : '';
  const [f, r] = c.w;
  return { c, g, html: id => `<ellipse cx="${(f + r) / 2}" cy="${g - 1}" rx="${c.len * .5}" ry="9" fill="url(#${id}ground)"/>${c.w.map(x => `<ellipse cx="${x}" cy="${g - 1}" rx="${c.r * 1.3}" ry="5" fill="url(#${id}ground)"/>`).join('')}${fill(c.base, `fill="url(#${id}trim)"`)}<path fill="url(#${id}trim)" d="M${f} ${c.cy - 10}H${r}V${c.s}H${f}Z"/>
<path d="${body}" class="paint"/><path d="${body}" fill="url(#${id}paint)"/><path d="${body}" fill="url(#${id}panels)"/>${fill(c.front, 'fill="#fff" fill-opacity=".18"')}${fill(c.top, 'fill="#fff" fill-opacity=".38"')}${fill(c.low, 'fill="#000" fill-opacity=".26"')}
${c.steel ? '' : `<path fill="url(#${id}roof)" d="${roof(c)}"/>${highlights(c, id)}`}
${line(c.seam, 'stroke="#000" stroke-opacity=".38" stroke-width="1.200"')}${line(c.seam, 'stroke="#fff" stroke-opacity=".16" stroke-width="1" transform="translate(1.200 0)"')}
${fill(c.glass, `fill="#080d13" stroke="url(#${id}lip)" stroke-opacity="${c.silver ? 1 : .55}" stroke-width="${c.silver ? 1.6 : .85}"`)}${c.win.map((w, i) => fill(w, `fill="url(#${id}window)"`) + fill(w, `fill="url(#${id}${i ? 'privacy' : 'reflection'})"`)).join('')}
${line(c.bar, 'stroke="#dbeafb" stroke-opacity=".42" stroke-width="1.5" transform="translate(0 1.7)"')}${line(c.bar, 'stroke="#15181b" stroke-width="2.600"')}${line(c.line, 'stroke="#000" stroke-opacity=".4" stroke-width="2.600"')}${fill(c.cam, 'fill="#15181b"')}
${c.dark.map(d => fill(d, 'fill="#10151d" stroke="#405065" stroke-width=".6"')).join('')}${fill(c.lamp, `fill="url(#${id}lamp)" stroke="#20262c" stroke-width="1.600" stroke-linejoin="round"`)}${fill(c.tail, `fill="url(#${id}tail)" stroke="#2a1215" stroke-width="1.600" stroke-linejoin="round"`)}
${line(c.lip, 'stroke="#000" stroke-opacity=".3" stroke-width="1.300"')}${fill(c.spoil, 'fill="#1b1f23"')}
${arches(id)}${wheel(f, c.cy, c.r, c, id)}${wheel(r, c.cy, c.r, c, id)}<path d="${path(c.mirror)}" ${c.mirrorDark ? 'fill="#2b2f33"' : 'class="paint"'} stroke="#000" stroke-opacity=".35" stroke-width="1"/>${c.mirrorDark ? '' : fill(c.mirror, `fill="url(#${id}mirror)"`)}` };
}
// All cars stand on the same ground and have the same scale, so their sizes can be compared.
export function carPicture(m, colour, cls = 'auto') {
  const { c, g, html } = drawn.get(m) ?? drawn.set(m, shape(m)).get(m), id = 'car' + ++count, left = 270 - c.len * c.k / 2;
  return `<svg class="${cls}" viewBox="0 0 540 190" aria-hidden="true">${defs(id, c)}<g style="--paint:${colour}" transform="translate(${n(left - (c.x ?? 0) * c.k)} ${n(182 - g * c.k)}) scale(${c.k})">${html(id)}</g></svg>`;
}

// The car chosen in the settings; until then, the one the source describes.
let saved = null, found = null;
export const look = () => saved ?? found ?? { model: 'y', colour: PAINTS.pearl };
export const chosenLook = () => saved;
export function setLook(own, car) { saved = own; if (car !== undefined) found = car ? carFrom(car) : null; }

// For the Cockpit: the car facing right, 148 x 52 with the wheels on the line y = 51, and the car from above.
export const carSide = () => { const l = look(); return `<g transform="matrix(-1 0 0 1 148 1)">${carPicture(l.model, l.colour, 'side').replace('<svg', '<svg width="148" height="52"')}</g>`; };
// The solid side view hides the sill behind the tyres. In the outline, follow the wheel
// arches instead, so no line cuts across a transparent wheel. The truck has its own arches.
function outlineBody(c) {
  if (c.steel) return path(c.body);
  const edges = c.body.split('|'), [f, r] = c.w, a = c.a - 1;
  const arch = x => `L${x + a} ${c.cy}A${a} ${a} 0 0 0 ${x - a} ${c.cy}`;
  // The four ends of the wheel openings precede the front bumper.
  const [rear, , , front, bumper] = edges.splice(-5);
  const lip = (x, end) => `${x},${Math.max(c.cy, +end.split(',')[1])}`;
  return path([...edges, lip(r + a, rear)].join('|')) + arch(r) + `V${c.s}H${f + a}` + arch(f) + 'L' + path(lip(f - a, front) + '|' + bumper).slice(1);
}

function outlineWheel(x, c) {
  const ring = (r, width, opacity) => `<circle cx="${x}" cy="${c.cy}" r="${n(r * c.r)}" stroke-width="${width}" stroke-opacity="${opacity}"/>`;
  const spokes = Array.from({ length: 5 }, (_, i) => {
    const a = i * 2 * Math.PI / 5 - Math.PI / 2;
    const at = (r, t) => `${n(x + Math.cos(a + t) * c.r * r)} ${n(c.cy + Math.sin(a + t) * c.r * r)}`;
    return `M${at(.7, -.16)}L${at(.16, 0)}L${at(.7, .16)}`;
  }).join('');
  return ring(1, 2, .82) + ring(.7, 1.4, .58) + ring(.16, 1.6, .75) + `<path d="${spokes}" stroke-width="1.25" stroke-opacity=".5"/>`;
}

// Web mirrors the same unfilled lines as the native assets. The battery and port are in
// the right-facing coordinate system of the charging scene, 540 × 190.
export function glassCar(m = look().model) {
  const c = CARS[m], k = c.k, [f, r] = c.w, room = Math.max(c.a, c.r + 8), left = 270 - c.len * k / 2 - (c.x ?? 0) * k, top = 182 - (c.g ?? c.cy + c.r) * k, high = 40;
  const at = (x, y) => [n(540 - left - x * k), n(top + y * k)], [x, y] = at(r - room - 5, c.s - 5 - high);
  const line = (d, opacity, width = 1) => d ? `<path d="${path(d)}" stroke-opacity="${opacity}" stroke-width="${width}"/>` : '';
  const outline = `<g transform="translate(${n(left)} ${n(top)}) scale(${k})" fill="none" stroke="#d2eaff" stroke-linecap="round" stroke-linejoin="round">
    <path d="${outlineBody(c)}" stroke-width="2.1" stroke-opacity=".92"/>
    ${line(c.glass, .62, 1.5)}${c.win.map(w => line(w, .34)).join('')}${line(c.seam, .3)}${line(c.mirror, .68, 1.4)}
    ${line(c.lamp, .95, 1.8)}${line(c.tail, .85, 1.8)}${c.w.map(v => outlineWheel(v, c)).join('')}</g>`;
  return { pack: { x, y, w: n((r - f - 2 * room - 10) * k), h: n(high * k) }, port: at(r + c.r * .8, c.cy - room - 14),
    outline, html: `<g transform="translate(540 0) scale(-1 1)">${outline}</g>` };
}

// From above. Lengthwise everything uses the measures of the side view, so both pictures fit together.
// w: width in relation to the length; p: half the width along the car (part of the length : part of the half width);
// f: windscreen at the centre line, its lower corner at the side, its upper edge; r: glass roof; b: rear window; d: seams before the front door, between the doors, behind the rear door.
const FULL = '0:.5 .012:.74 .045:.9 .13:.985 .2:1 .36:.97 .6:.975 .78:1 .91:.965 .97:.87 .992:.72 1:.55', SLIM = '0:.46 .015:.68 .05:.85 .13:.965 .2:1 .36:.955 .6:.96 .78:1 .9:.95 .96:.84 .99:.68 1:.5';
const TOPS = {
  y: { w: .401, p: FULL, f: [120, 139, 222], r: [[227, 392]], b: [398, 454], d: [133, 257, 366], bar: 1 },
  y0: { w: .404, p: FULL, f: [118, 137, 222], r: [[227, 392]], b: [398, 452], d: [131, 257, 370] },
  m3: { w: .392, p: SLIM, f: [118, 138, 222], r: [[227, 272], [278, 426]], d: [136, 256, 367], deck: 432 },
  m30: { w: .394, p: SLIM.replace('0:.46 .015:.68', '0:.52 .015:.73'), f: [162, 180, 262], r: [[267, 312], [318, 437]], d: [170, 280, 384], deck: 443 },
  s: { w: .396, p: '0:.42 .015:.64 .05:.83 .13:.95 .2:.985 .36:.94 .56:.945 .76:1 .87:.985 .95:.88 .987:.72 1:.5', f: [130, 163, 238], r: [[243, 372]], b: [380, 458], d: [156, 273, 385], deck: 474 },
  s0: { w: .395, p: '0:.3 .012:.52 .05:.79 .13:.94 .2:.98 .36:.94 .56:.945 .76:1 .87:.98 .95:.86 .987:.7 1:.5', f: [132, 172, 240], r: [[245, 300], [306, 362]], b: [372, 450], d: [159, 269, 374], deck: 465, chrome: 1 },
  x: { w: .395, p: FULL, f: [158, 168, 290], wings: [310, 398], b: [410, 462], d: [180, 296, 418], deck: 474 },
  x0: { w: .397, p: FULL.replace('0:.5 .012:.74', '0:.4 .012:.66'), f: [120, 146, 262], wings: [281, 374], b: [388, 446], d: [150, 270, 400], deck: 470, chrome: 1 },
  c: { w: .357, p: '0:.0|0:.0 .028:.86|.028:.86 .1:1|.1:1 .88:1|.88:1 1:.94|1:.94 1:0', f: [58, 72, 226], r: [[238, 352]], d: [150, 261, 361], bar: 1, bed: [366, 560] },
};
// The centre of each panel keeps the selected paint. Narrow bands of reflected sky
// wrap around the shoulders, with a different roll-off for the flat steel panels.
function topDefs(id, t) {
  const { linear, lamps } = gradients(id);
  return '<defs>' + lamps(!t.bar, !t.bed) +
    linear('flanks', t.bed
      ? [[0,'030817',.68],[.045,'263246',.5],[.05,'f5fbff',.62],[.16,'cad8eb',.15],[.5,'1c2837',.18],[.84,'eff6ff',.23],[.95,'ffffff',.46],[.96,'112033',.46],[1,'020913',.8]]
      : [[0,'030817',.86],[.028,'0a1626',.4],[.056,'b5d7ff',.24],[.078,'f6fcff',.6],[.103,'bddfff',.25],[.16,'15294c',.19],[.24,'06172b',.09],[.43,'e4f2ff',.08],[.65,'2c5070',.03],[.82,'071327',.24],[.884,'bbd9ff',.07],[.919,'f5fbff',.42],[.951,'6e90ba',.16],[1,'020816',.88]],1,0) +
    linear('coat', [[0,'061120',.64],[.018,'eff8ff',.68],[.039,'b1d6ff',.29],[.1,'9ec8ff',.03],[.214,'052043',.04],[.29,'000716',.5],[.33,'a5d0ff',.15],[.53,'010915',.2],[.76,'cee7ff',.23],[.83,'131b2b',.14],[.908,'020715',.43],[.954,'f3faff',.38],[.974,'85b4e9',.08],[1,'030813',.82]]) +
    linear('screen', [[0,'7892ac'],[.12,'465f7c'],[.48,'1e3249'],[.9,'0a141f'],[1,'060d16']]) +
    linear('canopy', [[0,'223040'],[.22,'111e30'],[.64,'070e19'],[.95,'26394e'],[1,'101b2c']]) +
    linear('sky', [[0,'020814',.52],[.055,'98c4eb',.25],[.17,'d6ebff',.16],[.35,'bbdcff',.04],[.76,'02142c',.12],[.91,'a3c6ec',.17],[1,'010716',.6]],1,0) +
    linear('gleam', [[0,'ffffff',.56],[.46,'c3e3ff',.13],[1,'aecdf1',0]]) +
    (t.chrome ? linear('lip', [[0,'617387'],[.13,'d1e4f9'],[.48,'64748a'],[.75,'9aafc9'],[1,'405165']]) : '') + '</defs>';
}

export function topPicture(m, colour) {
  const c = CARS[m], t = TOPS[m], half = t.w * 47, id = 'top' + ++count;
  const y = v => n(4 + (v - (c.x ?? 0)) / c.len * 94), x = (part, side) => n(30 + side * part * half);
  const edges = t.p.split('|').map(e => e.split(' ').map(q => q.split(':').map(Number)));
  const right = edges.map(e => e.map(([a, w]) => `${x(w, 1)},${n(4 + a * 94)}`).join(' ')), left = edges.map(e => e.map(([a, w]) => `${x(w, -1)},${n(4 + a * 94)}`).reverse().join(' ')).reverse();
  const outline = path([...right, ...left].join('|'));
  const body = t.bed ? outline + 'Z' : outline.replace('L', 'Q30 99.3 ') + `Q30 2.4 ${x(edges[0][0][1],1)} 4Z`;
  const sidesOf = f => [-1, 1].map(s => f((a, b) => `${x(a, s)} ${n(b)}`));
  const both = f => sidesOf(f).join('');
  const ink = k => k.startsWith('#') ? k : `url(#${id}${k})`;
  const fill = (d, k) => `<path fill="${ink(k)}" d="${d}"/>`;
  const line = (d, k = '#030c19', w = .45, a = .66) => `<path fill="none" stroke="${ink(k)}" stroke-width="${w}" stroke-opacity="${a}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
  const [hood, a, b] = t.f.map(y), [da, db, dc] = t.d.map(y), end = y(dcEnd(c));
  const mirror = y(c.mirror.split(/[| ]/).reduce((a, v, i, l) => a + parseFloat(v) / l.length, 0));
  const mirrors = sidesOf(p => t.bed
    ? `M${p(.93,mirror-1)}L${p(1.17,mirror-1.6)}L${p(1.2,mirror+1.6)}L${p(.93,mirror+2)}Z`
    : `M${p(.94,mirror-1.7)}Q${p(1.2,mirror-1.4)} ${p(1.18,mirror+1.5)}Q${p(1.18,mirror+2.6)} ${p(.94,mirror+1.8)}Z`);
  const paint = d => `<path class="car" d="${d}"/>`;
  const wheels = c.w.map(v => both(p => `<path class="wheel" d="M${p(.966,y(v)-4.5)}v9"/>`)).join('');
  const shell = wheels + mirrors.map(paint).join('') + paint(body) +
    fill(mirrors.join(''), 'mirror') + fill(body, 'flanks') + fill(body, 'coat');

  // A pair of creases runs from the light housings to the base of the windscreen.
  const strip = (at, width, sag) => `M${x(width,-1)} ${at}Q30 ${n(at - 2*sag)} ${x(width,1)} ${at}`;
  const bonnet = t.bed ? line(`M${x(.92,-1)} ${y(40)}L30 ${y(34)}L${x(.92,1)} ${y(40)}`) : both(p =>
    line(`M${p(.51,7.3)}Q${p(.75,13)} ${p(.79,a)}`) +
    fill(`M${p(.5,7.7)}Q${p(.73,14)} ${p(.77,a)}L${p(.54,hood)}Q${p(.65,20)} ${p(.5,7.7)}Z`, 'gleam')) + line(strip(7.4,.48,1.2),'#041326',.32,.52);
  const lights = both(p => {
    const front = `M${p(.49,6.6)}Q${p(.72,7.3)} ${p(.84,13.7)}Q${p(.64,11.4)} ${p(.49,6.6)}Z`;
    const tail = `M${p(.47,96.4)}Q${p(.78,96.6)} ${p(.89,90.8)}Q${p(.78,93.6)} ${p(.47,94.6)}Z`;
    return (t.bar ? '' : fill(front, 'lamp') + line(front,'#071728',.42) + line(`M${p(.56,7.3)}Q${p(.74,8.5)} ${p(.8,12.5)}`,'#f3fcff',.7,1)) +
      (t.bed ? '' : fill(tail,'tail') + line(tail,'#410717',.35) + line(`M${p(.51,95.3)}Q${p(.74,94.3)} ${p(.84,92.1)}`,'#ff746d',.54,1));
  }) + (t.bar ? line(strip(t.bed ? 7.6 : 8.3, .81, 2.4),'#172336',2,1) + line(strip(t.bed ? 7.6 : 8.3, .81, 2.4),'#e7f7ff',1,1) +
    line(strip(96,t.bed ? .9 : .57,-.2),'#530718',1.8,1) + line(strip(96,t.bed ? .9 : .57,-.2),'#ff3a40',.82,1) : '');

  // Give the windscreen, roof and rear glass a common sky, with a separate
  // reflection at each change of angle. Keep the centre of the canopy dark.
  const glass = (d, k = 'canopy') => fill(d, k) + fill(d, 'sky') + line(d,'#060c14',.68,1);
  const panel = (u, v, w0, w1, rise, fall) => strip(u,w0,rise) +
    `L${x(w1,1)} ${v}Q30 ${n(v+2*fall)} ${x(w1,-1)} ${v}Z`;
  const windshield = glass(panel(a,b,.8,.62,t.bed ? 0 : a-hood,t.bed ? 0 : -1),'screen') +
    fill(`M${x(.76,-1)} ${a}Q30 ${n(t.bed ? a : 2*hood-a+1)} ${x(.56,1)} ${n(t.bed ? a : a-1)}L${x(.44,-1)} ${n(b-1.6)}Z`,'gleam');
  const sides = both(p => {
    const d = `M${p(.85,a+1)}L${p(.69,b)}L${p(.68,end-8)}L${p(.8,end)}Q${p(.94,end-16)} ${p(.85,a+1)}Z`;
    return glass(d,'screen') + line(`M${p(.68,db)}L${p(.88,db)}`, '#050a12',1.45,1) +
      line(`M${p(.83,a+1)}L${p(.66,b)}L${p(.65,end-8)}L${p(.78,end)}`,t.chrome ? 'lip' : '#f1f8ff',.55,t.chrome ? 1 : .55) +
      line([da,db,dc].map(v => `M${p(.95,v)}L${p(.87,v)}`).join('')) +
      line([db,dc].map(v => `M${p(.92,v-2)}L${p(.92,v-5)}`).join(''),'#0d1621',.64,.86);
  });
  const skylight = ([u,v], i) => {
    const start = y(u), bottom = y(v), rise = t.bed ? 0 : i ? .2 : .9;
    const d = panel(start,bottom,.62,i || t.r.length === 1 ? .6 : .62,rise,t.bed ? 0 : .32);
    const shine = `M${x(.58,-1)} ${n(start+.4)}Q30 ${n(start+.4-2*rise)} ${x(.36,1)} ${n(start+.4)}L${x(.57,-1)} ${n(start+(bottom-start)*.68)}Z`;
    return glass(d) + `<path fill="${ink('gleam')}" fill-opacity=".42" d="${shine}"/>`;
  };
  const roof = t.wings ? both(p => {
    const [u,v] = t.wings.map(y);
    return glass(`M${p(.09,u)}L${p(.6,u)}L${p(.57,v)}L${p(.09,v)}Z`) +
      line(`M${p(.045,u-1.2)}L${p(.045,v+1.2)}`);
  }) : t.r.map(skylight).join('');
  const rear = t.b ? glass(panel(y(t.b[0]),y(t.b[1])-.7,.6,.645,-.36,.75)) : '';
  const deck = t.bed ? fill(panel(y(t.bed[0]),y(t.bed[1]),.78,.84,0,0),'canopy') +
    line(Array.from({ length: 10 }, (_, i) => strip(n(y(t.bed[0])+2+i*3),.77+i*.006,0)).join(''),'#a3b2c8',.8,.46)
    : t.deck ? line(strip(y(t.deck),.74,-.9)) : '';
  return `<g stroke="none" style="--paint:${colour}">${topDefs(id,t)}${shell}${bonnet}${sides}${windshield}${roof}${rear}${deck}${lights}</g>`;
}
const dcEnd = c => Math.max(...c.glass.split(/[| ]/).map(parseFloat));
export const carTop = () => { const l = look(); return topPicture(l.model, l.colour); };
// Where the doors, windows, lids and the charge port of the chosen car are, for the marks of the Cockpit.
export function topMarks(m = look().model) {
  const c = CARS[m], t = TOPS[m], half = t.w * 47, y = v => n(4 + (v - (c.x ?? 0)) / c.len * 94), [a, b, e] = t.d.map(y);
  return { half, front: [a, b], rear: [b, e], wings: !!t.wings, frunk: t.bed ? 7 : 9, trunk: t.bed ? 94.5 : 94, port: y(c.w[1]) + (t.bed ? 0 : 9) };
}

// What the source knows about the car, as the picture to start with.
const CODES = [['cherry', 'cherry'], ['ultra', 'ultra'], ['red', 'red'], ['glacier', 'glacier'], ['quick', 'quick'], ['stealth', 'stealth'], ['midnight|steelgr', 'midnight'], ['silver', 'silver'], ['black', 'black'], ['blue', 'blue'], ['white|pearl', 'pearl'], ['stainless', 'steel']];
export function carFrom(car) {
  const wheels = car?.wheel_type ?? '', kind = String(car?.model ?? '').toUpperCase(), colour = String(car?.exterior_color ?? '').toLowerCase();
  const m = kind === '3' ? /photon|nova|warp/i.test(wheels) ? 'm3' : 'm30' : kind === 'S' ? /tempest|arachnid|magnetite/i.test(wheels) ? 's' : 's0' : kind === 'X' ? /cyberstream|turbine22dark|perihelix/i.test(wheels) ? 'x' : 'x0' : kind.startsWith('C') ? 'c' : /crossflow|helix|arachnid/i.test(wheels) ? 'y' : 'y0';
  return { model: m, colour: PAINTS[CODES.find(([k]) => new RegExp(k).test(colour))?.[1] ?? (m === 'c' ? 'steel' : 'pearl')] };
}
