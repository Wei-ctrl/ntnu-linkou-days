/* Brightleaf Academy Online - game server.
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
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'players.json');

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
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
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
      else if (op === 0x0 && this.frag) this.frag.push(payload);
      else continue;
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

// ------------------------------------------------------------------ persistence
let saved = {};
try { saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch (e) { saved = {}; }
let saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(saved, null, 1));
    } catch (e) { console.error('save failed', e.message); }
  }, 2000);
}

// ------------------------------------------------------------------ world state
const maps = WORLD.buildAll();
const players = new Map();  // id -> player
let nextId = 1;
const npcs = WORLD.NPCS.map(n => ({
  id: n.id, map: n.map, x: n.x, y: n.y, hx: n.x, hy: n.y, dir: n.dir || 'down',
  wander: n.wander || 0
}));

const GAMES = ['lunchrush'];

function occupiedByNpc(map, x, y) { return npcs.some(n => n.map === map && n.x === x && n.y === y); }
function occupiedByPlayer(map, x, y) {
  for (const p of players.values()) if (p.map === map && p.x === x && p.y === y) return true;
  return false;
}
// ------------------------------------------------------------------ helpers
function broadcast(msg, except) {
  const data = Buffer.from(JSON.stringify(msg));
  for (const p of players.values()) if (p !== except && p.joined) p.conn.frame(0x1, data);
}
function publicPlayer(p) { return { id: p.id, name: p.name, look: p.look, map: p.map, x: p.x, y: p.y, dir: p.dir }; }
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
function persist(p) {
  saved[p.key] = { name: p.name, token: p.token, look: p.look, best: p.best, bag: p.bag, v: WORLD.VERSION, map: p.map, x: p.x, y: p.y, dir: p.dir };
  scheduleSave();
}
function validDir(d) { return d === 'up' || d === 'down' || d === 'left' || d === 'right'; }

// ------------------------------------------------------------------ Lunch Rush multiplayer rooms
// One player creates a room and gets a 4-letter code; a friend joins with it. The server makes the
// orders, checks every served lunch box, keeps score and ends the match.
//   lines:  two counters, two lines. Both players get the same orders in the same sequence.
//   shared: two counters, one line. The first correct box takes that student.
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
  return { t: 'lr_room', code: room.code, mode: room.mode, state: room.state, names: room.players.map(q => q.name) };
}
function startMatch(room) {
  clearTimeout(room.timer);
  const now = Date.now();
  room.state = 'playing';
  room.orders = makeOrders();
  room.scores = [0, 0]; room.next = [0, 0]; room.index = 0;
  room.playAt = now + LR_COUNT_MS; room.endAt = room.playAt + LR_ROUND_MS;
  room.rematch = new Set();
  room.players.forEach((q, i) => q.conn.send({
    t: 'lr_start', code: room.code, mode: room.mode, you: i, names: room.players.map(o => o.name),
    looks: room.players.map(o => o.look), orders: room.orders, startIn: LR_COUNT_MS, duration: LR_ROUND_MS
  }));
  room.timer = setTimeout(() => endMatch(room), room.endAt - now + 400);
}
function endMatch(room) {
  if (room.state !== 'playing') return;
  room.state = 'done';
  const [a, b] = room.scores;
  roomSend(room, { t: 'lr_end', scores: room.scores, winner: a === b ? -1 : (a > b ? 0 : 1) });
}
function leaveRoom(p) {
  const room = rooms.get(p.room);
  p.room = null;
  if (!room) return;
  clearTimeout(room.timer);
  rooms.delete(room.code);
  for (const q of room.players) {
    if (q === p) continue;
    q.room = null;
    q.conn.send({ t: 'lr_left', name: p.name, during: room.state === 'playing' });
  }
}
// rooms nobody joined are dropped after 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.state === 'waiting' && now - room.created > 10 * 60000) {
      room.players.forEach(q => { q.room = null; q.conn.send({ t: 'lr_left', name: '', expired: true }); });
      rooms.delete(room.code);
    }
  }
}, 30000);

// ------------------------------------------------------------------ connections
function onConnection(conn) {
  const p = { id: nextId++, conn, joined: false, lastChat: 0, lastEmote: 0 };
  players.set(p.id, p);
  conn.onclose = () => {
    players.delete(p.id);
    if (p.room) leaveRoom(p);
    if (p.joined) {
      persist(p);
      broadcast({ t: 'leave', id: p.id, name: p.name, online: onlineCount() });
    }
  };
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
    // the same browser joining again (reconnect or a second tab): the newest one wins,
    // and the older one is told so it stops reconnecting
    for (const o of players.values()) {
      if (o !== p && o.joined && o.key === key && o.token === token) { o.conn.send({ t: 'kicked' }); o.conn.close(); }
    }
    // the name belongs to someone else (or is online): pick a free variant
    const taken = k => (saved[k] && saved[k].token && saved[k].token !== token) ||
      [...players.values()].some(o => o !== p && o.joined && o.key === k);
    for (let n = 2; taken(key) && n < 1000; n++) { name = cleanName(msg.name).slice(0, 10) + n; key = name.toLowerCase(); }
    const s = saved[key];
    p.name = name; p.key = key; p.token = token; p.look = cleanLook(msg.look);
    p.best = Object.assign({}, s && s.best);
    p.bag = Array.isArray(s && s.bag) ? s.bag : [];
    const spawn = maps.campus.spawn;
    p.map = 'campus'; p.x = spawn.x; p.y = spawn.y; p.dir = spawn.dir;
    // a position saved on an older version of the campus map is not reused
    if (s && s.v === WORLD.VERSION && maps[s.map] && !WORLD.isSolid(maps[s.map], s.x, s.y) && !WORLD.warpAt(maps[s.map], s.x, s.y)) {
      p.map = s.map; p.x = s.x; p.y = s.y; p.dir = validDir(s.dir) ? s.dir : 'down';
    }
    p.joined = true;
    persist(p);
    p.conn.send({
      t: 'welcome', id: p.id, me: publicPlayer(p), returning: !!s,
      players: [...players.values()].filter(o => o.joined && o !== p).map(publicPlayer),
      npcs: npcs.map(n => ({ id: n.id, x: n.x, y: n.y, dir: n.dir })),
      online: onlineCount(), best: p.best, bag: p.bag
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
      if (msg.map === p.map) {
        ok = Math.abs(x - p.x) + Math.abs(y - p.y) <= 1 && !WORLD.isSolid(m, x, y);
      } else {
        const w = WORLD.warpAt(maps[p.map], p.x, p.y);
        ok = !!w && w.to === msg.map && w.tx === x && w.ty === y;
      }
      if (!ok) { p.conn.send({ t: 'pos', map: p.map, x: p.x, y: p.y, dir: p.dir }); return; }
      p.map = msg.map; p.x = x; p.y = y; p.dir = dir;
      broadcast({ t: 'move', id: p.id, map: p.map, x, y, dir, run: !!msg.run, warp: !!msg.warp }, p);
      if (Math.random() < 0.05) persist(p);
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
      if (p.room) leaveRoom(p);
      const mode = msg.mode === 'shared' ? 'shared' : 'lines';
      const room = { code: newCode(), mode, players: [p], state: 'waiting', created: now, timer: null };
      rooms.set(room.code, room);
      p.room = room.code;
      p.conn.send(roomInfo(room));
      break;
    }
    case 'lr_join': {
      const code = String(msg.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      const room = rooms.get(code);
      if (!room) { p.conn.send({ t: 'lr_error', text: 'No room with that code.' }); return; }
      if (room.players.includes(p)) { p.conn.send({ t: 'lr_error', text: 'That is your own room. Send the code to a friend!' }); return; }
      if (room.players.length >= 2 || room.state !== 'waiting') { p.conn.send({ t: 'lr_error', text: 'That room is already full.' }); return; }
      if (p.room) leaveRoom(p);
      room.players.push(p); p.room = room.code;
      startMatch(room);
      break;
    }
    case 'lr_serve': {
      const room = rooms.get(p.room);
      if (!room || room.state !== 'playing' || now < room.playAt - 300 || now > room.endAt + 300) return;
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
      room.rematch.add(p);
      if (room.rematch.size === room.players.length && room.players.length === 2) startMatch(room);
      else for (const q of room.players) if (q !== p) q.conn.send({ t: 'lr_rematch', name: p.name });
      break;
    }
    case 'lr_leave': {
      if (p.room) leaveRoom(p);
      break;
    }
    case 'game_score': {
      // mini games run in the browser; the server only keeps each player's best score
      const game = String(msg.game);
      if (!GAMES.includes(game)) return;
      const score = Math.floor(Number(msg.score));
      if (!(score >= 0 && score <= 200)) return;
      if (score > (p.best[game] || 0)) { p.best[game] = score; persist(p); }
      p.conn.send({ t: 'game_best', game, best: p.best[game] || 0 });
      break;
    }
    case 'emote': {
      if (now - p.lastEmote < 600) return;
      const e = String(msg.e);
      if (!['!', '?', 'heart', 'note', 'drop'].includes(e)) return;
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

function shutdown() {
  for (const p of players.values()) if (p.joined) persist(p);
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(DATA_FILE, JSON.stringify(saved, null, 1)); } catch (e) { /* ignore */ }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  Brightleaf Academy Online is running!');
  console.log(`  On this computer:   http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  Friends on your Wi-Fi: http://${a.address}:${PORT}`);
  }
  console.log('');
});
