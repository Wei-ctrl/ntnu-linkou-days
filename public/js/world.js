/* 回憶僑大 NTNU Linkou Days - shared world data.
   Loaded by the browser (window.WORLD) and by the Node server (require). */
(function (root) {
  'use strict';

  // ---------- ground tile types ----------
  const T = {
    GRASS: 0, PATH: 1, PLAZA: 2, ROAD: 3, ROADC: 4, CROSS: 5, SIDEWALK: 6, WATER: 7, SAND: 8,
    FIELD: 9, TRACK: 10, COURT: 11, PARKING: 12, FLOWERS: 13, SOIL: 14,
    FOREST: 15, ROADV: 16, GCOURT: 17, POOL: 18,
    WOOD: 20, TILE: 21, CHECK: 22, CARPET: 23, GYM: 24, LAB: 25,
    WALLFACE: 30, WALLTOP: 31, VOID: 32, MAT: 33, STAIRUP: 34, STAIRDN: 35
  };
  const SOLID_T = {};
  [T.WATER, T.POOL, T.FOREST, T.WALLFACE, T.WALLTOP, T.VOID].forEach(t => { SOLID_T[t] = true; });

  // Bumped whenever the campus layout changes, so saved positions from an old map are not reused.
  const VERSION = 2;

  // ---------- object definitions ----------
  // w,h = footprint in tiles (default 1x1). ext = rows the sprite rises above its footprint
  // (drawn over players walking behind it). decal = no collision. doors = walkable footprint cells.
  const OBJ = {
    tree: { w: 2, h: 2, ext: 1 }, bush: {}, hedge: {}, flowerbed: { w: 2 }, rock: {},
    // campus buildings: size, roof, facade and doors are set per building (see buildCampus)
    bldg: { ext: 1 }, clocktower: { w: 2, h: 2, ext: 4 }, shed: { h: 2 }, gatestone: { w: 5, ext: 1 },
    track: { decal: true }, lines: { decal: true }, net: {}, postbox: {}, servemat: { decal: true },
    fountain: { w: 4, h: 4 }, flagpole: { ext: 3 }, lamppost: { ext: 1 },
    bench: { w: 2 }, statue: { w: 2, h: 2, ext: 1 }, trashcan: {}, vending: { ext: 1 },
    bikerack: { w: 3 }, bus: { w: 7, h: 3 }, car: { w: 2, h: 3 }, busstop: { w: 3, ext: 1 },
    goal: { h: 3 }, bleachers: { w: 6, h: 2 }, hoop: { ext: 1 }, slide: { w: 2, h: 3 },
    swings: { w: 4, h: 2 }, seesaw: { w: 3 }, sandcastle: {}, picnic: { w: 3, h: 2 },
    fence: {}, pillar: { ext: 2 }, signpost: {}, stairsplit: { h: 2 },
    noticeboard: { w: 2, ext: 1 }, mailbox: {}, hydrant: {}, scarecrow: { ext: 1 },
    lily: { decal: true }, duck: { decal: true }, fieldlines: { decal: true },
    courtlines: { decal: true }, stalls: { decal: true },
    // interior wall decorations (walls are already solid)
    window: { w: 2, h: 2, decal: true }, chalkboard: { w: 6, h: 2, decal: true },
    whiteboard: { w: 5, h: 2, decal: true }, clock: { decal: true }, poster: { decal: true },
    lockers: { h: 2, decal: true }, trophycase: { w: 4, h: 2, decal: true },
    menuboard: { w: 5, h: 2, decal: true }, scoreboard: { w: 4, h: 2, decal: true },
    wallsign: { decal: true }, bulletin: { w: 2, h: 2, decal: true }, notices: { w: 4, h: 2, decal: true }, waterfountain: { h: 2, decal: true },
    // interior furniture
    desk: {}, tdesk: { w: 2 }, shelf: { ext: 1 }, globe: {}, plant: {}, labtable: { w: 2 },
    skeleton: { ext: 1 }, aquarium: { w: 2 }, rtable: { w: 3, h: 2 }, computers: {},
    counter: {}, servecounter: {}, stove: { w: 2 }, fridge: { ext: 1 },
    lunchtable: { w: 6, h: 3 }, bins: { w: 2 }, gbleachers: { h: 2 }, ballrack: { w: 2 },
    mats: { w: 2 }, gymlines: { decal: true },
    bed: { h: 2 }, wardrobe: { ext: 1 }, washer: {}, sofa: { w: 3 }, tv: { w: 2, h: 2, decal: true },
    seats: {}, curtain: { h: 2, decal: true }, podium: {}, stagefront: { decal: true }
  };

  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  // top / hat / acc are clothes bought in the phone's NET app (0 = none); keep the counts in step with CLOTHES in art.js
  const LOOK_OPTS = { skin: 4, hair: 8, hs: 3, shirt: 8, bag: 6, top: 13, hat: 8, acc: 7 };

  // Food and drink. Vending machines sell drinks; the Fulishe mini mart sells snacks (and drinks from its fridges).
  // What you buy goes into your backpack; eating or drinking it shows its picture over your head for everyone
  // (the server only passes on ids from this list). Luosifen is smelly: a green cloud follows you for a while.
  const FOODS = [
    { id: 'water', name: 'Mineral Water', kind: 'drink', price: 10 },
    { id: 'greentea', name: 'Green Tea', kind: 'drink', price: 15 },
    { id: 'soymilk', name: 'Soy Milk', kind: 'drink', price: 15 },
    { id: 'milktea', name: 'Milk Tea', kind: 'drink', price: 20 },
    { id: 'cola', name: 'Cola', kind: 'drink', price: 20 },
    { id: 'sports', name: 'Sports Drink', kind: 'drink', price: 20 },
    { id: 'coffee', name: 'Canned Coffee', kind: 'drink', price: 25 },
    { id: 'teaegg', name: 'Tea Egg', kind: 'snack', price: 15 },
    { id: 'chocolate', name: 'Chocolate Bar', kind: 'snack', price: 20 },
    { id: 'chips', name: 'Potato Chips', kind: 'snack', price: 25 },
    { id: 'riceball', name: 'Rice Ball', kind: 'snack', price: 30 },
    { id: 'noodles', name: 'Instant Noodles', kind: 'snack', price: 30 },
    { id: 'pineapple', name: 'Pineapple Cake', kind: 'snack', price: 35 },
    { id: 'luosifen', name: 'Luosifen', kind: 'snack', price: 60, smelly: true }
  ];
  // which shop sells what: walk into a vending machine, or the counter, shelves or fridges in Fulishe
  const SHOPS = {
    vending: { title: 'VENDING MACHINE', kinds: ['drink'] },
    mart: { title: 'FULISHE MINI MART', kinds: ['snack', 'drink'] }
  };

  function def(o) { return OBJ[o.type] || {}; }
  function dims(o) {
    const d = def(o);
    return { w: o.w || d.w || 1, h: o.h || d.h || 1, ext: (o.ext != null ? o.ext : d.ext) || 0 };
  }

  // ---------- map building helpers ----------
  function makeMap(id, name, w, h, fillT) {
    return {
      id, name, w, h, ground: new Array(w * h).fill(fillT), objects: [], warps: [], games: [], mats: [],
      regions: [], spawn: { x: 1, y: 1, dir: 'down' }, theme: null, indoor: false
    };
  }
  function fill(m, x, y, w, h, t) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (i >= 0 && j >= 0 && i < m.w && j < m.h) m.ground[j * m.w + i] = t;
    }
  }
  function put(m, type, x, y, props) {
    const o = Object.assign({ type, x, y }, props || {});
    m.objects.push(o);
    return o;
  }
  function warp(m, x, y, to, tx, ty, dir) { m.warps.push({ x, y, to, tx, ty, dir }); }
  function gameSpot(m, x, y, game) { m.games.push({ x, y, game }); }
  function region(m, x, y, w, h, name) { m.regions.push({ x, y, w, h, name }); }

  function finalize(m) {
    m.solid = new Uint8Array(m.w * m.h);
    for (let i = 0; i < m.ground.length; i++) if (SOLID_T[m.ground[i]]) m.solid[i] = 1;
    for (const o of m.objects) {
      const d = def(o);
      if (d.decal) continue;
      const { w, h } = dims(o);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = o.x + i, y = o.y + j;
        if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.solid[y * m.w + x] = 1;
      }
      const doors = o.doors || d.doors;
      if (doors) for (const [dx, dy] of doors) m.solid[(o.y + dy) * m.w + (o.x + dx)] = 0;
    }
    m.warpAt = {};
    for (const w of m.warps) m.warpAt[w.x + ',' + w.y] = w;
    m.gameAt = {};
    for (const g of m.games) m.gameAt[g.x + ',' + g.y] = g.game;
    // things you can use by walking into them (the notice board, benches, YouBike racks)
    m.useAt = {};
    for (const o of m.objects) {
      // walk into a bench to sit down, into a YouBike rack to take (or return) a bike, into a vending machine to buy a drink
      const use = o.use || (o.type === 'bench' ? 'bench' : o.type === 'bikerack' && o.v === 'youbike' ? 'youbike' : o.type === 'vending' ? 'vending' : null);
      if (!use) continue;
      const { w, h } = dims(o);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) m.useAt[(o.x + i) + ',' + (o.y + j)] = use;
    }
    // buildings that are locked: bumping into them says the door is closed
    m.closed = {};
    for (const o of m.objects) {
      if (!o.closed) continue;
      const { w, h } = dims(o);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) m.closed[(o.x + i) + ',' + (o.y + j)] = o.closed;
    }
    return m;
  }

  function inBounds(m, x, y) { return x >= 0 && y >= 0 && x < m.w && y < m.h; }
  function isSolid(m, x, y) { return !inBounds(m, x, y) || m.solid[y * m.w + x] === 1; }
  function gameAt(m, x, y) { return m.gameAt[x + ',' + y] || null; }
  function useAt(m, x, y) { return (m.useAt && m.useAt[x + ',' + y]) || null; }
  function closedAt(m, x, y) { return (m.closed && m.closed[x + ',' + y]) || null; }
  function warpAt(m, x, y) { return m.warpAt[x + ',' + y] || null; }
  function regionAt(m, x, y) {
    for (const r of m.regions) if (x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) return r.name;
    return m.name;
  }

  // ---------- the campus (overworld) ----------
  // Laid out from the map of NTNU's Linkou Campus: 1 tile is roughly 7 m, north is up.
  // The main gate is in the west on Ren'ai Rd; the forested hillside wraps around everything.
  function buildCampus() {
    const m = makeMap('campus', 'NTNU Linkou Campus', 128, 74, T.FOREST);
    m.spawn = { x: 13, y: 41, dir: 'right' };
    const G = (x, y, w, h) => fill(m, x, y, w, h, T.GRASS);
    const RD = (x, y, w, h) => fill(m, x, y, w, h, T.ROAD);
    const tree = (x, y, v) => put(m, 'tree', x, y, { v: v || 'oak' });
    const B = (x, y, w, h, props) => put(m, 'bldg', x, y, Object.assign({ w, h }, props));

    // ---- open ground (everything else is wooded hillside)
    for (let x = 9; x <= 40; x++) {                 // south-west lawns, edged by the hill on a diagonal
      const top = Math.max(31, Math.min(45, 46 - Math.floor((x - 14) * 0.55)));
      G(x, top, 1, 63 - top);
    }
    G(9, 36, 12, 10);      // main gate
    G(40, 30, 37, 33);     // central campus
    G(49, 11, 28, 20);     // dormitories and wellness center
    G(16, 65, 61, 7);      // south of South Road
    G(44, 0, 10, 12);      // north bus stop
    G(61, 0, 14, 12);      // tennis courts
    G(76, 4, 12, 8);       // guest house
    G(77, 11, 47, 40);     // lake, courts, pool and athletic field

    // ---- public roads outside the gate
    fill(m, 0, 39, 12, 1, T.SIDEWALK); fill(m, 0, 44, 4, 1, T.SIDEWALK); fill(m, 8, 44, 4, 1, T.SIDEWALK);
    RD(0, 40, 12, 4); fill(m, 0, 41, 4, 1, T.ROADC); fill(m, 8, 41, 4, 1, T.ROADC);   // Ren'ai Rd
    RD(4, 44, 4, 30); fill(m, 5, 44, 1, 30, T.ROADV);                                  // Xinliao Rd
    fill(m, 3, 45, 1, 29, T.SIDEWALK); fill(m, 8, 45, 1, 29, T.SIDEWALK);

    // ---- campus roads
    RD(12, 41, 4, 2);      // through the gate
    RD(14, 41, 2, 24);     // West Road
    RD(14, 63, 63, 2);     // South Road
    RD(41, 42, 2, 21);     // past Lequn Hall
    RD(41, 42, 36, 2);     // Central Road
    RD(66, 44, 2, 19);     // between Jingye Hall and the Gym
    RD(75, 12, 2, 53);     // East Road
    RD(51, 12, 2, 31);     // Dorm Road
    RD(51, 21, 26, 2);     // Dorm North Road
    RD(70, 14, 2, 7);
    RD(49, 12, 77, 2);     // North Road
    RD(49, 0, 2, 12);      // up to the county road and bus stop
    RD(86, 0, 2, 12);      // Lane 745
    RD(77, 29, 26, 2);     // Sports Road
    RD(103, 12, 2, 38);    // Track Road
    RD(124, 12, 2, 62);    // Lane 745 down the east side

    // ---- paved areas, gardens and water
    fill(m, 17, 46, 8, 5, T.PARKING); fill(m, 16, 47, 1, 2, T.PARKING);   // gate car park
    fill(m, 25, 48, 8, 2, T.PATH); fill(m, 30, 50, 2, 13, T.PATH);
    fill(m, 33, 46, 8, 5, T.PLAZA);                                        // clock tower plaza
    fill(m, 24, 52, 6, 5, T.WATER);                                        // lotus pond
    fill(m, 20, 57, 4, 2, T.FLOWERS);
    fill(m, 45, 40, 3, 2, T.PATH);                                         // Science Hall steps
    fill(m, 55, 41, 2, 1, T.PATH);
    fill(m, 55, 19, 1, 2, T.PATH);                                         // Health Center
    fill(m, 53, 29, 7, 1, T.PATH); fill(m, 59, 23, 1, 11, T.PATH); fill(m, 53, 34, 6, 1, T.PATH);
    fill(m, 62, 32, 3, 2, T.PLAZA);                                        // cafeteria front
    fill(m, 59, 34, 8, 8, T.PLAZA);                                        // courtyard garden
    fill(m, 60, 35, 6, 6, T.FLOWERS);
    fill(m, 61, 36, 4, 4, T.WATER);
    fill(m, 69, 41, 4, 1, T.PLAZA);                                        // library steps
    fill(m, 51, 44, 7, 16, T.PLAZA);                                       // pedestrian plaza, with a walkway past the Admin Building
    fill(m, 46, 48, 5, 1, T.FLOWERS); fill(m, 46, 53, 5, 1, T.FLOWERS);   // courtyards between the wings
    fill(m, 58, 48, 5, 1, T.FLOWERS); fill(m, 58, 53, 5, 1, T.FLOWERS);
    fill(m, 46, 58, 2, 5, T.PATH);                                         // Lequn Hall entrance
    fill(m, 70, 60, 3, 3, T.PLAZA);                                        // gym entrance
    fill(m, 33, 65, 2, 3, T.PATH);
    fill(m, 63, 2, 9, 4, T.GCOURT); fill(m, 63, 7, 9, 4, T.GCOURT);       // tennis
    fill(m, 85, 16, 7, 5, T.GCOURT); fill(m, 85, 22, 7, 5, T.GCOURT);     // volleyball
    fill(m, 93, 15, 10, 12, T.COURT);                                      // three basketball courts
    fill(m, 95, 32, 8, 7, T.COURT);                                        // one more basketball court
    [[33, 88, 91], [34, 86, 92], [35, 85, 93], [36, 84, 93], [37, 84, 93], [38, 83, 93], [39, 83, 92],   // the lake
      [40, 83, 92], [41, 83, 91], [42, 83, 90], [43, 84, 89], [44, 84, 89], [45, 85, 88], [46, 86, 87]]
      .forEach(([y, x0, x1]) => fill(m, x0, y, x1 - x0 + 1, 1, T.WATER));
    fill(m, 94, 43, 9, 7, T.TILE); fill(m, 95, 44, 7, 5, T.POOL);         // swimming pool

    // ================================================================ buildings
    const DORM = { roof: 'flat', rc: '#7e8592', wc: '#efe9dc', floors: 4, fl: 11 };      // the dorms have 4 floors
    const HALL = { roof: 'flat', rc: '#727987', wc: '#ebe7df', floors: 3, fl: 12, win: 'band' };   // Lequn and Jingye have 3

    // west: gate, auditorium, clock tower
    B(16, 43, 2, 2, { roof: 'flat', rc: '#9aa2ac', floors: 1, wc: '#f2efe8', doorCols: [0], go: 'booth' });
    B(32, 52, 8, 8, { roof: 'hip', rc: '#b8503c', floors: 3, wc: '#f2e8d6', win: 'arch', label: 'AUDITORIUM', doorCols: [3, 4], go: 'auditorium' });
    put(m, 'clocktower', 36, 47);
    B(22, 68, 7, 4, { roof: 'hip', rc: '#6e8092', floors: 2, wc: '#f2eee4', label: "PARENTS' DORM", doorCols: [3], closed: 'The door is closed.' });

    // central: science hall, overseas education, the two teaching halls, admin, gym
    B(43, 36, 7, 4, { roof: 'hip', rc: '#c0503c', floors: 2, wc: '#f4ead8', label: 'SCIENCE HALL', doorCols: [3], go: 'science' });
    B(53, 36, 6, 5, Object.assign({}, DORM, { floors: 2, fl: 13, label: 'FULISHE', doorCols: [2, 3], go: 'fulishe' }));
    // three wings joined by a spine on the west side, like the satellite view
    B(43, 45, 8, 3, HALL);
    B(43, 48, 3, 2, Object.assign({}, HALL, { fh: 0 }));
    B(43, 50, 8, 3, HALL);
    B(43, 53, 3, 2, Object.assign({}, HALL, { fh: 0 }));
    B(43, 55, 8, 3, Object.assign({}, HALL, { label: 'LEQUN HALL', doors: [[3, 2], [4, 2]], go: 'mainhall' }));
    // the mirror image, with its spine on the east side
    B(58, 45, 8, 3, HALL);
    B(63, 48, 3, 2, Object.assign({}, HALL, { fh: 0 }));
    B(58, 50, 8, 3, HALL);
    B(63, 53, 3, 2, Object.assign({}, HALL, { fh: 0 }));
    B(58, 55, 8, 3, Object.assign({}, HALL, { label: 'JINGYE HALL', doorCols: [3, 4], go: 'jingye1' }));
    B(68, 45, 6, 4, Object.assign({}, HALL, { rc: '#868c98', win: 'grid', label: 'TEACHER CENTER', doorCols: [2, 3], closed: 'The door is closed.' }));
    B(68, 51, 7, 9, { roof: 'barrel', floors: 3, wc: '#e4e8ee', win: 'band', label: 'GYMNASIUM', doors: [[3, 8]], go: 'gym' });
    B(51, 60, 7, 3, { roof: 'flat', rc: '#a2a6ae', floors: 3, fl: 12, wc: '#f2ece0', label: 'ADMINISTRATION', doorCols: [3], go: 'admin1' });
    B(55, 66, 18, 6, { roof: 'flat', rc: '#565c68', floors: 3, wc: '#d6dbe2', win: 'band', label: 'SCTOP', doorCols: [8, 9], closed: 'The door is closed.' });

    // dormitories, cafeteria, library and health center
    B(53, 15, 5, 4, { roof: 'hip', rc: '#b85a40', floors: 2, wc: '#f6f0e4', label: 'HEALTH CENTER', doorCols: [2], go: 'health' });
    B(53, 24, 6, 5, Object.assign({}, DORM, { roof: 'solar', label: 'PU HALL', doorCols: [2, 3], go: 'pu_f1' }));
    B(53, 31, 6, 3, Object.assign({}, DORM, { label: "GIRLS' DORM 1", doorCols: [2], go: 'girls1_f1' }));
    B(60, 25, 7, 7, { roof: 'pyramid', rc: '#8c7a68', floors: 2, wc: '#f2e6d0', label: 'STUDENT CAFETERIA', doors: [[3, 6]], go: 'cafe' });
    B(68, 25, 6, 3, Object.assign({}, DORM, { roof: 'solar', label: 'CHENG HALL', doorCols: [2], go: 'cheng_f1' }));
    B(68, 30, 6, 3, Object.assign({}, DORM, { label: "BOYS' DORM 1", doorCols: [3], go: 'boys1_f1' }));
    B(68, 35, 6, 6, { roof: 'hip', rc: '#a85a48', floors: 3, wc: '#efe4cf', win: 'arch', label: 'LIBRARY', doors: [[2, 5], [3, 5]], go: 'library' });
    B(77, 20, 7, 3, Object.assign({}, DORM, { roof: 'solar', label: "BOYS' DORM 2", doorCols: [3], go: 'boys2_f1' }));
    B(77, 25, 6, 3, Object.assign({}, DORM, { label: 'ZHENG HALL', doorCols: [2], go: 'zheng_f1' }));
    B(77, 6, 6, 4, { roof: 'hip', rc: '#6a7c90', floors: 2, wc: '#f4f0e6', label: 'GUEST HOUSE', doorCols: [2, 3], go: 'guesthouse' });

    // east: lake pavilion, pool, reviewing stand
    B(79, 40, 3, 3, { roof: 'pyramid', rc: '#3c8a6a', fh: 16, style: 'open', pc: '#c8402e' });
    B(94, 40, 9, 3, { roof: 'flat', rc: '#c4c8d0', floors: 2, wc: '#f4f6f8', win: 'band', label: 'SWIMMING POOL', doorCols: [4], go: 'pool' });
    B(120, 28, 3, 4, { roof: 'hip', rc: '#b8503c', fh: 24, style: 'open', podium: true, pc: '#e8e2d4' });

    // ================================================================ details
    // main gate
    put(m, 'pillar', 12, 40); put(m, 'pillar', 12, 43);
    put(m, 'gatestone', 16, 39);
    put(m, 'busstop', 1, 39);
    put(m, 'signpost', 13, 44);
    [36, 37, 38, 39, 44, 45].forEach(y => put(m, 'bush', 12, y, { v: y & 1 ? 'berry' : undefined }));
    for (let y = 47; y <= 61; y += 2) put(m, 'bush', 9, y, { v: (y >> 1) & 1 ? 'berry' : undefined });
    tree(9, 36); tree(18, 36, 'pine'); tree(9, 45, 'blossom');
    put(m, 'stalls', 17, 46, { w: 8, h: 3 });
    put(m, 'car', 17, 46, { v: 2 }); put(m, 'car', 21, 46, { v: 1 }); put(m, 'car', 23, 46, { v: 4 });
    put(m, 'bikerack', 26, 50, { v: 'youbike' });

    // hillside edge and lotus pond
    [[18, 44], [21, 43, 'pine'], [24, 41], [27, 39, 'pine'], [30, 38], [33, 36], [36, 34, 'pine'], [39, 33],
      [29, 42, 'blossom'], [34, 41], [38, 39, 'pine'], [26, 45]].forEach(([x, y, v]) => tree(x, y, v));
    put(m, 'lily', 25, 53, { v: 'flower' }); put(m, 'lily', 27, 55, { v: 'flower' }); put(m, 'lily', 28, 53);
    put(m, 'lily', 24, 55); put(m, 'lily', 26, 52, { v: 'flower' }); put(m, 'duck', 28, 55);
    tree(21, 52, 'blossom'); tree(21, 55); put(m, 'bench', 24, 58); put(m, 'rock', 22, 59);
    put(m, 'lamppost', 33, 46); put(m, 'lamppost', 40, 46);
    put(m, 'bench', 33, 50); put(m, 'bench', 38, 50);

    // south of South Road
    put(m, 'shed', 18, 65, { w: 14 });
    tree(16, 67, 'pine'); tree(19, 69); tree(30, 68, 'blossom'); tree(35, 68); tree(38, 65, 'pine');
    tree(41, 68); tree(44, 66, 'blossom'); tree(51, 68, 'pine'); tree(53, 65);
    put(m, 'busstop', 46, 65);
    put(m, 'busstop', 73, 65);
    [20, 28, 36, 44, 58, 64].forEach(x => put(m, 'lamppost', x, 62));

    // central campus
    tree(41, 32); tree(45, 32, 'pine'); tree(49, 33); tree(40, 37, 'blossom');
    put(m, 'postbox', 57, 41);
    put(m, 'signpost', 40, 41);
    put(m, 'bush', 46, 48, { v: 'berry' }); put(m, 'bush', 46, 53);       // at the inner ends, so the courtyards stay open
    put(m, 'bush', 62, 48); put(m, 'bush', 62, 53, { v: 'berry' });
    tree(51, 46); tree(56, 46); tree(51, 51); tree(56, 51);
    put(m, 'bench', 53, 53);
    put(m, 'vending', 57, 49, { v: 'red' });
    put(m, 'vending', 57, 50, { v: 'blue' });
    put(m, 'signpost', 74, 44);
    put(m, 'trashcan', 52, 44); put(m, 'trashcan', 56, 44, { v: 'recycle' });
    put(m, 'lamppost', 51, 56); put(m, 'lamppost', 57, 56);

    // dorm area
    tree(49, 15, 'pine'); tree(58, 15); tree(62, 16, 'blossom'); tree(66, 18); tree(73, 15, 'pine');
    put(m, 'bench', 60, 19); put(m, 'flowerbed', 57, 20);
    put(m, 'bikerack', 64, 23, { v: 'youbike' });
    tree(49, 20); tree(49, 25, 'pine'); tree(49, 30);
    put(m, 'lamppost', 59, 34); put(m, 'lamppost', 66, 34); put(m, 'lamppost', 59, 41); put(m, 'lamppost', 66, 41);
    put(m, 'lily', 62, 37, { v: 'flower' }); put(m, 'lily', 63, 38); put(m, 'duck', 61, 38);
    put(m, 'bench', 69, 23); put(m, 'trashcan', 67, 33);

    // north: bus stop, tennis, guest house
    put(m, 'busstop', 46, 4);
    tree(44, 7, 'pine'); tree(46, 9); tree(52, 2); tree(52, 6, 'pine');
    put(m, 'lines', 63, 2, { w: 9, h: 4, v: 'tennis' }); put(m, 'lines', 63, 7, { w: 9, h: 4, v: 'tennis' });
    put(m, 'net', 67, 2, { h: 4 }); put(m, 'net', 67, 7, { h: 4 });
    put(m, 'bench', 72, 5); put(m, 'trashcan', 72, 8); tree(61, 0, 'pine'); tree(61, 9);
    put(m, 'signpost', 53, 11);
    tree(84, 5); tree(84, 8, 'pine');

    // east: courts, lake, pool and the athletic field
    put(m, 'lines', 85, 16, { w: 7, h: 5, v: 'volley' }); put(m, 'lines', 85, 22, { w: 7, h: 5, v: 'volley' });
    put(m, 'net', 88, 16, { h: 5 }); put(m, 'net', 88, 22, { h: 5 });
    [15, 19, 23].forEach(y => {
      put(m, 'lines', 93, y, { w: 10, h: 4, v: 'basket' });
      put(m, 'hoop', 93, y + 2, { v: 'L' }); put(m, 'hoop', 102, y + 2, { v: 'R' });
    });
    put(m, 'lines', 95, 32, { w: 8, h: 7, v: 'basket' });
    put(m, 'hoop', 95, 35, { v: 'L' }); put(m, 'hoop', 102, 35, { v: 'R' });
    put(m, 'bikerack', 80, 17, { v: 'youbike' });
    tree(78, 14, 'pine'); tree(82, 14); tree(85, 27, 'blossom'); tree(78, 31, 'blossom');
    put(m, 'lily', 88, 35, { v: 'flower' }); put(m, 'lily', 86, 40); put(m, 'lily', 88, 43, { v: 'flower' });
    put(m, 'duck', 89, 38); put(m, 'duck', 85, 43);
    put(m, 'bench', 79, 36); put(m, 'bench', 82, 47); tree(78, 45); tree(79, 48, 'pine'); tree(91, 47);
    put(m, 'bench', 94, 49); put(m, 'bench', 100, 49);
    put(m, 'track', 105, 17, { w: 14, h: 28 });
    put(m, 'signpost', 102, 31);
    tree(120, 15); tree(120, 21, 'pine'); tree(120, 35); tree(121, 40, 'pine'); tree(121, 46); tree(106, 46, 'blossom');
    tree(111, 47); tree(116, 46, 'pine');
    put(m, 'bench', 121, 33);

    // ---- doors

    // ---- named areas (first match wins, so small areas come first)
    region(m, 0, 38, 12, 7, "Ren'ai Road");
    region(m, 0, 45, 9, 29, 'Xinliao Road');
    region(m, 9, 36, 12, 10, 'Main Gate');
    region(m, 16, 46, 9, 6, 'Gate Car Park');
    region(m, 20, 49, 11, 14, 'Lotus Pond');
    region(m, 32, 44, 9, 7, 'Clock Tower');
    region(m, 31, 51, 10, 12, 'Auditorium');
    region(m, 16, 65, 18, 2, 'Scooter Parking');
    region(m, 16, 67, 18, 5, "Parents' Dormitory");
    region(m, 41, 30, 10, 12, 'Science Hall');
    region(m, 51, 44, 7, 14, 'Pedestrian Plaza');
    region(m, 43, 44, 8, 14, 'Lequn Hall');
    region(m, 58, 44, 8, 14, 'Jingye Hall');
    region(m, 43, 58, 23, 5, 'Administration Building');
    region(m, 68, 44, 7, 6, 'Teacher Research Center');
    region(m, 68, 50, 7, 13, 'Gymnasium');
    region(m, 34, 65, 43, 7, 'SCTOP Building');
    region(m, 14, 63, 63, 2, 'South Road');
    region(m, 53, 34, 6, 8, 'Fulishe');
    region(m, 59, 34, 8, 8, 'Courtyard Garden');
    region(m, 67, 34, 8, 8, 'Library');
    region(m, 59, 23, 9, 11, 'Student Cafeteria');
    region(m, 51, 21, 26, 13, 'Dormitories');
    region(m, 49, 14, 26, 7, 'Health Center');
    region(m, 44, 0, 10, 12, 'North Bus Stop');
    region(m, 61, 0, 14, 12, 'Tennis Courts');
    region(m, 76, 4, 12, 8, 'Guest House');
    region(m, 49, 12, 77, 2, 'North Road');
    region(m, 77, 14, 8, 15, "Boys' Dorm 2");
    region(m, 85, 14, 7, 14, 'Volleyball Courts');
    region(m, 93, 14, 10, 14, 'Basketball Courts');
    region(m, 94, 31, 9, 9, 'Basketball Courts');
    region(m, 93, 40, 10, 11, 'Swimming Pool');
    region(m, 77, 29, 26, 2, 'Sports Road');
    region(m, 77, 31, 17, 20, 'The Lake');
    region(m, 103, 14, 21, 37, 'Athletic Field');
    region(m, 124, 12, 4, 62, 'Lane 745');
    region(m, 40, 42, 37, 2, 'Central Road');
    return m;
  }

  // ---------- interiors ----------
  function buildMainHall() {
    const m = makeMap('mainhall', 'Lequn Hall 1F', 32, 20, T.VOID);
    m.indoor = true; m.spawn = { x: 15, y: 18, dir: 'up' };
    m.theme = { top: '#4a3a5a', wall: '#f2e8c8', wall2: '#e8dab4', trim: '#fff8e8', wains: '#b07a48', wains2: '#9c6a3c', wainsD: '#7a5030', base: '#5a3a24' };
    fill(m, 1, 0, 14, 2, T.WALLFACE); fill(m, 1, 2, 14, 9, T.WOOD);   // classroom 1-A
    fill(m, 17, 0, 14, 2, T.WALLFACE); fill(m, 17, 2, 14, 9, T.LAB);  // science lab
    fill(m, 0, 0, 1, 19, T.WALLTOP); fill(m, 31, 0, 1, 19, T.WALLTOP); fill(m, 15, 0, 2, 11, T.WALLTOP);
    fill(m, 1, 11, 30, 1, T.WALLTOP); fill(m, 1, 12, 30, 2, T.WALLFACE);
    fill(m, 7, 11, 2, 3, T.WOOD); fill(m, 23, 11, 2, 3, T.LAB);       // doorways
    fill(m, 1, 14, 30, 5, T.TILE);                                     // hallway
    fill(m, 15, 19, 2, 1, T.MAT);

    // classroom 1-A (math)
    put(m, 'window', 1, 0); put(m, 'chalkboard', 4, 0);
    put(m, 'clock', 10, 0); put(m, 'poster', 11, 0, { v: 'abc' }); put(m, 'window', 12, 0);
    put(m, 'tdesk', 5, 3);
    [[3, 5], [5, 5], [9, 5], [11, 5], [3, 7], [5, 7], [9, 7], [11, 7]].forEach(([x, y], i) => put(m, 'desk', x, y, { v: i }));
    put(m, 'shelf', 13, 2, { w: 2 });
    put(m, 'globe', 1, 3);
    put(m, 'plant', 1, 10); put(m, 'plant', 14, 10);

    // science lab
    put(m, 'window', 17, 0); put(m, 'poster', 19, 0, { w: 3, h: 2, v: 'periodic' });
    put(m, 'whiteboard', 23, 0);
    put(m, 'window', 29, 0);
    put(m, 'tdesk', 21, 3, { v: 1 });
    [[18, 5], [20, 5], [26, 5], [28, 5], [18, 8], [20, 8], [26, 8], [28, 8]].forEach(([x, y], i) => put(m, 'labtable', x, y, { v: i }));
    put(m, 'skeleton', 17, 2);
    put(m, 'aquarium', 29, 2);
    put(m, 'plant', 30, 10);

    // hallway
    put(m, 'lockers', 1, 12, { w: 6 });
    put(m, 'lockers', 9, 12, { w: 2 });
    put(m, 'trophycase', 11, 12);
    put(m, 'bulletin', 15, 12);
    put(m, 'waterfountain', 17, 12);
    put(m, 'lockers', 18, 12, { w: 5 });
    put(m, 'lockers', 25, 12, { w: 6 });
    put(m, 'plant', 1, 14);
    // stairs up to the second floor at the east end of the hallway
    fill(m, 30, 14, 1, 2, T.STAIRUP);
    warp(m, 30, 14, 'lequn2', 25, 15, 'left'); warp(m, 30, 15, 'lequn2', 25, 15, 'left');
    m.mats = [{ x: 15, y: 19 }, { x: 16, y: 19 }];
    region(m, 1, 0, 14, 11, 'Classroom 1-A');
    region(m, 17, 0, 14, 11, 'Science Lab');
    region(m, 0, 11, 32, 9, 'Lequn Hall 1F');
    return m;
  }

  function buildLibrary() {
    const m = makeMap('library', 'Library', 24, 16, T.VOID);
    m.indoor = true; m.spawn = { x: 11, y: 14, dir: 'up' };
    m.theme = { top: '#2e3a2e', wall: '#8cbc96', wall2: '#7eae88', trim: '#e8f0d8', wains: '#8a5a32', wains2: '#7a4c28', wainsD: '#5a3418', base: '#3e2614' };
    fill(m, 1, 0, 22, 2, T.WALLFACE); fill(m, 1, 2, 22, 13, T.WOOD);
    fill(m, 0, 0, 1, 15, T.WALLTOP); fill(m, 23, 0, 1, 15, T.WALLTOP);
    fill(m, 9, 3, 6, 12, T.CARPET);
    fill(m, 11, 15, 2, 1, T.MAT);

    put(m, 'window', 3, 0); put(m, 'wallsign', 9, 0, { w: 6, label: 'QUIET PLEASE' });
    put(m, 'clock', 15, 0); put(m, 'window', 17, 0); put(m, 'window', 20, 0);
    put(m, 'shelf', 1, 2, { w: 7 });
    put(m, 'shelf', 1, 5, { w: 7 });
    put(m, 'shelf', 1, 8, { w: 7 });
    put(m, 'shelf', 1, 11, { w: 7 });
    put(m, 'shelf', 16, 2, { w: 7 });
    put(m, 'rtable', 16, 5); put(m, 'rtable', 20, 5);
    put(m, 'rtable', 16, 9);
    put(m, 'computers', 20, 9, { w: 3 });
    put(m, 'counter', 16, 12, { w: 4 });
    put(m, 'globe', 21, 12);
    put(m, 'plant', 22, 14); put(m, 'plant', 1, 14);

    m.mats = [{ x: 11, y: 15 }, { x: 12, y: 15 }];
    return m;
  }

  function buildCafe() {
    const m = makeMap('cafe', 'Student Cafeteria', 22, 15, T.VOID);
    m.indoor = true; m.spawn = { x: 10, y: 13, dir: 'up' };
    m.theme = { top: '#3a4a5a', wall: '#fbf6ea', wall2: '#ece6d8', trim: '#ffffff', wains: '#5aa0d8', wains2: '#4a8cc4', wainsD: '#2e6aa0', base: '#284a6a' };
    fill(m, 1, 0, 20, 2, T.WALLFACE); fill(m, 1, 2, 20, 12, T.CHECK);
    fill(m, 1, 2, 12, 2, T.TILE);                                      // kitchen
    fill(m, 0, 0, 1, 14, T.WALLTOP); fill(m, 21, 0, 1, 14, T.WALLTOP);
    fill(m, 13, 2, 1, 1, T.WALLTOP); fill(m, 13, 3, 1, 1, T.TILE);    // doorway into the kitchen
    fill(m, 10, 14, 2, 1, T.MAT);

    put(m, 'menuboard', 2, 0);
    put(m, 'poster', 8, 0, { v: 'veggies' });
    put(m, 'clock', 10, 0); put(m, 'window', 14, 0); put(m, 'window', 17, 0);
    put(m, 'stove', 2, 2);
    put(m, 'fridge', 11, 2);
    put(m, 'servecounter', 1, 4, { w: 12 });
    put(m, 'servemat', 8, 3);                                          // stand here to play Lunch Rush
    gameSpot(m, 8, 3, 'lunchrush');
    put(m, 'lunchtable', 2, 6); put(m, 'lunchtable', 14, 6, { v: 1 });
    put(m, 'lunchtable', 2, 10, { v: 2 }); put(m, 'lunchtable', 14, 10, { v: 3 });
    put(m, 'vending', 19, 2, { v: 'red' });
    put(m, 'vending', 20, 2, { v: 'blue' });
    put(m, 'bins', 19, 13);
    put(m, 'plant', 1, 13);

    m.mats = [{ x: 10, y: 14 }, { x: 11, y: 14 }];
    region(m, 1, 2, 13, 2, 'Kitchen');
    return m;
  }

  function buildGym() {
    const m = makeMap('gym', 'Gymnasium', 26, 17, T.VOID);
    m.indoor = true; m.spawn = { x: 12, y: 15, dir: 'up' };
    m.theme = { top: '#2a2a3a', wall: '#d4dae6', wall2: '#c6ccda', trim: '#f4f6fa', wains: '#c84848', wains2: '#b03c3c', wainsD: '#862c2c', base: '#4a2020' };
    fill(m, 1, 0, 24, 2, T.WALLFACE); fill(m, 1, 2, 24, 14, T.GYM);
    fill(m, 0, 0, 1, 16, T.WALLTOP); fill(m, 25, 0, 1, 16, T.WALLTOP);
    fill(m, 12, 16, 2, 1, T.MAT);

    put(m, 'wallsign', 2, 0, { w: 5, label: 'GO OWLS!', color: '#3868b8' });
    put(m, 'window', 7, 0); put(m, 'scoreboard', 11, 0);
    put(m, 'window', 17, 0); put(m, 'wallsign', 20, 0, { w: 4, label: 'BE KIND', color: '#38a858' });
    put(m, 'gbleachers', 2, 2, { w: 8 }); put(m, 'gbleachers', 16, 2, { w: 8 });
    put(m, 'gymlines', 2, 5, { w: 22, h: 9 });
    put(m, 'hoop', 2, 9, { v: 'L' }); put(m, 'hoop', 23, 9, { v: 'R' });
    put(m, 'ballrack', 21, 15);
    put(m, 'mats', 3, 15);

    m.mats = [{ x: 12, y: 16 }, { x: 13, y: 16 }];
    return m;
  }

  // ---------- buildings with floors ----------
  // Every generated floor has the same shape: a row of rooms along the top, each opening onto a
  // hallway along the bottom. Stairs sit at the right end of the hallway (up on top, down below),
  // and the ground floor has the exit mats in the middle of the bottom wall.
  const RW = 8;                                   // inside width of one room
  const ROOM_TILE = {
    class: T.WOOD, lecture: T.WOOD, lab: T.LAB, computer: T.LAB, office: T.CARPET, meeting: T.CARPET,
    principal: T.CARPET, archive: T.TILE, dorm: T.WOOD, lounge: T.CARPET, laundry: T.TILE, lobby: T.CHECK,
    nurse: T.LAB, waiting: T.TILE, changing: T.TILE, prep: T.LAB, guest: T.WOOD, study: T.WOOD
  };
  function shadeHex(hex, f) {
    const n = parseInt(hex.slice(1), 16), c = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
    return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
  }
  function theme(top, wall, wains) {
    return { top, wall, wall2: shadeHex(wall, 0.94), trim: '#fffaf2', wains, wains2: shadeHex(wains, 0.9), wainsD: shadeHex(wains, 0.72), base: shadeHex(wains, 0.45) };
  }
  const THEMES = {
    lequn: { top: '#4a3a5a', wall: '#f2e8c8', wall2: '#e8dab4', trim: '#fff8e8', wains: '#b07a48', wains2: '#9c6a3c', wainsD: '#7a5030', base: '#5a3a24' },
    jingye: theme('#34405a', '#dfe8f4', '#5a7ab0'),
    admin: theme('#3a3a44', '#ece6da', '#7a6a5a'),
    science: theme('#2e4a3e', '#e2f0e6', '#4a9a7a'),
    health: theme('#3a4a52', '#f4f8f8', '#78c0b8'),
    guest: theme('#4a3e34', '#f4ecdc', '#a07850'),
    pool: theme('#2a4a5a', '#e0f2f8', '#3a9ac8')
  };

  function furnish(m, kind, x, i) {
    const P = (type, dx, dy, props) => put(m, type, x + dx, dy, props);
    switch (kind) {
      case 'class':
        P('window', 0, 0); P('chalkboard', 2, 0); P('tdesk', 3, 3, { v: i });
        [0, 2, 5, 7].forEach((dx, k) => { P('desk', dx, 5, { v: k + i }); P('desk', dx, 7, { v: k + i + 4 }); });
        break;
      case 'lecture':
        P('whiteboard', 1, 0, { v: 'chart' }); P('clock', 7, 0); P('tdesk', 3, 2, { v: i });
        [0, 1, 2, 5, 6, 7].forEach((dx, k) => { P('desk', dx, 4, { v: k }); P('desk', dx, 6, { v: k + 3 }); });
        break;
      case 'lab':
        P('whiteboard', 0, 0); P('window', 6, 0); P('skeleton', 7, 2);
        [[0, 3], [5, 3], [0, 6], [5, 6]].forEach(([dx, dy], k) => P('labtable', dx, dy, { v: k + i }));
        break;
      case 'computer':
        P('whiteboard', 1, 0, { v: 'chart' }); P('clock', 7, 0);
        [[0, 3], [5, 3], [0, 6], [5, 6]].forEach(([dx, dy]) => P('computers', dx, dy, { w: 3 }));
        break;
      case 'office':
        P('window', 0, 0); P('clock', 4, 0); P('window', 6, 0); P('shelf', 3, 2, { w: 2 });
        [[0, 3], [6, 3], [0, 6], [6, 6]].forEach(([dx, dy], k) => P('tdesk', dx, dy, { v: k }));
        P('plant', 7, 8);
        break;
      case 'meeting':
        P('whiteboard', 1, 0, { v: 'chart' }); P('plant', 0, 2); P('plant', 7, 2); P('rtable', 2, 4);
        break;
      case 'principal':
        P('window', 0, 0); P('trophycase', 2, 0); P('window', 6, 0);
        P('shelf', 0, 2, { w: 2 }); P('tdesk', 3, 3, { v: 1 }); P('globe', 7, 3); P('plant', 7, 8);
        break;
      case 'archive':
        P('clock', 3, 0);
        [[0, 3], [5, 3], [0, 6], [5, 6]].forEach(([dx, dy]) => P('shelf', dx, dy, { w: 3 }));
        break;
      case 'dorm':
        P('poster', 1, 0, { v: i % 2 ? 'abc' : 'veggies' }); P('window', 3, 0); P('clock', 6, 0);
        [0, 2, 5, 7].forEach((dx, k) => P('bed', dx, 2, { v: k + i }));
        P('wardrobe', 0, 5); P('wardrobe', 7, 5); P('desk', 1, 6, { v: i }); P('desk', 6, 6, { v: i + 1 });
        break;
      case 'lounge':
        P('window', 0, 0); P('tv', 3, 0); P('window', 6, 0);
        P('sofa', 0, 4, { v: i }); P('sofa', 5, 4, { v: i + 1 }); P('vending', 7, 7, { v: 'red' }); P('plant', 0, 8);
        break;
      case 'laundry':
        P('clock', 3, 0);
        for (let dx = 0; dx < RW; dx++) P('washer', dx, 2, { v: dx });
        P('bins', 0, 6); P('bench', 6, 6);
        break;
      case 'lobby':
        P('bulletin', 0, 0); P('clock', 3, 0); P('lockers', 5, 0, { w: 3 });
        P('counter', 0, 4, { w: 3 }); P('plant', 7, 2); P('bench', 6, 6);
        break;
      case 'nurse':
        P('window', 0, 0); P('poster', 3, 0, { v: 'veggies' });
        P('bed', 0, 2, { v: 'white' }); P('bed', 2, 2, { v: 'white' }); P('bed', 5, 2, { v: 'white' });
        P('shelf', 7, 2, { v: 'meds' }); P('tdesk', 0, 6, { v: 2 }); P('plant', 7, 8);
        break;
      case 'waiting':
        P('poster', 1, 0, { v: 'abc' }); P('waterfountain', 6, 0); P('plant', 3, 2);
        P('bench', 0, 4); P('bench', 6, 4); P('bench', 0, 7); P('bench', 6, 7);
        break;
      case 'changing':
        P('lockers', 0, 0, { w: RW });
        P('bench', 0, 4); P('bench', 6, 4); P('bench', 0, 7); P('bench', 6, 7);
        break;
      case 'prep':
        P('whiteboard', 1, 0); P('shelf', 0, 3, { w: 2 }); P('shelf', 6, 3, { w: 2 }); P('bins', 0, 6); P('labtable', 5, 6);
        break;
      case 'guest':
        P('window', 3, 0); P('bed', 0, 2, { v: i }); P('bed', 2, 2, { v: i + 1 }); P('wardrobe', 7, 2);
        P('desk', 6, 6, { v: i }); P('plant', 0, 8);
        break;
      case 'study':
        P('window', 0, 0); P('window', 6, 0); P('shelf', 0, 2); P('shelf', 7, 2); P('rtable', 2, 3); P('rtable', 2, 6);
        break;
    }
  }

  // o: { rooms: [{ kind, name }], theme, exit (ground floor), up / down (map ids), downAt / upAt (arrival override) }
  function floorMap(id, name, o) {
    const n = o.rooms.length, w = 1 + n * (RW + 1), h = 17, mid = w >> 1;
    const m = makeMap(id, name, w, h, T.VOID);
    m.indoor = true; m.theme = o.theme; m.spawn = { x: mid, y: 15, dir: 'up' };
    fill(m, 0, 0, w, 12, T.WALLTOP);
    fill(m, 0, 12, 1, 5, T.WALLTOP); fill(m, w - 1, 12, 1, 5, T.WALLTOP);
    fill(m, 1, 10, w - 2, 2, T.WALLFACE);                  // the hallway's back wall
    fill(m, 1, 12, w - 2, 4, T.TILE);                      // the hallway
    o.rooms.forEach((r, i) => {
      const x0 = 1 + i * (RW + 1), t = ROOM_TILE[r.kind] || T.WOOD;
      fill(m, x0, 0, RW, 2, T.WALLFACE);
      fill(m, x0, 2, RW, 7, t);
      fill(m, x0 + 3, 9, 2, 3, t);                         // doorway down to the hallway
      furnish(m, r.kind, x0, i);
      if (r.sign) put(m, 'wallsign', x0 + 5, 10, { w: 2, label: r.sign, color: '#3a4a6a' });
      put(m, 'bulletin', x0, 10);
      region(m, x0, 0, RW, 9, r.name);
    });
    put(m, 'plant', 1, 12); put(m, 'plant', 1, 15);
    // stairs at the right end of the hallway. With both, they are split: up at the top, a post with UP / DN
    // plates in the middle, down at the bottom. You arrive next to the stairs that lead back.
    const both = !!(o.up && o.down);
    if (o.up) {
      const a = o.upAt || { x: w - 3, y: 15 };
      for (const y of both ? [12] : [12, 13]) { fill(m, w - 2, y, 1, 1, T.STAIRUP); warp(m, w - 2, y, o.up, a.x, a.y, 'left'); }
    }
    if (o.down) {
      const a = o.downAt || { x: w - 3, y: 12 };
      for (const y of both ? [15] : [14, 15]) { fill(m, w - 2, y, 1, 1, T.STAIRDN); warp(m, w - 2, y, o.down, a.x, a.y, 'left'); }
    }
    if (both) put(m, 'stairsplit', w - 2, 13);
    if (o.exit) { fill(m, mid - 1, 16, 2, 1, T.MAT); m.mats = [{ x: mid - 1, y: 16 }, { x: mid, y: 16 }]; }
    region(m, 0, 9, w, 8, o.hall || 'Hallway');
    return m;
  }
  // a building with several floors; floors[0] is the ground floor
  function building(prefix, name, th, floors, opts) {
    return floors.map((rooms, f) => floorMap(prefix + (f + 1), name + ' ' + (f + 1) + 'F', Object.assign({
      rooms, theme: th, exit: f === 0,
      up: f < floors.length - 1 ? prefix + (f + 2) : null,
      down: f > 0 ? prefix + f : null
    }, (opts && opts[f]) || {})));
  }
  const R = (kind, name, sign) => ({ kind, name, sign });

  function buildFloors() {
    const out = [];
    // Lequn Hall: the ground floor is the hand-made 'mainhall' map (classroom 1-A and the science lab)
    const lq2 = floorMap('lequn2', 'Lequn Hall 2F', { rooms: [R('class', 'Classroom 2-A', '2A'), R('class', 'Classroom 2-B', '2B'), R('computer', 'Computer Room', 'PC')], theme: THEMES.lequn, up: 'lequn3', down: 'mainhall', downAt: { x: 29, y: 14 } });
    const lq3 = floorMap('lequn3', 'Lequn Hall 3F', { rooms: [R('class', 'Classroom 3-A', '3A'), R('lab', 'Biology Lab', 'LAB'), R('study', 'Study Room', 'STUDY')], theme: THEMES.lequn, down: 'lequn2' });
    out.push(lq2, lq3);
    out.push(...building('jingye', 'Jingye Hall', THEMES.jingye, [
      [R('lecture', 'Lecture Room 101', '101'), R('lecture', 'Lecture Room 102', '102'), R('lecture', 'Lecture Room 103', '103')],
      [R('lecture', 'Lecture Room 201', '201'), R('computer', 'Language Lab', 'LANG'), R('lecture', 'Lecture Room 203', '203')],
      [R('lecture', 'Lecture Room 301', '301'), R('study', 'Seminar Room', 'SEM'), R('lecture', 'Lecture Room 303', '303')]
    ]));
    const admin = building('admin', 'Administration', THEMES.admin, [
      [R('lobby', 'Front Desk', 'INFO'), R('office', 'Student Affairs', 'OFFICE'), R('office', 'Academic Affairs', 'OFFICE')],
      [R('office', 'General Affairs', 'OFFICE'), R('meeting', 'Meeting Room', 'MEET'), R('office', 'Accounting', 'OFFICE')],
      [R('principal', "Director's Office", 'DIR'), R('meeting', 'Conference Room', 'CONF'), R('archive', 'Archives', 'FILES')]
    ]);
    // the school notice board hangs on the 1F hallway wall; walk into it to read the announcements
    const a1 = admin[0];
    a1.objects = a1.objects.filter(o => !(o.type === 'bulletin' && o.x === 10 && o.y === 10));
    put(a1, 'notices', 8, 10, { use: 'notices' });
    out.push(...admin);
    for (const d of DORMS) {
      const th = theme('#3a3a4a', d.wall, d.wains);
      const floors = [[R('lobby', 'Dorm Lobby', 'DESK'), R('lounge', 'Lounge', 'TV'), R('laundry', 'Laundry Room', 'WASH')]];
      for (let f = 2; f <= 4; f++) floors.push([1, 2, 3].map(k => R('dorm', 'Room ' + f + '0' + k, f + '0' + k)));
      out.push(...building(d.key + '_f', d.name, th, floors));
    }
    out.push(floorMap('science', 'Science Hall', { rooms: [R('lab', 'Chemistry Lab', 'CHEM'), R('lab', 'Physics Lab', 'PHYS'), R('prep', 'Prep Room', 'PREP')], theme: THEMES.science, exit: true }));
    out.push(floorMap('health', 'Health Center', { rooms: [R('nurse', 'Nurse Room', 'NURSE'), R('waiting', 'Waiting Room', 'WAIT')], theme: THEMES.health, exit: true }));
    out.push(floorMap('guesthouse', 'Guest House', { rooms: [R('lobby', 'Front Desk', 'DESK'), R('guest', 'Guest Room A', 'A'), R('guest', 'Guest Room B', 'B')], theme: THEMES.guest, exit: true }));
    out.push(floorMap('pool', 'Swimming Pool', { rooms: [R('changing', "Boys' Changing Room", 'BOYS'), R('changing', "Girls' Changing Room", 'GIRLS'), R('waiting', 'First Aid', 'AID')], theme: THEMES.pool, exit: true }));
    out.push(buildFulishe(), buildAuditorium(), buildBooth());
    return out;
  }
  const DORMS = [
    { key: 'pu', name: 'Pu Hall', wall: '#e0f0e4', wains: '#5aa878' },
    { key: 'girls1', name: "Girls' Dorm 1", wall: '#f8e4ec', wains: '#d87aa0' },
    { key: 'boys1', name: "Boys' Dorm 1", wall: '#e2ecf8', wains: '#5a86c8' },
    { key: 'cheng', name: 'Cheng Hall', wall: '#f8ead8', wains: '#d0905a' },
    { key: 'boys2', name: "Boys' Dorm 2", wall: '#dff2f6', wains: '#4aa0b8' },
    { key: 'zheng', name: 'Zheng Hall', wall: '#ece4f6', wains: '#9a7ac8' }
  ];

  // Fulishe: a mini convenience store on the left, a small canteen on the right
  function buildFulishe() {
    const m = makeMap('fulishe', 'Fulishe', 24, 14, T.VOID);
    m.indoor = true; m.spawn = { x: 11, y: 12, dir: 'up' };
    m.theme = theme('#3a3a4a', '#fbf4e4', '#e08a3a');
    fill(m, 0, 0, 1, 13, T.WALLTOP); fill(m, 23, 0, 1, 13, T.WALLTOP);
    fill(m, 1, 0, 22, 2, T.WALLFACE);
    fill(m, 1, 2, 11, 11, T.TILE);                         // the store
    fill(m, 12, 2, 11, 11, T.CHECK);                       // the canteen
    fill(m, 12, 0, 1, 7, T.WALLTOP);                       // half wall between them
    fill(m, 13, 2, 10, 2, T.TILE);                         // the canteen kitchen
    fill(m, 11, 13, 2, 1, T.MAT); m.mats = [{ x: 11, y: 13 }, { x: 12, y: 13 }];
    // mini mart
    put(m, 'wallsign', 4, 0, { w: 5, label: 'MINI MART', color: '#2f7a4a' });
    // walk into the counter, a shelf or a fridge to shop (use: 'mart')
    for (let x = 1; x <= 3; x++) put(m, 'fridge', x, 2, { v: 'drinks', use: 'mart' });
    put(m, 'fridge', 10, 2, { v: 'drinks', use: 'mart' }); put(m, 'fridge', 11, 2, { v: 'drinks', use: 'mart' });
    put(m, 'shelf', 1, 5, { w: 3, v: 'snacks', use: 'mart' }); put(m, 'shelf', 7, 5, { w: 3, v: 'snacks', use: 'mart' });
    put(m, 'shelf', 1, 8, { w: 3, v: 'snacks', use: 'mart' }); put(m, 'shelf', 7, 8, { w: 3, v: 'snacks', use: 'mart' });
    put(m, 'counter', 7, 11, { w: 3, v: 'register', use: 'mart' });
    put(m, 'plant', 1, 12);
    // canteen
    put(m, 'menuboard', 14, 0, { v: 'bento' }); put(m, 'window', 20, 0);
    put(m, 'stove', 20, 2); put(m, 'servecounter', 13, 4, { w: 6 });
    put(m, 'rtable', 13, 7); put(m, 'rtable', 18, 7); put(m, 'rtable', 13, 10); put(m, 'rtable', 18, 10);
    put(m, 'bins', 21, 12);
    region(m, 1, 0, 11, 14, 'Mini Mart');
    region(m, 12, 0, 11, 14, 'Fulishe Canteen');
    return m;
  }
  // the auditorium: a stage at the front and rows of seats (phones have no signal in here)
  function buildAuditorium() {
    const m = makeMap('auditorium', 'Auditorium', 28, 20, T.VOID);
    m.indoor = true; m.spawn = { x: 13, y: 18, dir: 'up' };
    m.theme = theme('#2a1e2a', '#e8d8c8', '#8a2a2a');
    fill(m, 0, 0, 1, 19, T.WALLTOP); fill(m, 27, 0, 1, 19, T.WALLTOP);
    fill(m, 1, 0, 26, 2, T.WALLFACE);
    fill(m, 1, 2, 26, 5, T.WOOD);                          // the stage
    fill(m, 1, 7, 26, 12, T.CARPET);                       // the hall
    fill(m, 13, 19, 2, 1, T.MAT); m.mats = [{ x: 13, y: 19 }, { x: 14, y: 19 }];
    put(m, 'curtain', 1, 0, { w: 9 }); put(m, 'curtain', 18, 0, { w: 9 });
    put(m, 'wallsign', 10, 0, { w: 8, label: 'PLEASE SILENCE PHONES', color: '#5a2a3a' });
    put(m, 'stagefront', 1, 6, { w: 26 });
    put(m, 'podium', 13, 3); put(m, 'plant', 2, 4); put(m, 'plant', 25, 4);
    for (const y of [9, 11, 13, 15]) { put(m, 'seats', 2, y, { w: 10 }); put(m, 'seats', 16, y, { w: 10 }); }
    region(m, 1, 0, 26, 7, 'Stage');
    region(m, 1, 7, 26, 13, 'Auditorium Seats');
    return m;
  }
  // the guard booth by the main gate: one small room
  function buildBooth() {
    const m = makeMap('booth', 'Guard Booth', 6, 6, T.VOID);
    m.indoor = true; m.spawn = { x: 2, y: 4, dir: 'up' };
    m.theme = theme('#3a3a44', '#e8ecf0', '#5a6a80');
    fill(m, 0, 0, 1, 5, T.WALLTOP); fill(m, 5, 0, 1, 5, T.WALLTOP);
    fill(m, 1, 0, 4, 2, T.WALLFACE); fill(m, 1, 2, 4, 3, T.TILE);
    fill(m, 2, 5, 1, 1, T.MAT); m.mats = [{ x: 2, y: 5 }];
    put(m, 'window', 1, 0); put(m, 'clock', 4, 0);
    put(m, 'computers', 1, 2, { w: 2 }); put(m, 'plant', 4, 2);
    return m;
  }

  // ---------- doors between the campus and the buildings ----------
  // Buildings on the campus name the map they lead to (go). Their door columns become walkable door
  // tiles, each linked to one of that map's exit mats and back.
  function linkDoors(maps) {
    const c = maps.campus;
    for (const o of c.objects) {
      if (o.type !== 'bldg' || !o.go || !maps[o.go]) continue;
      const room = maps[o.go], h = o.h, cols = o.doors ? o.doors.map(d => d[0]) : (o.doorCols || []);
      o.doors = cols.map(col => [col, h - 1]);
      cols.forEach((col, i) => {
        const mat = room.mats[Math.min(i, room.mats.length - 1)];
        warp(c, o.x + col, o.y + h - 1, room.id, mat.x, mat.y - 1, 'up');
      });
      room.mats.forEach((mt, i) => {
        const col = cols[Math.min(i, cols.length - 1)];
        warp(room, mt.x, mt.y, 'campus', o.x + col, o.y + h, 'down');
      });
    }
  }

  // ---------- NPCs ----------
  const STUDENT_PANTS = '#384878';
  const NPCS = [
    { id: 'principal', map: 'campus', x: 55, y: 50, dir: 'down', name: 'Principal Oakley',
      look: { skin: '#f0c8a0', hair: '#d8d8e0', hs: 'short', shirt: '#6a4a9a', pants: '#2e2a40', glasses: true } },
    { id: 'gus', map: 'campus', x: 54, y: 48, wander: 4, name: 'Gus the Janitor',
      look: { skin: '#d8a070', hair: '#6a5040', hs: 'cap', cap: '#3a6a8a', shirt: '#5a8aa8', pants: '#3a4a5a' } },
    { id: 'fern', map: 'campus', x: 27, y: 58, wander: 2, name: 'Mr. Fern',
      look: { skin: '#c88a58', hair: '#4a3a2a', hs: 'cap', cap: '#5a9a3a', shirt: '#8aa858', pants: '#6a5a3a' } },
    { id: 'mika', map: 'campus', x: 35, y: 49, wander: 3, name: 'Mika',
      look: { skin: '#f8d0b0', hair: '#e868a8', hs: 'long', shirt: '#f4f4f4', pants: STUDENT_PANTS, bag: '#e04848' } },
    { id: 'tobi', map: 'campus', x: 97, y: 21, wander: 3, name: 'Tobi',
      look: { skin: '#8c5a38', hair: '#202028', hs: 'short', shirt: '#f08030', pants: STUDENT_PANTS, bag: '#303038' } },
    { id: 'jun', map: 'campus', x: 65, y: 33, wander: 2, name: 'Jun',
      look: { skin: '#e8b088', hair: '#202028', hs: 'short', shirt: '#38a858', pants: STUDENT_PANTS, bag: '#4060d0' } },
    { id: 'lina', map: 'campus', x: 106, y: 31, wander: 4, name: 'Lina',
      look: { skin: '#c88858', hair: '#c84828', hs: 'long', shirt: '#f0c030', pants: STUDENT_PANTS } },
    { id: 'bell', map: 'campus', x: 10, y: 44, dir: 'down', name: 'Crossing Guard Bell',
      look: { skin: '#f0c8a0', hair: '#909090', hs: 'cap', cap: '#f0a020', shirt: '#f0d020', pants: '#3a3a4a' } },
    { id: 'mochi', map: 'campus', x: 62, y: 35, wander: 5, kind: 'cat', name: 'Mochi',
      look: { fur: '#f0a050' } },

{ id: 'cashier', map: 'fulishe', x: 8, y: 10, dir: 'down', name: 'Fulishe Cashier',
      look: { skin: '#f0c8a0', hair: '#202028', hs: 'cap', cap: '#2f7a4a', shirt: '#3a9a5a', pants: '#3a3a4a' } },
    { id: 'cook', map: 'fulishe', x: 16, y: 3, dir: 'down', name: 'Canteen Cook',
      look: { skin: '#c88858', hair: '#f4f4f4', hs: 'cap', cap: '#f4f4f4', shirt: '#f0e8d8', pants: '#4a4a5a' } },
    { id: 'nurse', map: 'health', x: 4, y: 6, dir: 'down', name: 'Nurse Lin',
      look: { skin: '#f8d0b0', hair: '#583828', hs: 'long', shirt: '#f4f4f4', pants: '#a8c8e8' } },
    { id: 'guard', map: 'booth', x: 3, y: 3, dir: 'down', name: 'Gate Guard',
      look: { skin: '#e8b088', hair: '#202028', hs: 'cap', cap: '#2a3a5a', shirt: '#3a4a6a', pants: '#2a2a3a' } },
    { id: 'clerk', map: 'admin1', x: 2, y: 3, dir: 'down', name: 'Front Desk Clerk',
      look: { skin: '#f0c8a0', hair: '#7a4a2a', hs: 'long', shirt: '#6a8ac8', pants: '#3a3a4a', glasses: true } },
    { id: 'dormmgr', map: 'pu_f1', x: 2, y: 3, dir: 'down', name: 'Dorm Manager',
      look: { skin: '#c88858', hair: '#909090', hs: 'short', shirt: '#8a6ab0', pants: '#3a3a4a' } },
    { id: 'jiwen', map: 'jingye1', x: 8, y: 13, wander: 3, name: 'Jiwen',
      look: { skin: '#f8d0b0', hair: '#202028', hs: 'short', shirt: '#e07a3a', pants: STUDENT_PANTS, bag: '#3878e0' } },
    { id: 'yuting', map: 'pu_f2', x: 10, y: 13, wander: 3, name: 'Yuting',
      look: { skin: '#e8b088', hair: '#583828', hs: 'long', shirt: '#e868a8', pants: STUDENT_PANTS } },
    { id: 'daisy', map: 'mainhall', x: 7, y: 2, dir: 'down', name: 'Ms. Daisy',
      look: { skin: '#f8d0b0', hair: '#e8c050', hs: 'long', shirt: '#f080a0', pants: '#5a3a6a', glasses: true } },
    { id: 'ito', map: 'mainhall', x: 24, y: 3, dir: 'down', name: 'Mr. Ito',
      look: { skin: '#e8b088', hair: '#202028', hs: 'short', shirt: '#f4f4f4', pants: '#3a3a4a', glasses: true } },
    { id: 'noa', map: 'mainhall', x: 4, y: 9, wander: 1, name: 'Noa',
      look: { skin: '#f0c8a0', hair: '#583828', hs: 'short', shirt: '#3878e0', pants: STUDENT_PANTS, bag: '#e8a020' } },
    { id: 'ema', map: 'mainhall', x: 25, y: 9, wander: 1, name: 'Ema',
      look: { skin: '#8c5a38', hair: '#202028', hs: 'long', shirt: '#9050c8', pants: STUDENT_PANTS, bag: '#40a040' } },
    { id: 'priya', map: 'mainhall', x: 20, y: 16, wander: 3, name: 'Priya',
      look: { skin: '#c88858', hair: '#202028', hs: 'long', shirt: '#40c0c0', pants: STUDENT_PANTS, bag: '#a050c0' } },

    { id: 'penny', map: 'library', x: 17, y: 11, dir: 'down', name: 'Ms. Penny',
      look: { skin: '#e8b088', hair: '#7a4a8a', hs: 'long', shirt: '#4a8a6a', pants: '#3a3a4a', glasses: true } },
    { id: 'leo', map: 'library', x: 19, y: 7, wander: 1, name: 'Leo',
      look: { skin: '#f8d0b0', hair: '#e8c050', hs: 'short', shirt: '#e04848', pants: STUDENT_PANTS, bag: '#4060d0' } },

    { id: 'gloria', map: 'cafe', x: 4, y: 3, dir: 'down', name: 'Lunch Lady Gloria',
      look: { skin: '#c88858', hair: '#f4f4f4', hs: 'cap', cap: '#f4f4f4', shirt: '#e86a6a', pants: '#4a4a5a' } },
    { id: 'kai', map: 'cafe', x: 8, y: 9, wander: 1, name: 'Kai',
      look: { skin: '#e8b088', hair: '#3858c8', hs: 'short', shirt: '#f0c030', pants: STUDENT_PANTS, bag: '#d84040' } },
    { id: 'rin', map: 'cafe', x: 15, y: 9, wander: 1, name: 'Rin',
      look: { skin: '#f8d0b0', hair: '#202028', hs: 'long', shirt: '#f08030', pants: STUDENT_PANTS, bag: '#a050c0' } },

    { id: 'rivera', map: 'gym', x: 12, y: 4, dir: 'down', name: 'Coach Rivera',
      look: { skin: '#c88858', hair: '#202028', hs: 'cap', cap: '#c84848', shirt: '#c84848', pants: '#2a2a3a' } },
    { id: 'dev', map: 'gym', x: 8, y: 10, wander: 3, name: 'Dev',
      look: { skin: '#8c5a38', hair: '#202028', hs: 'short', shirt: '#f4f4f4', pants: '#c84848' } }
  ];

  function buildAll() {
    const maps = {};
    [buildCampus(), buildMainHall(), buildLibrary(), buildCafe(), buildGym(), ...buildFloors()].forEach(m => { maps[m.id] = m; });
    linkDoors(maps);
    for (const id in maps) finalize(maps[id]);
    return maps;
  }

  // Shortest walking routes over all maps at once. Stepping on a door or stairs tile takes you through
  // it (one step), like in the game. Every tile of every map gets a number, so a search is a plain BFS.
  //   const nav = makeNav(maps); const r = nav.search({ map, x, y });
  //   r.steps(map, x, y)  -> steps to get there, or -1
  //   r.firstDoor(map, x, y) -> where to head on your current map: the first door/stairs tile on the way,
  //                             or the target itself when it is on your map; null if unreachable
  //   const t = nav.searchTo({ map, x, y });   (one search, then cheap lookups from anywhere)
  //   t.steps(map, x, y)   -> steps from there to the target, or -1
  //   t.headFrom(map, x, y) -> the tile to head for on that map (a door/stairs tile, or the target)
  function makeNav(maps) {
    const ids = Object.keys(maps), off = {};
    let n = 0;
    for (const id of ids) { off[id] = n; n += maps[id].w * maps[id].h; }
    const mapOf = new Uint8Array(n);
    ids.forEach((id, k) => mapOf.fill(k, off[id], off[id] + maps[id].w * maps[id].h));
    const enc = (id, x, y) => (maps[id] && inBounds(maps[id], x, y) ? off[id] + y * maps[id].w + x : -1);
    const dec = i => { const id = ids[mapOf[i]], m = maps[id], l = i - off[id]; return [id, l % m.w, (l / m.w) | 0]; };
    const STEPS = Object.values(DIRS);
    function search(from) {
      const dist = new Int32Array(n).fill(-1), prev = new Int32Array(n).fill(-1), q = new Int32Array(n);
      const s0 = enc(from.map, from.x, from.y);
      let h = 0, t = 0;
      if (s0 >= 0) { dist[s0] = 0; q[t++] = s0; }
      while (h < t) {
        const i = q[h++], [id, x, y] = dec(i), m = maps[id];
        const w = i !== s0 && warpAt(m, x, y);
        if (w) {                                         // walking onto a door takes you through it
          const j = enc(w.to, w.tx, w.ty);
          if (j >= 0 && dist[j] < 0) { dist[j] = dist[i] + 1; prev[j] = i; q[t++] = j; }
          continue;
        }
        for (const [dx, dy] of STEPS) {
          const nx = x + dx, ny = y + dy;
          if (isSolid(m, nx, ny)) continue;
          const j = off[id] + ny * m.w + nx;
          if (dist[j] >= 0) continue;
          dist[j] = dist[i] + 1; prev[j] = i; q[t++] = j;
        }
      }
      return {
        steps(id, x, y) { const j = enc(id, x, y); return j < 0 ? -1 : dist[j]; },
        firstDoor(id, x, y) {
          let j = enc(id, x, y);
          if (j < 0 || dist[j] < 0) return null;
          let door = j;                                  // walk back to the start; remember the last tile on the start map
          while (j !== s0 && j >= 0) { const pj = prev[j]; if (pj >= 0 && mapOf[pj] === mapOf[s0] && mapOf[j] !== mapOf[s0]) door = pj; j = pj; }
          const [dm, dx, dy] = dec(door);
          return dm === from.map ? { map: dm, x: dx, y: dy } : null;
        }
      };
    }
    // the same search run backwards from the target: every tile learns its next step toward it
    let rev = null;
    function doorsInto() {                             // arrival tile -> the door tiles that lead to it
      if (rev) return rev;
      rev = new Map();
      for (const id of ids) for (const w of maps[id].warps) {
        const d = enc(w.to, w.tx, w.ty), src = enc(id, w.x, w.y);
        if (d < 0 || src < 0) continue;
        if (!rev.has(d)) rev.set(d, []);
        rev.get(d).push(src);
      }
      return rev;
    }
    function searchTo(to) {
      const dist = new Int32Array(n).fill(-1), next = new Int32Array(n).fill(-1), q = new Int32Array(n), into = doorsInto();
      const t0 = enc(to.map, to.x, to.y);
      let h = 0, t = 0;
      if (t0 >= 0) { dist[t0] = 0; q[t++] = t0; }
      while (h < t) {
        const j = q[h++], [id, x, y] = dec(j), m = maps[id];
        for (const [dx, dy] of STEPS) {                  // walk into j from a neighbouring tile
          const nx = x + dx, ny = y + dy;
          if (isSolid(m, nx, ny) || warpAt(m, nx, ny)) continue;
          const i = off[id] + ny * m.w + nx;
          if (dist[i] >= 0) continue;
          dist[i] = dist[j] + 1; next[i] = j; q[t++] = i;
        }
        for (const i of into.get(j) || []) {             // or come through a door that lands on j
          if (dist[i] >= 0) continue;
          dist[i] = dist[j] + 1; next[i] = j; q[t++] = i;
        }
      }
      return {
        steps(id, x, y) { const i = enc(id, x, y); return i < 0 ? -1 : dist[i]; },
        headFrom(id, x, y) {
          const i = enc(id, x, y);
          if (i < 0 || dist[i] < 0) return null;
          let cur = i, guard = 0;
          while (cur !== t0 && guard++ < 5000) {
            const nx = next[cur];
            if (nx < 0 || mapOf[nx] !== mapOf[i]) break;   // the next step leaves this map: cur is the door
            cur = nx;
          }
          const [hm, hx, hy] = dec(cur);
          return { map: hm, x: hx, y: hy };
        }
      };
    }
    return { search, searchTo };
  }

  const API = { VERSION, T, OBJ, DIRS, NPCS, LOOK_OPTS, FOODS, SHOPS, buildAll, dims, def, isSolid, inBounds, warpAt, gameAt, useAt, closedAt, regionAt, makeNav };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.WORLD = API;
})(typeof self !== 'undefined' ? self : this);
