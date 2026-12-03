// חדרי משחק לחידון החנוכה: מנחה אחד פותח חדר, וכל קבוצה מצטרפת מהמכשיר שלה עם קוד.
// הכול בזיכרון (חדר נמחק אחרי כמה שעות או כשהשרת מתחיל מחדש). התקשורת בזמן אמת היא SSE: השרת דוחף "תמונת מצב" לכל המחוברים.
// התשובה הנכונה נשארת בשרת עד שהשאלה נחשפת, והניקוד מחושב בשרת לפי הזמן שבו הגיעה התשובה.
import crypto from 'node:crypto';

const rooms = new Map();
const MAX_ROOMS = 300;
const MAX_PLAYERS = 40;
const MAX_QUESTIONS = 40;
const TTL_MS = 4 * 60 * 60 * 1000;
const TIER_COINS = { b: 10, m: 15, d: 20 };
const TIER_SECONDS = { b: 25, m: 30, d: 40 };
const COLORS = ['#3fb6ff', '#ff8a2a', '#3ddc84', '#b07cff', '#ff5d73', '#ffc93c', '#2dd4bf', '#ff7ab8', '#a3e635', '#5b7bff', '#f59e0b', '#94a3b8'];

const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
const rid = () => crypto.randomBytes(8).toString('hex');

function newCode() {
  for (let k = 0; k < 50; k++) {
    const c = String(1000 + crypto.randomInt(9000));
    if (!rooms.has(c)) return c;
  }
  return null;
}

function rank(room) {
  return [...room.players.values()].sort((a, b) => b.score - a.score || a.joined - b.joined);
}

function snapshot(room, role, pid) {
  const list = rank(room);
  const total = room.qs.length;
  const q = room.qs[room.i];
  const snap = {
    now: Date.now(),
    code: room.code,
    phase: room.phase,
    settings: room.settings,
    total,
    players: list.map((p, idx) => ({ id: p.id, name: p.name, color: p.color, score: p.score, rank: idx + 1, answered: !!p.answer, gain: room.phase === 'reveal' ? p.last.gain : 0, ok: room.phase === 'reveal' ? p.last.ok : null, streak: p.streak })),
  };
  if (q && (room.phase === 'question' || room.phase === 'reveal')) {
    snap.q = { i: room.i, text: q.q, opts: q.opts, lvl: q.lvl, cat: q.cat, startedAt: room.qStart, endsAt: room.qEnd };
    snap.answeredCount = list.filter((p) => p.answer).length;
  }
  if (q && room.phase === 'reveal') snap.reveal = { correct: q.correct, ex: q.ex, src: q.src, counts: room.counts };
  if (role === 'player') {
    const me = room.players.get(pid);
    if (me) snap.me = { id: me.id, name: me.name, color: me.color, score: me.score, rank: list.indexOf(me) + 1, answer: me.answer ? me.answer.idx : null, last: room.phase === 'reveal' ? me.last : null };
  }
  return snap;
}

function broadcast(room) {
  room.touched = Date.now();
  for (const c of room.clients) {
    try {
      c.res.write(`data: ${JSON.stringify(snapshot(room, c.role, c.pid))}\n\n`);
    } catch {
      room.clients.delete(c);
    }
  }
}

function reveal(room) {
  if (room.phase !== 'question') return;
  clearTimeout(room.timer);
  const q = room.qs[room.i];
  const span = Math.max(1, room.qEnd - room.qStart);
  const counts = [0, 0, 0, 0];
  for (const p of room.players.values()) {
    const ok = !!p.answer && p.answer.idx === q.correct;
    if (p.answer) counts[p.answer.idx]++;
    let gain = 0;
    const notes = [];
    if (ok) {
      gain = TIER_COINS[q.lvl] || 10;
      const speed = Math.max(0, Math.min(5, Math.ceil((5 * (room.qEnd - p.answer.at)) / span)));
      if (speed > 0) { gain += speed; notes.push(`+${speed} מהירות`); }
      p.streak++;
      p.correct++;
      p.best = Math.max(p.best, p.streak);
      if (p.streak >= 3) { gain += 5; notes.push('+5 רצף מכבי'); }
    } else {
      p.streak = 0;
    }
    p.score += gain;
    p.last = { ok, gain, notes, answered: !!p.answer };
  }
  room.counts = counts;
  room.phase = 'reveal';
  broadcast(room);
}

function startQuestion(room) {
  const q = room.qs[room.i];
  room.phase = 'question';
  room.qStart = Date.now();
  room.qEnd = room.qStart + (TIER_SECONDS[q.lvl] || 30) * 1000;
  room.counts = [0, 0, 0, 0];
  for (const p of room.players.values()) p.answer = null;
  clearTimeout(room.timer);
  room.timer = setTimeout(() => reveal(room), room.qEnd - room.qStart + 400);
  broadcast(room);
}

function closeRoom(room) {
  clearTimeout(room.timer);
  for (const c of room.clients) { try { c.res.end(); } catch { /* נסגר */ } }
  rooms.delete(room.code);
}

function getRoom(req, res) {
  const room = rooms.get(String(req.params.code));
  if (!room) { res.status(404).json({ ok: false, error: 'no_room' }); return null; }
  return room;
}

function hostOk(room, key) {
  if (typeof key !== 'string') return false;
  const a = Buffer.from(key);
  const b = Buffer.from(room.hostKey);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function cleanQuestions(list) {
  if (!Array.isArray(list) || list.length < 1 || list.length > MAX_QUESTIONS) return null;
  const out = [];
  for (const it of list) {
    const opts = Array.isArray(it?.opts) ? it.opts.map((o) => str(o, 140)) : [];
    const correct = Number(it?.correct);
    const lvl = ['b', 'm', 'd'].includes(it?.lvl) ? it.lvl : null;
    if (opts.length !== 4 || opts.some((o) => !o) || !Number.isInteger(correct) || correct < 0 || correct > 3 || !lvl || !str(it?.q, 400)) return null;
    out.push({ q: str(it.q, 400), opts, correct, lvl, cat: str(it.cat, 20), ex: str(it.ex, 700), src: str(it.src, 220) });
  }
  return out;
}

const createLog = new Map(); // ip -> [timestamps]

export function registerQuizRoutes(app, { stats } = {}) {
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) if (now - room.touched > TTL_MS) closeRoom(room);
  }, 10 * 60 * 1000).unref();
  setInterval(() => {
    for (const room of rooms.values()) for (const c of room.clients) { try { c.res.write(': ping\n\n'); } catch { room.clients.delete(c); } }
  }, 20000).unref();

  app.post('/api/quiz/rooms', (req, res) => {
    const ip = req.ip || 'x';
    const now = Date.now();
    const recent = (createLog.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
    if (recent.length >= 30) return res.status(429).json({ ok: false, error: 'rate_limited' });
    if (rooms.size >= MAX_ROOMS) return res.status(503).json({ ok: false, error: 'busy' });
    const code = newCode();
    if (!code) return res.status(503).json({ ok: false, error: 'busy' });
    recent.push(now);
    createLog.set(ip, recent);
    const s = req.body?.settings || {};
    const room = {
      code, hostKey: rid(), created: now, touched: now, phase: 'lobby',
      settings: { topic: str(s.topic, 20), lvl: str(s.lvl, 20), label: str(s.label, 80) },
      players: new Map(), qs: [], i: -1, qStart: 0, qEnd: 0, counts: [0, 0, 0, 0], timer: null, clients: new Set(),
    };
    rooms.set(code, room);
    res.json({ ok: true, code, key: room.hostKey });
  });

  app.get('/api/quiz/rooms/:code/exists', (req, res) => {
    const room = rooms.get(String(req.params.code));
    res.json({ ok: !!room, phase: room?.phase || null, players: room?.players.size || 0 });
  });

  app.post('/api/quiz/rooms/:code/join', (req, res) => {
    const room = getRoom(req, res);
    if (!room) return;
    const existing = typeof req.body?.pid === 'string' ? room.players.get(req.body.pid) : null;
    if (existing) return res.json({ ok: true, pid: existing.id });
    if (room.phase !== 'lobby') return res.status(409).json({ ok: false, error: 'started' });
    if (room.players.size >= MAX_PLAYERS) return res.status(409).json({ ok: false, error: 'full' });
    let name = str(req.body?.name, 22);
    if (!name) return res.status(400).json({ ok: false, error: 'name' });
    const taken = new Set([...room.players.values()].map((p) => p.name));
    if (taken.has(name)) { let n = 2; while (taken.has(`${name} ${n}`)) n++; name = `${name} ${n}`; }
    const p = { id: rid(), name, color: COLORS[room.players.size % COLORS.length], score: 0, streak: 0, best: 0, correct: 0, answer: null, joined: Date.now(), last: { ok: null, gain: 0, notes: [], answered: false } };
    room.players.set(p.id, p);
    broadcast(room);
    res.json({ ok: true, pid: p.id });
  });

  app.get('/api/quiz/rooms/:code/events', (req, res) => {
    const room = getRoom(req, res);
    if (!room) return;
    let role = null;
    let pid = null;
    if (hostOk(room, String(req.query.key || ''))) role = 'host';
    else if (room.players.has(String(req.query.pid || ''))) { role = 'player'; pid = String(req.query.pid); }
    if (!role) return res.status(403).json({ ok: false, error: 'forbidden' });
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n');
    const client = { res, role, pid };
    room.clients.add(client);
    res.write(`data: ${JSON.stringify(snapshot(room, role, pid))}\n\n`);
    req.on('close', () => room.clients.delete(client));
  });

  app.post('/api/quiz/rooms/:code/start', (req, res) => {
    const room = getRoom(req, res);
    if (!room) return;
    if (!hostOk(room, req.body?.key)) return res.status(403).json({ ok: false, error: 'forbidden' });
    if (room.phase !== 'lobby') return res.status(409).json({ ok: false, error: 'started' });
    if (room.players.size < 1) return res.status(409).json({ ok: false, error: 'no_players' });
    const qs = cleanQuestions(req.body?.questions);
    if (!qs) return res.status(400).json({ ok: false, error: 'questions' });
    room.qs = qs;
    room.i = 0;
    stats?.start('online', room.players.size);
    startQuestion(room);
    res.json({ ok: true });
  });

  app.post('/api/quiz/rooms/:code/answer', (req, res) => {
    const room = getRoom(req, res);
    if (!room) return;
    const p = room.players.get(String(req.body?.pid || ''));
    if (!p) return res.status(403).json({ ok: false, error: 'forbidden' });
    const idx = Number(req.body?.idx);
    const now = Date.now();
    if (room.phase !== 'question' || now > room.qEnd + 300 || !Number.isInteger(idx) || idx < 0 || idx > 3) return res.json({ ok: false, error: 'closed' });
    if (p.answer) return res.json({ ok: true, already: true });
    p.answer = { idx, at: Math.min(now, room.qEnd) };
    const everyone = [...room.players.values()].every((x) => x.answer);
    if (everyone) { clearTimeout(room.timer); room.timer = setTimeout(() => reveal(room), 700); }
    broadcast(room);
    res.json({ ok: true });
  });

  app.post('/api/quiz/rooms/:code/next', (req, res) => {
    const room = getRoom(req, res);
    if (!room) return;
    if (!hostOk(room, req.body?.key)) return res.status(403).json({ ok: false, error: 'forbidden' });
    if (room.phase === 'question') reveal(room);
    else if (room.phase === 'reveal') {
      if (room.i + 1 >= room.qs.length) { room.phase = 'final'; stats?.finish(); broadcast(room); }
      else { room.i++; startQuestion(room); }
    }
    res.json({ ok: true, phase: room.phase });
  });

  app.post('/api/quiz/rooms/:code/close', (req, res) => {
    const room = rooms.get(String(req.params.code));
    if (room && hostOk(room, req.body?.key)) closeRoom(room);
    res.json({ ok: true });
  });
}
