// ספירת כניסות לחדר הבריחה של חנוכה, להצגה בדשבורד הניהול בלבד. נשמרים מספרים בלבד (בלי שמות צוותים, בלי כתובות IP).
import { israelDate, tooMany } from './quizStats.js';

const DAY_DAYS = 14;

// כניסות מ-7.12 בין 16:23 ל-16:47, לפני שהספירה נוספה. שוחזרו מיומני התעבורה של השרת (בקירוב, כולל רענונים).
const HISTORY = { totals: { opens: 30 }, days: { '2026-12-07': 30 } };

export function registerEscapeStats(app, { store, requireAdmin }) {
  app.post('/api/escape/stat', async (req, res) => {
    const { event, level } = req.body ?? {};
    if (!['open', 'start', 'finish'].includes(event)) return res.status(400).json({ ok: false });
    if (tooMany(req.ip || 'x')) return res.json({ ok: true, counted: false });
    const group = level === 'old' ? 'old' : 'young';
    const fields = event === 'open' ? ['opens'] : event === 'start' ? ['starts', `starts-${group}`] : ['finished'];
    try {
      const jobs = fields.map((field) => store.hincr('escape-stats', field, 1));
      if (event === 'open') jobs.push(store.hincr('escape-day', israelDate(), 1));
      await Promise.all(jobs);
    } catch (err) {
      // כשל בשמירה לא אמור להפריע למשחק
      console.error('escape stats failed', err?.message);
    }
    return res.json({ ok: true, counted: true });
  });

  app.get('/api/admin/escape-stats', requireAdmin, async (_req, res) => {
    try {
      const [totals, days] = await Promise.all([store.hgetall('escape-stats'), store.hgetall('escape-day')]);
      const countOn = (date) => Number(days[date] ?? 0) + (HISTORY.days[date] ?? 0);
      const last14 = [];
      for (let i = DAY_DAYS - 1; i >= 0; i--) {
        const date = israelDate(new Date(Date.now() - i * 86400000));
        last14.push({ date, count: countOn(date) });
      }
      const out = {};
      for (const k of ['opens', 'starts', 'finished', 'starts-young', 'starts-old']) out[k] = Number(totals[k] ?? 0) + (HISTORY.totals[k] ?? 0);
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ totals: out, today: countOn(israelDate()), last14 });
    } catch {
      return res.status(500).json({ error: 'store_failed' });
    }
  });
}
