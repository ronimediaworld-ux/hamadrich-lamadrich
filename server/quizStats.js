// ספירת השתתפות בחידון אור החנוכה, להצגה בדשבורד הניהול בלבד.
// נשמרים מספרים בלבד (בלי שמות, בלי כתובות IP). "משתתף" = שחקן יחיד, קבוצה במשחק ממכשיר אחד, או טלפון שהצטרף לחדר.

const DAY_DAYS = 14;

// נתוני 1.12 עד 3.12 בערב, ששוחזרו מיומני התעבורה של השרת ומצטרפים לספירה השוטפת.
// opens כאן הוא מספר טעינות העמוד (כולל רענונים), ו-participants הם טלפונים שהצטרפו לחדרים.
const HISTORY = {
  totals: { opens: 241, participants: 78, games: 3, 'online-games': 3, 'online-phones': 78 },
  days: { '2026-12-03': 78 },
};

export function israelDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(d);
}

const hits = new Map(); // ip -> [חותמות זמן]; הגבלה נדיבה, כי כיתה שלמה יכולה לשבת מאחורי אותה כתובת
export function tooMany(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  if (arr.length >= 300) return true;
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return false;
}

export function registerQuizStats(app, { store, requireAdmin }) {
  // כשל בשמירה לא אמור להפריע למשחק, ולכן רק נרשם ביומן
  async function add(counters, participants = 0) {
    try {
      const jobs = Object.entries(counters).map(([field, by]) => store.hincr('quiz-stats', field, by));
      if (participants) jobs.push(store.hincr('quiz-stats', 'participants', participants), store.hincr('quiz-day', israelDate(), participants));
      await Promise.all(jobs);
    } catch (err) {
      console.error('quiz stats failed', err?.message);
    }
  }

  const stats = {
    open: () => add({ opens: 1 }),
    // טלפון נספר כשהוא מצטרף לחדר, גם אם המשחק בסוף לא התחיל
    join: () => add({ 'online-phones': 1 }, 1),
    start(mode, count) {
      if (mode === 'online') return add({ games: 1, 'online-games': 1 });
      if (mode === 'local') return add({ games: 1, 'local-games': 1, 'local-teams': count }, count);
      return add({ games: 1, 'solo-games': 1 }, 1);
    },
    finish: () => add({ finished: 1 }),
  };

  // הדף עצמו מדווח על כניסה, על משחק שהתחיל ועל משחק שהסתיים במכשיר אחד. חדרים מרובי מכשירים נספרים בשרת.
  app.post('/api/quiz/stat', async (req, res) => {
    const { event, teams } = req.body ?? {};
    if (!['open', 'start', 'finish'].includes(event)) return res.status(400).json({ ok: false });
    if (tooMany(req.ip || 'x')) return res.json({ ok: true, counted: false });
    if (event === 'open') await stats.open();
    else if (event === 'finish') await stats.finish();
    else {
      const n = Math.min(12, Math.max(1, Number.parseInt(teams, 10) || 1));
      await stats.start(n === 1 ? 'solo' : 'local', n);
    }
    return res.json({ ok: true, counted: true });
  });

  app.get('/api/admin/quiz-stats', requireAdmin, async (_req, res) => {
    try {
      const [totals, days] = await Promise.all([store.hgetall('quiz-stats'), store.hgetall('quiz-day')]);
      const last14 = [];
      for (let i = DAY_DAYS - 1; i >= 0; i--) {
        const date = israelDate(new Date(Date.now() - i * 86400000));
        last14.push({ date, count: Number(days[date] ?? 0) + (HISTORY.days[date] ?? 0) });
      }
      const out = {};
      for (const k of ['opens', 'participants', 'games', 'finished', 'solo-games', 'local-games', 'local-teams', 'online-games', 'online-phones']) out[k] = Number(totals[k] ?? 0) + (HISTORY.totals[k] ?? 0);
      res.setHeader('Cache-Control', 'no-store');
      const today = israelDate();
      return res.json({ totals: out, today: Number(days[today] ?? 0) + (HISTORY.days[today] ?? 0), last14 });
    } catch {
      return res.status(500).json({ error: 'store_failed' });
    }
  });

  return stats;
}
