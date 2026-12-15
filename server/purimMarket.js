// שמירה משותפת למערכת שוק פורים: קבוצה פותחת "קוד", וכל מכשיר שמכיר את הקוד רואה ומעדכן אותו מצב.
// הלקוח שולח פעולות קטנות (סימון משימה, כתיבת שם, הוספת התרמה...) והשרת מחיל אותן אחת אחת, כך ששני מכשירים
// שמעדכנים דברים שונים באותו זמן לא דורסים אחד את השני. אין חשבונות: מי שיש לו הקוד רואה ועורך.
import crypto from 'node:crypto';

const HASH = 'purim-market';
const MAPS = ['done', 'owner', 'notes', 'fields', 'edits', 'hidden'];
const ARRAYS = ['funds', 'custom'];
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DOC_BYTES = 400 * 1024;
const MAX_OPS = 60;
const CODE_RE = /^[a-z0-9]{10,24}$/;
// הקבוצה הראשונה נולדת מקוד "מייסד" שרק רוני מכירה: בקוד עצמו אין שום דבר, רק טביעת האצבע שלו כאן.
// מכאן אפשר ליצור קבוצות נוספות רק מתוך קבוצה קיימת, כך שאף אחד מבחוץ לא יכול לפתוח גישה לעצמו.
const FOUNDING_HASH = '706628f7d200c127d8d8446289131a8edbc5700511bbd0a8879f0478d7c54767';
const isFounding = (code) => crypto.createHash('sha256').update(code).digest('hex') === FOUNDING_HASH;

const emptyState = () => ({ funds: [], done: {}, owner: {}, custom: {}, notes: {}, fields: {}, edits: {}, hidden: {} });

const okKey = (k) => typeof k === 'string' && k.length > 0 && k.length <= 160 && !BAD_KEYS.has(k);
const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : '');

// בודק אם שני מכשירים שולחים יותר מדי בקשות
const hits = new Map();
function tooMany(ip, bucket, max, windowMs) {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  return list.length > max;
}

function sanitizeItem(a, item) {
  if (!item || typeof item !== 'object' || !okKey(item.id)) return null;
  if (a === 'funds') {
    const amount = Number(item.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return null;
    return { id: item.id, amount, source: clean(item.source, 120), method: clean(item.method, 30), date: clean(item.date, 30) };
  }
  return { id: item.id, text: clean(item.text, 600) };
}

// מחיל פעולה אחת על המצב. מחזיר false אם הפעולה לא תקינה.
export function applyOp(state, op) {
  if (!op || typeof op !== 'object') return false;
  if (op.t === 'reset') {
    Object.assign(state, emptyState());
    return true;
  }
  if (op.t === 'clear') {
    if (!['edits', 'hidden'].includes(op.m)) return false;
    state[op.m] = {};
    return true;
  }
  if (op.t === 'set') {
    if (!MAPS.includes(op.m) || !okKey(op.k)) return false;
    const map = (state[op.m] ??= {});
    if (op.v === null) {
      delete map[op.k];
    } else if (typeof op.v === 'boolean') {
      if (op.m === 'done' || op.m === 'hidden') {
        if (op.v) map[op.k] = true; else delete map[op.k];
      } else return false;
    } else if (typeof op.v === 'string') {
      if (op.m === 'done' || op.m === 'hidden') return false;
      map[op.k] = clean(op.v, 6000);
    } else return false;
    return true;
  }
  if (op.t === 'add' || op.t === 'rm') {
    if (!ARRAYS.includes(op.a)) return false;
    let list;
    if (op.a === 'funds') {
      list = state.funds ??= [];
    } else {
      if (!okKey(op.g)) return false;
      state.custom ??= {};
      list = state.custom[op.g] ??= [];
    }
    if (op.t === 'rm') {
      if (!okKey(op.id)) return false;
      const next = list.filter((x) => x.id !== op.id);
      if (op.a === 'funds') state.funds = next; else state.custom[op.g] = next;
      return true;
    }
    const item = sanitizeItem(op.a, op.item);
    if (!item || list.some((x) => x.id === item.id) || list.length >= 400) return false;
    if (op.a === 'funds') state.funds = [item, ...list]; else list.push(item);
    return true;
  }
  return false;
}

function normalizeSeed(seed) {
  const state = emptyState();
  if (!seed || typeof seed !== 'object') return state;
  for (const m of MAPS) {
    const src = seed[m];
    if (!src || typeof src !== 'object') continue;
    for (const [k, v] of Object.entries(src)) {
      if (!okKey(k)) continue;
      applyOp(state, { t: 'set', m, k, v: m === 'done' || m === 'hidden' ? !!v : typeof v === 'string' ? v : null });
    }
  }
  for (const f of [...(Array.isArray(seed.funds) ? seed.funds : [])].reverse()) applyOp(state, { t: 'add', a: 'funds', item: f });
  if (seed.custom && typeof seed.custom === 'object') {
    for (const [g, list] of Object.entries(seed.custom)) {
      if (!okKey(g) || !Array.isArray(list)) continue;
      for (const item of list) applyOp(state, { t: 'add', a: 'custom', g, item });
    }
  }
  return state;
}

export function registerPurimMarketRoutes(app, { store }) {
  const locks = new Map();
  // כל שינוי באותו קוד מתבצע בתור, כדי שקריאה-שינוי-כתיבה לא ידרסו אחד את השני
  const withLock = (code, fn) => {
    const prev = locks.get(code) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    locks.set(code, run.catch(() => {}));
    return run;
  };
  const read = async (code) => {
    const raw = await store.hget(HASH, code);
    if (raw) return JSON.parse(raw);
    if (isFounding(code)) {
      const doc = { v: 1, state: emptyState() };
      await store.hset(HASH, code, JSON.stringify(doc));
      return doc;
    }
    return null;
  };

  app.post('/api/purim/new', async (req, res) => {
    if (tooMany(req.ip || 'x', 'new', 12, 60 * 60 * 1000)) return res.status(429).json({ ok: false });
    try {
      const from = String(req.body?.from ?? '').toLowerCase();
      if (!CODE_RE.test(from) || !(await read(from))) return res.status(403).json({ ok: false });
      const code = crypto.randomBytes(8).toString('hex').slice(0, 12);
      const doc = { v: 1, state: normalizeSeed(req.body?.state) };
      await store.hset(HASH, code, JSON.stringify(doc));
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ ok: true, code, v: doc.v });
    } catch (err) {
      console.error('purim new failed', err?.message);
      return res.status(500).json({ ok: false });
    }
  });

  app.get('/api/purim/:code', async (req, res) => {
    const { code } = req.params;
    if (!CODE_RE.test(code)) return res.status(404).json({ ok: false });
    if (tooMany(req.ip || 'x', 'get', 240, 60 * 1000)) return res.status(429).json({ ok: false });
    try {
      const doc = await read(code);
      res.setHeader('Cache-Control', 'no-store');
      if (!doc) return res.status(404).json({ ok: false });
      if (Number(req.query.since) === doc.v) return res.json({ ok: true, v: doc.v, same: true });
      return res.json({ ok: true, v: doc.v, state: doc.state });
    } catch {
      return res.status(500).json({ ok: false });
    }
  });

  app.post('/api/purim/:code/ops', async (req, res) => {
    const { code } = req.params;
    if (!CODE_RE.test(code)) return res.status(404).json({ ok: false });
    if (tooMany(req.ip || 'x', 'ops', 240, 60 * 1000)) return res.status(429).json({ ok: false });
    const ops = Array.isArray(req.body?.ops) ? req.body.ops.slice(0, MAX_OPS) : [];
    try {
      const out = await withLock(code, async () => {
        const doc = await read(code);
        if (!doc) return null;
        for (const op of ops) applyOp(doc.state, op);
        doc.v += 1;
        const json = JSON.stringify(doc);
        if (json.length > MAX_DOC_BYTES) return { tooBig: true };
        await store.hset(HASH, code, json);
        return { v: doc.v, state: doc.state };
      });
      res.setHeader('Cache-Control', 'no-store');
      if (!out) return res.status(404).json({ ok: false });
      if (out.tooBig) return res.status(413).json({ ok: false });
      return res.json({ ok: true, ...out });
    } catch (err) {
      console.error('purim ops failed', err?.message);
      return res.status(500).json({ ok: false });
    }
  });
}
