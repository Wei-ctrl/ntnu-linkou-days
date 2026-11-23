/* 回憶僑大 NTNU Linkou Days - game server.
   Zero dependencies: static file server + a small WebSocket implementation.
   Run:  node server.js [port]        (default port 3000) */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const WORLD = require('./public/js/world.js');

const PORT = Number(process.argv[2] || process.env.PORT || 3000);
const PUBLIC = path.join(__dirname, 'public');

// ------------------------------------------------------------------ static files
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.json': 'application/json'
};
const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (url === '/') url = '/index.html';
  const file = path.normalize(path.join(PUBLIC, url));
  if (file !== PUBLIC && !file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ------------------------------------------------------------------ minimal WebSocket (RFC 6455)
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
class Conn {
  constructor(socket) {
    this.socket = socket;
    this.buf = Buffer.alloc(0);
    this.frag = null;
    this.open = true;
    this.lastSeen = Date.now();
    this.onmessage = null;
    this.onclose = null;
    socket.setNoDelay(true);
    socket.on('data', d => { this.lastSeen = Date.now(); this.buf = Buffer.concat([this.buf, d]); this.parse(); });
    socket.on('close', () => this.closed());
    socket.on('error', () => this.closed());
  }
  parse() {
    for (;;) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = (b[0] & 0x80) !== 0, op = b[0] & 0x0f, masked = (b[1] & 0x80) !== 0;
      let len = b[1] & 0x7f, off = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
      if (len > 65536) return this.close();
      const need = off + (masked ? 4 : 0) + len;
      if (b.length < need) return;
      let payload = Buffer.from(b.subarray(need - len, need));
      if (masked) {
        const mask = b.subarray(off, off + 4);
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      }
      this.buf = b.subarray(need);
      if (op === 0x8) return this.close();
      if (op === 0x9) { this.frame(0xA, payload); continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x2) this.frag = [payload];
      else if (op === 0x0 && this.frag) {
        this.frag.push(payload);
        if (this.frag.reduce((n, b) => n + b.length, 0) > 65536) return this.close();
      } else continue;
      if (fin && this.frag) {
        const msg = Buffer.concat(this.frag).toString('utf8');
        this.frag = null;
        if (this.onmessage) this.onmessage(msg);
      }
    }
  }
  frame(op, payload) {
    if (!this.open) return;
    const len = payload.length;
    let head;
    if (len < 126) head = Buffer.from([0x80 | op, len]);
    else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
    try { this.socket.write(Buffer.concat([head, payload])); } catch (e) { this.closed(); }
  }
  send(obj) { this.frame(0x1, Buffer.from(JSON.stringify(obj))); }
  ping() { this.frame(0x9, Buffer.alloc(0)); }
  close() {
    if (!this.open) return;
    this.frame(0x8, Buffer.alloc(0));
    this.socket.end();
    this.closed();
  }
  closed() {
    if (!this.open) return;
    this.open = false;
    try { this.socket.destroy(); } catch (e) { /* ignore */ }
    if (this.onclose) this.onclose();
  }
}

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') return socket.destroy();
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  onConnection(new Conn(socket));
});

// Players' progress (coins, best scores, backpack, position) is saved in their own browser,
// so the server only keeps who is online right now.

// ------------------------------------------------------------------ world state
const maps = WORLD.buildAll();
const players = new Map();  // id -> player
let nextId = 1;
const npcs = WORLD.NPCS.map(n => ({
  id: n.id, map: n.map, x: n.x, y: n.y, hx: n.x, hy: n.y, dir: n.dir || 'down',
  wander: n.wander || 0
}));

function occupiedByNpc(map, x, y) { return npcs.some(n => n.map === map && n.x === x && n.y === y); }
function playerAtTile(map, x, y, except) {
  for (const q of players.values()) if (q !== except && q.joined && q.map === map && q.x === x && q.y === y) return q;
  return null;
}
// the closest open tile to (x, y) that no player or NPC is standing on
function freeTileNear(map, x, y, except) {
  const m = maps[map], seen = new Set([x + ',' + y]), q = [[x, y]];
  while (q.length && seen.size < 600) {
    const [cx, cy] = q.shift();
    if (!WORLD.warpAt(m, cx, cy) && !playerAtTile(map, cx, cy, except) && !occupiedByNpc(map, cx, cy)) return [cx, cy];
    for (const [dx, dy] of Object.values(WORLD.DIRS)) {
      const nx = cx + dx, ny = cy + dy, k = nx + ',' + ny;
      if (seen.has(k) || WORLD.isSolid(m, nx, ny)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return [x, y];
}
function occupiedByPlayer(map, x, y) {
  for (const p of players.values()) if (p.map === map && p.x === x && p.y === y) return true;
  return false;
}
// ------------------------------------------------------------------ helpers
function broadcast(msg, except) {
  const data = Buffer.from(JSON.stringify(msg));
  for (const p of players.values()) if (p !== except && p.joined) p.conn.frame(0x1, data);
}
function publicPlayer(p) { return { id: p.id, name: p.name, look: p.look, map: p.map, x: p.x, y: p.y, dir: p.dir, bike: !!p.bike, sit: p.sit || null }; }
function cleanName(s) {
  s = String(s || '').replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, 12);
  return s || 'Student';
}
function cleanLook(l) {
  l = l && typeof l === 'object' ? l : {};
  const out = {};
  for (const k in WORLD.LOOK_OPTS) {
    const v = Number(l[k]);
    out[k] = Number.isInteger(v) && v >= 0 && v < WORLD.LOOK_OPTS[k] ? v : 0;
  }
  return out;
}
function onlineCount() { let n = 0; for (const p of players.values()) if (p.joined) n++; return n; }
function validDir(d) { return d === 'up' || d === 'down' || d === 'left' || d === 'right'; }

// ------------------------------------------------------------------ multiplayer rooms
// One player creates a room and gets a 4-letter code; a friend joins with it. A room plays one game:
//   lunch:  Lunch Rush. The server makes the orders, checks every served lunch box and keeps score.
//           mode lines:  two counters, two lines. Both players get the same orders in the same sequence.
//           mode shared: two counters, one line. The first correct box takes that student.
//   patrol: Night Patrol. Both players hunt the same smokers; whoever catches more wins.
//   class:  Class Rush. Both players race to the same classrooms; most points after 5 periods wins.
const rooms = new Map();                      // code -> room
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LR_COUNT_MS = 3000, LR_ROUND_MS = 60000, LR_ORDERS = 300;
function newCode() {
  let c;
  do { c = ''; for (let i = 0; i < 4; i++) c += CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0]; } while (rooms.has(c));
  return c;
}
function makeOrders() {
  const r = n => (Math.random() * n) | 0, out = [];
  for (let i = 0; i < LR_ORDERS; i++) out.push({ main: r(5), sides: [r(10), r(10), r(10)].sort((a, b) => a - b) });
  return out;
}
function boxMatches(order, box) {
  if (!order || !box || !Array.isArray(box.sides) || box.sides.length !== 3 || Number(box.main) !== order.main) return false;
  const sides = box.sides.map(Number).sort((a, b) => a - b);
  return sides.every((v, i) => v === order.sides[i]);
}
function roomSend(room, msg) { for (const q of room.players) q.conn.send(msg); }
function roomInfo(room) {
  return { t: 'lr_room', code: room.code, game: room.game, mode: room.mode, bet: room.bet, state: room.state, names: room.players.map(q => q.name) };
}
// coins live in each browser, so the server goes by what the player reports
const reportedCoins = msg => Math.max(0, Math.floor(Number(msg.coins)) || 0);
function startMatch(room) {
  clearTimeout(room.timer);
  const now = Date.now();
  room.state = 'playing';
  if (room.game === 'patrol') { room.rematch = new Set(); startPatrol(room); return; }
  if (room.game === 'class') { room.rematch = new Set(); startClass(room); return; }
  room.orders = makeOrders();
  room.scores = [0, 0]; room.next = [0, 0]; room.index = 0;
  room.playAt = now + LR_COUNT_MS; room.endAt = room.playAt + LR_ROUND_MS;
  room.rematch = new Set();
  room.players.forEach((q, i) => q.conn.send({
    t: 'lr_start', game: 'lunch', code: room.code, mode: room.mode, you: i, names: room.players.map(o => o.name),
    looks: room.players.map(o => o.look), orders: room.orders, startIn: LR_COUNT_MS, duration: LR_ROUND_MS, bet: room.bet
  }));
  room.timer = setTimeout(() => endMatch(room), room.endAt - now + 400);
}
function endMatch(room) {
  if (room.state !== 'playing') return;
  room.state = 'done';
  const [a, b] = room.scores;
  roomSend(room, { t: 'lr_end', game: room.game, scores: room.scores, winner: a === b ? -1 : (a > b ? 0 : 1), bet: room.bet });
}
function leaveRoom(p) {
  const room = rooms.get(p.room);
  p.room = null;
  if (!room) return;
  clearTimeout(room.timer);
  if (room.game === 'patrol') stopPatrol(room);
  if (room.game === 'class') stopClass(room);
  rooms.delete(room.code);
  for (const q of room.players) {
    if (q === p) continue;
    q.room = null;
    q.conn.send({ t: 'lr_left', game: room.game, name: p.name, during: room.state === 'playing', bet: room.bet });
  }
}
// rooms nobody joined are dropped after 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.state === 'waiting' && now - room.created > 10 * 60000) {
      room.players.forEach(q => { q.room = null; q.conn.send({ t: 'lr_left', game: room.game, name: '', expired: true }); });
      rooms.delete(room.code);
    }
  }
}, 30000);

// ------------------------------------------------------------------ Night Patrol
// Night falls over the campus and students sneak off to smoke in quiet corners. Get right next to one
// to catch them. Walk up from behind and they won't notice you; from the front or side they spot you a
// few tiles away, and running can be heard from far off (that is their "noticing area"; the game draws it
// on the ground). A spooked smoker sprints off (faster than you can run), then tires (slower than you run,
// faster than you walk). They never vanish: once everyone is out of earshot they stop, catch their breath
// looking back the way you came, and light up again right there. The server moves the smokers, so in
// multiplayer both players hunt the same ones; a solo patrol is the same thing with one player.
const NP_COUNT_MS = 3000, NP_ROUND_MS = 180000, NP_SMOKERS = 8;
// how far away a smoker notices you: walking up in front of them, from the side, from behind; running is noisy
const NP_SEE_FRONT = 4, NP_SEE_SIDE = 2.5, NP_SEE_BACK = 1.5, NP_SEE_RUN = 6;
const NP_SPRINT = 5, NP_SPRINT_MS = 115, NP_FLEE_MS = 150;   // ms per tile; you walk at 230 and run at 125
const NP_SAFE_DIST = 7, NP_SETTLE_MS = 2500;   // they stop running past 7 tiles (out of earshot) and rest before lighting up
const NP_START = { x: 54, y: 47 };            // everyone starts a patrol on the Pedestrian Plaza
const patrols = new Set();                     // patrols being played right now (solo sessions and rooms)
const campusMap = maps.campus;
// hiding spots: open ground tucked against walls, trees or the hillside, away from lamps and outside roads
const NP_SPOTS = (() => {
  const T = WORLD.T, lamps = campusMap.objects.filter(o => o.type === 'lamppost');
  const ground = new Set([T.GRASS, T.PATH, T.FLOWERS, T.SAND, T.PLAZA, T.TILE]);
  const seen = new Set([campusMap.spawn.x + ',' + campusMap.spawn.y]), q = [[campusMap.spawn.x, campusMap.spawn.y]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of Object.values(WORLD.DIRS)) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (seen.has(k) || WORLD.isSolid(campusMap, nx, ny)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  // not right behind a roof or a treetop, where the smoker would be drawn under it
  const covered = new Set();
  for (const o of campusMap.objects) {
    const { w, ext } = WORLD.dims(o);
    for (let j = 1; j <= ext; j++) for (let i = 0; i < w; i++) covered.add((o.x + i) + ',' + (o.y - j));
  }
  const out = [];
  for (let y = 1; y < campusMap.h - 1; y++) for (let x = 10; x < 123; x++) {
    if (!seen.has(x + ',' + y) || covered.has(x + ',' + y) || WORLD.warpAt(campusMap, x, y) || !ground.has(campusMap.ground[y * campusMap.w + x])) continue;
    let walls = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && WORLD.isSolid(campusMap, x + i, y + j)) walls++;
    if (walls < 3 || lamps.some(l => Math.abs(l.x - x) + Math.abs(l.y - y) < 4)) continue;
    out.push([x, y]);
  }
  return out;
})();
const npRand = n => (Math.random() * n) | 0;
const npPub = s => ({ id: s.id, x: s.x, y: s.y, dir: s.dir, state: s.caught ? 'caught' : s.state, look: s.look, ms: s.ms });
const npHunters = pt => pt.players.filter(q => !q.gone && q.map === 'campus');
function npFarSpot(pt, self) {
  for (let tries = 0; tries < 300; tries++) {
    const [x, y] = NP_SPOTS[npRand(NP_SPOTS.length)];
    if (npHunters(pt).some(q => Math.abs(q.x - x) + Math.abs(q.y - y) < 14)) continue;
    if (pt.smokers.some(s => s !== self && !s.caught && Math.abs(s.x - x) + Math.abs(s.y - y) < 8)) continue;
    if (occupiedByNpc('campus', x, y) || playerAtTile('campus', x, y)) continue;
    return [x, y];
  }
  return NP_SPOTS[npRand(NP_SPOTS.length)];
}
function startPatrol(pt) {
  const now = Date.now();
  npGather(pt);
  pt.smokers = [];
  for (let i = 0; i < NP_SMOKERS; i++) {
    const s = { id: i + 1, x: 0, y: 0, dir: 'down', state: 'smoke', caught: false, nextMove: 0, steps: 0, ms: NP_FLEE_MS, settleUntil: 0,
      look: { skin: npRand(4), hair: npRand(8), hs: npRand(3), shirt: npRand(8), bag: npRand(6) } };
    pt.smokers.push(s);
    [s.x, s.y] = npFarSpot(pt, s);
    s.dir = ['down', 'left', 'right', 'up'][npRand(4)];
  }
  pt.scores = pt.players.map(() => 0);
  pt.playAt = now + NP_COUNT_MS; pt.endAt = pt.playAt + NP_ROUND_MS;
  patrols.add(pt);
  const names = pt.players.map(q => q.name), looks = pt.players.map(q => q.look), ids = pt.players.map(q => q.id);
  pt.players.forEach((q, i) => {
    q.patrol = pt;
    q.conn.send({ t: pt.solo ? 'np_start' : 'lr_start', game: 'patrol', code: pt.code, you: i, names, looks, ids, bet: pt.bet || 0,
      startIn: NP_COUNT_MS, duration: NP_ROUND_MS, total: NP_SMOKERS, smokers: pt.smokers.map(npPub) });
  });
}
function npSend(pt, msg) { for (const q of pt.players) if (!q.gone) q.conn.send(msg); }
function npCatch(pt) {
  if (Date.now() < pt.playAt) return;
  for (const s of pt.smokers) {
    if (s.caught) continue;
    const i = pt.players.findIndex(q => !q.gone && q.map === 'campus' && Math.abs(q.x - s.x) + Math.abs(q.y - s.y) <= 1);
    if (i < 0) continue;
    s.caught = true; pt.scores[i]++;
    npSend(pt, { t: 'np_caught', id: s.id, by: i, scores: pt.scores });
  }
  if (pt.smokers.every(s => s.caught)) finishPatrol(pt);
}
function npSight(s, q, d, now) {
  if (q.runUntil > now) return NP_SEE_RUN;
  const [fx, fy] = WORLD.DIRS[s.dir], facing = ((q.x - s.x) * fx + (q.y - s.y) * fy) / (d || 1);
  return facing > 0.3 ? NP_SEE_FRONT : facing < -0.3 ? NP_SEE_BACK : NP_SEE_SIDE;
}
// everyone in the patrol goes to the start, outside on the campus
function npGather(pt) {
  for (const q of pt.players) {
    if (q.gone) continue;
    q.map = 'campus'; q.x = -1; q.y = -1;
    [q.x, q.y] = freeTileNear('campus', NP_START.x, NP_START.y, q);
    q.dir = 'down'; q.bike = false; q.sit = null;
    q.conn.send({ t: 'pos', map: q.map, x: q.x, y: q.y, dir: q.dir });
    broadcast({ t: 'move', id: q.id, map: q.map, x: q.x, y: q.y, dir: q.dir, warp: true }, q);
  }
}
// one step away from the nearest hunter; false if every step would bring them closer (cornered)
function npFlee(pt, s, hunters) {
  const dist = (x, y) => hunters.reduce((m, q) => Math.min(m, Math.hypot(q.x - x, q.y - y)), 99);
  let best = null, bestD = -1;
  for (const [dir, [dx, dy]] of Object.entries(WORLD.DIRS)) {
    const x = s.x + dx, y = s.y + dy;
    if (x < 10 || x > 122 || WORLD.isSolid(campusMap, x, y) || WORLD.warpAt(campusMap, x, y)) continue;
    if (playerAtTile('campus', x, y) || occupiedByNpc('campus', x, y) || pt.smokers.some(o => o !== s && !o.caught && o.x === x && o.y === y)) continue;
    const d = dist(x, y) + Math.random() * 0.3;
    if (d > bestD) { bestD = d; best = [x, y, dir]; }
  }
  if (!best || bestD < dist(s.x, s.y) - 0.6) return false;
  [s.x, s.y, s.dir] = best;
  return true;
}
function finishPatrol(pt) {
  if (!patrols.has(pt)) return;
  patrols.delete(pt);
  for (const q of pt.players) if (q.patrol === pt) q.patrol = null;
  if (pt.solo) {
    const q = pt.players[0];
    if (!q.gone) q.conn.send({ t: 'np_end', caught: pt.scores[0], total: NP_SMOKERS, timeLeft: Math.max(0, pt.endAt - Date.now()) });
  } else endMatch(pt);
}
function stopPatrol(pt) {                          // dropped without a result (left the room, disconnected)
  patrols.delete(pt);
  for (const q of pt.players) if (q.patrol === pt) q.patrol = null;
}
setInterval(() => {
  const now = Date.now();
  for (const pt of [...patrols]) {
    if (now < pt.playAt) continue;
    if (now >= pt.endAt) { finishPatrol(pt); continue; }
    const hunters = npHunters(pt), changed = new Set();
    const nearest = s => hunters.reduce((m, q) => Math.min(m, Math.hypot(q.x - s.x, q.y - s.y)), 99);
    for (const s of pt.smokers) {
      if (s.caught) continue;
      if (s.state === 'settle' && now >= s.settleUntil) { s.state = 'smoke'; changed.add(s); }
      // someone stepped into their noticing area: run (resting smokers are on the lookout too)
      if ((s.state === 'smoke' || s.state === 'settle') && hunters.some(q => { const d = Math.hypot(q.x - s.x, q.y - s.y); return d <= npSight(s, q, d, now); })) {
        s.state = 'flee'; s.steps = 0; s.nextMove = now; changed.add(s);
      }
      if (s.state === 'flee' && now >= s.nextMove) {
        s.ms = s.steps < NP_SPRINT ? NP_SPRINT_MS : NP_FLEE_MS;   // a quick sprint, then they tire
        s.nextMove = now + s.ms;
        if (npFlee(pt, s, hunters)) { changed.add(s); s.steps++; }
        if (nearest(s) > NP_SAFE_DIST) {             // out of earshot: stop and rest, looking back the way they came
          s.state = 'settle'; s.settleUntil = now + NP_SETTLE_MS;
          let q = null, qd = 99;
          for (const h of hunters) { const d = Math.hypot(h.x - s.x, h.y - s.y); if (d < qd) { qd = d; q = h; } }
          if (q) { const dx = q.x - s.x, dy = q.y - s.y; s.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
          changed.add(s);
        }
      }
      if (s.state === 'smoke' && Math.random() < 0.01) { s.dir = ['down', 'left', 'right', 'up'][npRand(4)]; changed.add(s); }
    }
    if (changed.size) npSend(pt, { t: 'np_upd', s: [...changed].map(npPub) });
    npCatch(pt);
  }
}, 100);


// ------------------------------------------------------------------ Class Rush
// A school day of 5 periods. You overslept in a dorm room; each period names a class and its room
// somewhere on campus, and you have until the bell rings to get there. The time comes from the real
// route (doors and stairs included), so it is tight but always possible.
//   Room change: now and then a class moves to another room halfway through.
// Solo: a period ends when you arrive or the bell rings. In a room both players share the schedule; the
// first one in gets 2 points, the second (still on time) 1, and the period ends when both are in or the
// bell rings. Most points after 5 periods wins.
const CR_COUNT_MS = 3000, CR_PERIODS = 5, CR_BREAK_MS = 2200, CR_TILE_MS = 125, CR_SLACK = 1.5, CR_EXTRA_MS = 5000;
const CR_CHANGE_CHANCE = 0.3;
const CR_DORMS = ['pu', 'girls1', 'boys1', 'cheng', 'boys2', 'zheng'];
const crNav = WORLD.makeNav(maps);
const crReach = crNav.search({ map: 'campus', x: maps.campus.spawn.x, y: maps.campus.spawn.y });   // what can be walked to at all
const crWalk = (id, x, y) => !WORLD.isSolid(maps[id], x, y) && !WORLD.warpAt(maps[id], x, y) && crReach.steps(id, x, y) >= 0;
// [map, room (a named region; null = the whole building), subject]
const CR_CLASSES = [
  ['mainhall', 'Classroom 1-A', 'CHINESE'], ['mainhall', 'Science Lab', 'SCIENCE'],
  ['lequn2', 'Classroom 2-A', 'ENGLISH'], ['lequn2', 'Classroom 2-B', 'HISTORY'], ['lequn2', 'Computer Room', 'COMPUTING'],
  ['lequn3', 'Classroom 3-A', 'GEOGRAPHY'], ['lequn3', 'Biology Lab', 'BIOLOGY'], ['lequn3', 'Study Room', 'SELF-STUDY'],
  ['jingye1', 'Lecture Room 101', 'CALCULUS'], ['jingye1', 'Lecture Room 102', 'ECONOMICS'], ['jingye1', 'Lecture Room 103', 'PSYCHOLOGY'],
  ['jingye2', 'Lecture Room 201', 'STATISTICS'], ['jingye2', 'Language Lab', 'JAPANESE'], ['jingye2', 'Lecture Room 203', 'PHILOSOPHY'],
  ['jingye3', 'Lecture Room 301', 'LITERATURE'], ['jingye3', 'Seminar Room', 'SEMINAR'], ['jingye3', 'Lecture Room 303', 'MUSIC'],
  ['science', 'Chemistry Lab', 'CHEMISTRY'], ['science', 'Physics Lab', 'PHYSICS'],
  ['gym', null, 'P.E.'], ['library', null, 'READING'], ['auditorium', 'Auditorium Seats', 'ASSEMBLY'], ['pool', 'Changing Rooms', 'SWIMMING']
].map(([map, room, subject]) => {
  const m = maps[map];
  let rect = room && m.regions.find(r => r.name === room);
  if (map === 'pool') rect = { x: 1, y: 0, w: 17, h: 9 };             // either changing room
  if (!rect) rect = { x: 0, y: 0, w: m.w, h: m.h - 4 };              // the whole building, past the entrance
  rect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
  // the walkable tile closest to the middle of the room: where the arrows lead
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  let best = null, bd = 1e9;
  for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) {
    if (!crWalk(map, x, y)) continue;
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return best && { map, room: room || m.name, subject, building: m.name, rect, target: { map, x: best.x, y: best.y } };
}).filter(Boolean);
// where you wake up: inside a room on floors 2-4 of a student dorm
const CR_BEDS = {};
for (const d of CR_DORMS) for (let f = 2; f <= 4; f++) {
  const id = d + '_f' + f, m = maps[id], out = [];
  for (let y = 1; y < 8; y++) for (let x = 1; x < m.w - 1; x++) if (crWalk(id, x, y)) out.push([x, y]);
  CR_BEDS[id] = out;
}
const crClasses = new Set();                    // class rush days being played (solo sessions and rooms)
const crPick = a => a[npRand(a.length)];
const crIn = (c, q) => q.map === c.map && q.x >= c.rect.x && q.x < c.rect.x + c.rect.w && q.y >= c.rect.y && q.y < c.rect.y + c.rect.h;
function crSend(rt, msg) { for (const q of rt.players) if (!q.gone) q.conn.send(msg); }
function crPub(c) { return { subject: c.subject, room: c.room, building: c.building, target: c.target, rect: c.rect }; }
// time to get there from where everyone is now (the slowest one), with some slack
function crTime(c, rt) {
  const to = crNav.searchTo(c.target);
  let worst = 0;
  for (const q of rt.players) if (!q.gone) worst = Math.max(worst, to.steps(q.map, q.x, q.y));
  return Math.ceil((worst * CR_TILE_MS * CR_SLACK + CR_EXTRA_MS) / 1000) * 1000;
}
function startClass(rt) {
  const now = Date.now();
  // everyone wakes up in the same dorm room
  const bedMap = crPick(Object.keys(CR_BEDS)), [bx, by] = crPick(CR_BEDS[bedMap]);
  for (const q of rt.players) {
    if (q.gone) continue;
    q.map = bedMap; q.x = -1; q.y = -1;
    [q.x, q.y] = freeTileNear(bedMap, bx, by, q);
    q.dir = 'down'; q.bike = false; q.sit = null;
    q.conn.send({ t: 'pos', map: q.map, x: q.x, y: q.y, dir: q.dir });
    broadcast({ t: 'move', id: q.id, map: q.map, x: q.x, y: q.y, dir: q.dir, warp: true }, q);
  }
  rt.scores = rt.players.map(() => 0);
  rt.log = [];                                  // per period: { subject, arrived: [ms to spare or -1 per player] }
  rt.playAt = now + CR_COUNT_MS;
  rt.period = null; rt.used = [];
  crClasses.add(rt);
  const names = rt.players.map(q => q.name), looks = rt.players.map(q => q.look), ids = rt.players.map(q => q.id);
  rt.players.forEach((q, i) => {
    q.cr = rt;
    q.conn.send({ t: rt.solo ? 'cr_start' : 'lr_start', game: 'class', code: rt.code, you: i, names, looks, ids, bet: rt.bet || 0,
      startIn: CR_COUNT_MS, periods: CR_PERIODS, wake: maps[bedMap].name });
  });
  crPeriod(rt, 1, rt.playAt);
}
function crPeriod(rt, n, from) {
  const choices = CR_CLASSES.filter(c => !rt.used.includes(c));
  const c = crPick(choices.length ? choices : CR_CLASSES);
  rt.used.push(c);
  const ms = crTime(c, rt);
  rt.period = { n, c, endAt: from + ms, arrived: new Map(), over: false, nextAt: 0, changeAt: 0, changed: false };
  if (n > 1 && Math.random() < CR_CHANGE_CHANCE) rt.period.changeAt = from + ms * (0.35 + Math.random() * 0.2);
  rt.log[n - 1] = { subject: c.subject, spare: rt.players.map(() => -1) };
  crSend(rt, Object.assign({ t: 'cr_period', n, endsIn: rt.period.endAt - Date.now(), changed: false }, crPub(c)));
  for (const q of rt.players) crArrive(rt, q);     // already standing in the room? (rare)
}
function crArrive(rt, q) {
  const pd = rt.period, now = Date.now();
  if (!pd || pd.over || now < rt.playAt || q.gone) return;
  const i = rt.players.indexOf(q);
  if (i < 0 || pd.arrived.has(i) || !crIn(pd.c, q)) return;
  const place = pd.arrived.size + 1, spare = Math.max(0, pd.endAt - now);
  pd.arrived.set(i, place);
  rt.log[pd.n - 1].spare[i] = spare;
  rt.scores[i] += rt.solo ? 1 : (place === 1 ? 2 : 1);
  crSend(rt, { t: 'cr_arrive', n: pd.n, by: i, place, spare, scores: rt.scores });
  if (pd.arrived.size >= rt.players.filter(p => !p.gone).length) crPeriodOver(rt);
}
function crPeriodOver(rt) {
  const pd = rt.period;
  if (pd.over) return;
  pd.over = true;
  pd.nextAt = Date.now() + CR_BREAK_MS;
}
function crMoved(rt, q, now) {
  if (now >= rt.playAt) crArrive(rt, q);
}
function finishClass(rt) {
  if (!crClasses.has(rt)) return;
  crClasses.delete(rt);
  for (const q of rt.players) if (q.cr === rt) q.cr = null;
  if (rt.solo) {
    const q = rt.players[0];
    if (!q.gone) q.conn.send({ t: 'cr_end', onTime: rt.scores[0], periods: CR_PERIODS, log: rt.log.map(l => ({ subject: l.subject, spare: l.spare[0] })) });
  } else endMatch(rt);
}
function stopClass(rt) {                       // dropped without a result (left the room, disconnected, quit)
  crClasses.delete(rt);
  for (const q of rt.players) if (q.cr === rt) q.cr = null;
}
setInterval(() => {
  const now = Date.now();
  for (const rt of [...crClasses]) {
    const pd = rt.period;
    if (!pd || now < rt.playAt) continue;
    if (!pd.over && pd.changeAt && !pd.changed && now >= pd.changeAt && pd.arrived.size === 0) {
      // room change! the class moves; the bell is reset for the new room
      pd.changed = true;
      const choices = CR_CLASSES.filter(c => !rt.used.includes(c) && c.map !== pd.c.map);
      if (choices.length) {
        const c = crPick(choices);
        rt.used.push(c);
        const old = pd.c;
        pd.c = c; pd.endAt = now + crTime(c, rt);
        rt.log[pd.n - 1].subject = c.subject;
        crSend(rt, Object.assign({ t: 'cr_period', n: pd.n, endsIn: pd.endAt - now, changed: true, from: old.room }, crPub(c)));
        for (const q of rt.players) crArrive(rt, q);
      }
    }
    if (!pd.over && now >= pd.endAt) {               // the bell: whoever is not there is late
      const late = rt.players.map((q, i) => i).filter(i => !pd.arrived.has(i));
      crSend(rt, { t: 'cr_late', n: pd.n, who: late });
      crPeriodOver(rt);
    }
    if (pd.over && now >= pd.nextAt) {
      if (pd.n >= CR_PERIODS) finishClass(rt);
      else crPeriod(rt, pd.n + 1, now);
    }
  }
}, 100);

// ------------------------------------------------------------------ connections
function dropPlayer(p) {
  if (p.gone) return;
  p.gone = true;
  players.delete(p.id);
  if (p.room) leaveRoom(p);
  if (p.patrol) stopPatrol(p.patrol);
  if (p.cr) stopClass(p.cr);
  if (p.joined) broadcast({ t: 'leave', id: p.id, name: p.name, online: onlineCount() });
}
function onConnection(conn) {
  const p = { id: nextId++, conn, joined: false, lastChat: 0, lastEmote: 0 };
  players.set(p.id, p);
  conn.onclose = () => dropPlayer(p);
  conn.onmessage = raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;
    try { handle(p, msg); } catch (e) { console.error('handler error', e); }
  };
}

function handle(p, msg) {
  const now = Date.now();
  if (msg.t === 'join') {
    if (p.joined) return;
    const token = String(msg.token || '').slice(0, 40);
    let name = cleanName(msg.name);
    let key = name.toLowerCase();
    // the same account joining again (reconnect or a second tab): the newest one wins,
    // and the older one is told so it stops reconnecting
    for (const o of players.values()) {
      if (o !== p && o.joined && o.key === key && o.token === token) { o.conn.send({ t: 'kicked' }); dropPlayer(o); o.conn.close(); }
    }
    // someone online already uses this name: pick a free variant for this visit
    const taken = k => [...players.values()].some(o => o !== p && o.joined && o.key === k);
    for (let n = 2; taken(key) && n < 1000; n++) { name = cleanName(msg.name).slice(0, 10) + n; key = name.toLowerCase(); }
    p.name = name; p.key = key; p.token = token; p.look = cleanLook(msg.look);
    const spawn = maps.campus.spawn, pos = msg.pos && typeof msg.pos === 'object' ? msg.pos : {};
    p.map = 'campus'; p.x = spawn.x; p.y = spawn.y; p.dir = spawn.dir;
    // go back to the saved spot, unless it was saved on an older version of the map or is now a wall
    const sm = maps[pos.map], sx = pos.x | 0, sy = pos.y | 0;
    if (pos.v === WORLD.VERSION && sm && !WORLD.isSolid(sm, sx, sy) && !WORLD.warpAt(sm, sx, sy)) {
      p.map = pos.map; p.x = sx; p.y = sy; p.dir = validDir(pos.dir) ? pos.dir : 'down';
    }
    [p.x, p.y] = freeTileNear(p.map, p.x, p.y, p);   // never start on top of someone
    p.joined = true;
    p.conn.send({
      t: 'welcome', id: p.id, me: publicPlayer(p), returning: !!msg.returning,
      players: [...players.values()].filter(o => o.joined && o !== p).map(publicPlayer),
      npcs: npcs.map(n => ({ id: n.id, x: n.x, y: n.y, dir: n.dir })),
      online: onlineCount()
    });
    broadcast({ t: 'join', player: publicPlayer(p), online: onlineCount() }, p);
    console.log(`+ ${p.name} joined (${onlineCount()} online)`);
    return;
  }
  if (!p.joined) return;

  switch (msg.t) {
    case 'move': {
      const m = maps[msg.map];
      const x = msg.x | 0, y = msg.y | 0;
      const dir = validDir(msg.dir) ? msg.dir : p.dir;
      if (!m) return;
      let ok;
      if (p.cr && now < p.cr.playAt) { p.conn.send({ t: 'pos', map: p.map, x: p.x, y: p.y, dir: p.dir }); return; }
      if (msg.map === p.map) {
        // a step: one tile, not a wall, and nobody else standing there
        ok = Math.abs(x - p.x) + Math.abs(y - p.y) <= 1 && !WORLD.isSolid(m, x, y) && !playerAtTile(msg.map, x, y, p);
      } else {
        // going through a door always works, even if someone stands just inside, so nobody can trap a doorway
        const w = WORLD.warpAt(maps[p.map], p.x, p.y);
        ok = !!w && w.to === msg.map && w.tx === x && w.ty === y;
      }
      if (!ok) { p.conn.send({ t: 'pos', map: p.map, x: p.x, y: p.y, dir: p.dir }); return; }
      p.map = msg.map; p.x = x; p.y = y; p.dir = dir;
      if (msg.run) p.runUntil = now + 300;            // smokers can hear running
      p.sit = null;                                   // walking off a bench stands you up
      if (p.map !== 'campus') p.bike = false;         // YouBikes stay outside
      broadcast({ t: 'move', id: p.id, map: p.map, x, y, dir, run: !!msg.run, bike: !!p.bike, warp: !!msg.warp }, p);
      if (p.patrol) npCatch(p.patrol);
      if (p.cr) crMoved(p.cr, p, now);
      break;
    }
    case 'ride': {                                      // got on or off a YouBike (only outside)
      const on = !!msg.on && p.map === 'campus' && !p.patrol && !p.cr;
      if (on === !!p.bike) return;
      p.bike = on; if (on) p.sit = null;
      broadcast({ t: 'ride', id: p.id, on });
      break;
    }
    case 'sit': {                                       // sat down on the bench next to you, or stood up
      let sit = null;
      if (!msg.off) {
        const x = msg.x | 0, y = msg.y | 0;
        if (WORLD.useAt(maps[p.map], x, y) !== 'bench' || Math.abs(x - p.x) + Math.abs(y - p.y) !== 1 || p.bike) return;
        sit = { x, y };
      }
      if (JSON.stringify(sit) === JSON.stringify(p.sit || null)) return;
      p.sit = sit;
      broadcast({ t: 'sit', id: p.id, sit });
      break;
    }
    case 'look': {                                      // new clothes from the NET app: tell everyone
      if (now - (p.lastLook || 0) < 250) return;
      p.lastLook = now;
      p.look = cleanLook(msg.look);
      broadcast({ t: 'look', id: p.id, look: p.look }, p);
      break;
    }
    case 'turn': {
      if (validDir(msg.dir)) { p.dir = msg.dir; broadcast({ t: 'turn', id: p.id, dir: p.dir }, p); }
      break;
    }
    case 'chat': {
      if (now - p.lastChat < 700) return;
      const text = String(msg.text || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120);
      if (!text) return;
      p.lastChat = now;
      broadcast({ t: 'chat', id: p.id, name: p.name, map: p.map, text });
      break;
    }
    case 'lr_create': {
      if (p.patrol || p.cr) { p.conn.send({ t: 'lr_error', text: 'Finish the game you are playing first.' }); return; }
      if (p.room) leaveRoom(p);
      const game = ['patrol', 'class'].includes(msg.game) ? msg.game : 'lunch';
      const mode = game === 'patrol' ? 'hunt' : game === 'class' ? 'race' : msg.mode === 'shared' ? 'shared' : 'lines';
      const bet = Math.floor(Number(msg.bet));
      if (!(bet >= 1 && bet <= 1000000)) { p.conn.send({ t: 'lr_error', text: 'Set a bet of at least 1 coin.' }); return; }
      if (bet > reportedCoins(msg)) { p.conn.send({ t: 'lr_error', text: 'You can only bet coins you have.' }); return; }
      const room = { code: newCode(), game, mode, bet, players: [p], state: 'waiting', created: now, timer: null };
      rooms.set(room.code, room);
      p.room = room.code;
      p.conn.send(roomInfo(room));
      break;
    }
    case 'lr_peek': {                                   // look at a room before joining it
      const code = String(msg.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      const room = rooms.get(code);
      if (!room) { p.conn.send({ t: 'lr_error', text: 'No room with that code.' }); return; }
      if (room.players.includes(p)) { p.conn.send({ t: 'lr_error', text: 'That is your own room. Send the code to a friend!' }); return; }
      if (room.players.length >= 2 || room.state !== 'waiting') { p.conn.send({ t: 'lr_error', text: 'That room is already full.' }); return; }
      p.conn.send({ t: 'lr_info', code, game: room.game, mode: room.mode, bet: room.bet, host: room.players[0].name });
      break;
    }
    case 'lr_join': {
      const code = String(msg.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      const room = rooms.get(code);
      if (!room) { p.conn.send({ t: 'lr_error', text: 'No room with that code.' }); return; }
      if (room.players.includes(p)) { p.conn.send({ t: 'lr_error', text: 'That is your own room. Send the code to a friend!' }); return; }
      if (room.players.length >= 2 || room.state !== 'waiting') { p.conn.send({ t: 'lr_error', text: 'That room is already full.' }); return; }
      if (reportedCoins(msg) < room.bet) { p.conn.send({ t: 'lr_error', text: 'You need ' + room.bet + ' coins to join this room.', key: 'You need {n} coins to join this room.', vars: { n: room.bet } }); return; }
      if (p.patrol || p.cr) { p.conn.send({ t: 'lr_error', text: 'Finish the game you are playing first.' }); return; }
      if (p.room) leaveRoom(p);
      room.players.push(p); p.room = room.code;
      startMatch(room);
      break;
    }
    case 'lr_serve': {
      const room = rooms.get(p.room);
      if (!room || room.game !== 'lunch' || room.state !== 'playing' || now < room.playAt - 300 || now > room.endAt + 300) return;
      const i = room.players.indexOf(p), n = msg.n | 0;
      if (room.mode === 'lines') {
        if (n !== room.next[i] || !boxMatches(room.orders[n], msg.box)) return;
        room.next[i]++; room.scores[i]++;
        roomSend(room, { t: 'lr_score', scores: room.scores });
      } else {
        if (n !== room.index) { p.conn.send({ t: 'lr_late', n }); return; }   // the other player was faster
        if (!boxMatches(room.orders[n], msg.box)) return;
        room.index++; room.scores[i]++;
        roomSend(room, { t: 'lr_next', index: room.index, by: i, scores: room.scores });
      }
      break;
    }
    case 'lr_rematch': {
      const room = rooms.get(p.room);
      if (!room || room.state !== 'done') return;
      if (reportedCoins(msg) < room.bet) { p.conn.send({ t: 'lr_poor', text: 'You need ' + room.bet + ' coins for a rematch.', key: 'You need {n} coins for a rematch.', vars: { n: room.bet } }); return; }
      room.rematch.add(p);
      if (room.rematch.size === room.players.length && room.players.length === 2) startMatch(room);
      else for (const q of room.players) if (q !== p) q.conn.send({ t: 'lr_rematch', name: p.name });
      break;
    }
    case 'lr_leave': {
      if (p.room) leaveRoom(p);
      break;
    }
    case 'np_solo': {                                   // a night patrol on your own
      if (p.patrol || p.cr) return;
      if (p.room) leaveRoom(p);
      startPatrol({ solo: true, players: [p] });
      break;
    }
    case 'np_quit': {                                   // end a solo patrol early and keep what you caught
      if (p.patrol && p.patrol.solo) finishPatrol(p.patrol);
      break;
    }
    case 'cr_solo': {                                   // a class rush day on your own
      if (p.patrol || p.cr) return;
      if (p.room) leaveRoom(p);
      startClass({ solo: true, players: [p] });
      break;
    }
    case 'cr_quit': {                                   // go home early: keep the classes made so far
      if (p.cr && p.cr.solo) finishClass(p.cr);
      break;
    }
    case 'snake': {                                     // your snake moved (or went away): others on campus see it
      if (msg.off) { if (p.snake) { p.snake = false; broadcast({ t: 'snake', id: p.id, off: true }, p); } return; }
      if (p.map !== 'campus' || now - (p.lastSnake || 0) < 60) return;
      const x = msg.x | 0, y = msg.y | 0, m = maps.campus;
      if (x < 0 || y < 0 || x >= m.w || y >= m.h || WORLD.isSolid(m, x, y)) return;
      p.lastSnake = now; p.snake = true;
      broadcast({ t: 'snake', id: p.id, x, y, dir: validDir(msg.dir) ? msg.dir : 'down' }, p);
      break;
    }
    case 'respawn': {                                   // bitten three times: wake up in the Health Center
      if (p.patrol || p.cr || now - (p.lastRespawn || 0) < 15000) return;
      p.lastRespawn = now;
      if (p.snake) { p.snake = false; broadcast({ t: 'snake', id: p.id, off: true }, p); }
      p.map = 'health'; p.x = -1; p.y = -1;
      [p.x, p.y] = freeTileNear('health', 4, 8, p);    // next to Nurse Lin
      p.dir = 'up'; p.bike = false; p.sit = null;
      p.conn.send({ t: 'pos', map: p.map, x: p.x, y: p.y, dir: p.dir });
      broadcast({ t: 'move', id: p.id, map: p.map, x: p.x, y: p.y, dir: p.dir, warp: true }, p);
      break;
    }
    case 'emote': {
      if (now - p.lastEmote < 600) return;
      const e = String(msg.e);
      // the five emotes, or food:<id> while eating or drinking something from the backpack
      const food = e.startsWith('food:') && WORLD.FOODS.some(f => 'food:' + f.id === e);
      if (!food && !['!', '?', 'heart', 'note', 'drop'].includes(e)) return;
      p.lastEmote = now;
      broadcast({ t: 'emote', id: p.id, e });
      break;
    }
  }
}

// ------------------------------------------------------------------ NPC wandering
setInterval(() => {
  const now = Date.now();
  for (const n of npcs) {
    if (!n.wander) continue;
    const r = Math.random();
    if (r < 0.28) {
      const dirs = Object.keys(WORLD.DIRS);
      const dir = dirs[(Math.random() * 4) | 0];
      const [dx, dy] = WORLD.DIRS[dir];
      const nx = n.x + dx, ny = n.y + dy, m = maps[n.map];
      n.dir = dir;
      if (Math.abs(nx - n.hx) <= n.wander && Math.abs(ny - n.hy) <= n.wander &&
        !WORLD.isSolid(m, nx, ny) && !WORLD.warpAt(m, nx, ny) &&
        !occupiedByNpc(n.map, nx, ny) && !occupiedByPlayer(n.map, nx, ny)) {
        n.x = nx; n.y = ny;
      }
      broadcast({ t: 'npc', id: n.id, x: n.x, y: n.y, dir: n.dir });
    } else if (r < 0.36) {
      n.dir = ['up', 'down', 'left', 'right'][(Math.random() * 4) | 0];
      broadcast({ t: 'npc', id: n.id, x: n.x, y: n.y, dir: n.dir });
    }
  }
}, 750);

// heartbeat: drop silent connections
setInterval(() => {
  const now = Date.now();
  for (const p of players.values()) {
    if (now - p.conn.lastSeen > 60000) p.conn.close();
    else p.conn.ping();
  }
}, 20000);

function shutdown() { process.exit(0); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  NTNU Linkou Days is running!');
  console.log(`  On this computer:   http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  Friends on your Wi-Fi: http://${a.address}:${PORT}`);
  }
  console.log('');
});
