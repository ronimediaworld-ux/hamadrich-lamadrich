import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CopyButton } from '../components/CopyButton';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import {
  dont, escalate, evidenceLabel, layers, methods, quickSituations, sources, talkTemplate,
  type Evidence, type Method,
} from '../data/disciplineGuide';

const BADGE: Record<Evidence, { bg: string; fg: string }> = {
  strong: { bg: 'var(--lime-tint)', fg: 'var(--lime-ink)' },
  moderate: { bg: 'var(--sky-tint)', fg: 'var(--sky-ink)' },
  practice: { bg: 'var(--yellow-tint)', fg: 'var(--ink)' },
  promising: { bg: 'var(--lilac-tint)', fg: 'var(--ink)' },
};

function methodText(m: Method): string {
  return [m.title, '', m.what, '', ...m.how.map((h) => `• ${h}`), m.say ? `\nדוגמת ניסוח: ${m.say}` : ''].join('\n').trim();
}

function MethodCard({ m, n, open, onToggle }: { m: Method; n: number; open: boolean; onToggle: () => void }) {
  const b = BADGE[m.badge];
  return (
    <article id={`m-${m.id}`} className="card" style={{ padding: 22, scrollMarginTop: 90 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-faint)', marginBottom: 2 }}>שיטה {n}</div>
          <h3 style={{ fontSize: 19, fontWeight: 800, margin: 0 }}>{m.title}</h3>
        </div>
        <CopyButton variant="mini" text={methodText(m)} />
      </div>
      <div style={{ margin: '10px 0' }}>
        <span title={evidenceLabel[m.badge].hint} style={{ background: b.bg, color: b.fg, borderRadius: 999, padding: '3px 12px', fontSize: 12.5, fontWeight: 700 }}>
          {evidenceLabel[m.badge].text}
        </span>
      </div>
      <p style={{ margin: '0 0 12px', fontSize: 15, lineHeight: 1.75 }}>{m.what}</p>
      <div style={{ fontWeight: 800, fontSize: 13, color: 'var(--lime-ink)', marginBottom: 6 }}>איך עושים</div>
      <ul style={{ margin: 0, paddingInlineStart: 20, fontSize: 14.5, lineHeight: 1.75, color: 'var(--ink-soft)' }}>
        {m.how.map((h, i) => <li key={i} style={{ marginBottom: 4 }}>{h}</li>)}
      </ul>
      {m.say && (
        <div style={{ marginTop: 14, padding: '10px 14px', borderRadius: 10, background: 'var(--flame-tint)', color: 'var(--flame-ink)', fontSize: 14.5, lineHeight: 1.7 }}>
          <b>דוגמת ניסוח: </b>{m.say}
        </div>
      )}
      {m.note && <p style={{ margin: '12px 0 0', fontSize: 13.5, color: 'var(--ink-soft)', lineHeight: 1.7 }}><b>שימו לב: </b>{m.note}</p>}
      <button className="pm-mini" style={{ marginTop: 12 }} onClick={onToggle} aria-expanded={open}>
        {open ? 'הסתרת המקור' : 'על מה זה מבוסס'}
      </button>
      {open && <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.7 }}>{m.source}</p>}
    </article>
  );
}

export function DisciplineGuide() {
  useDocumentTitle('משמעת בקבוצה: השיטות שעובדות');
  const [openSrc, setOpenSrc] = useState<string | null>(null);
  const numbered = methods.map((m, i) => ({ m, n: i + 1 }));

  return (
    <div className="wrap" style={{ paddingTop: 30, paddingBottom: 80, maxWidth: 820 }}>
      <Link to="/category/tools" style={{ fontSize: 14, color: 'var(--ink-soft)' }}>← סיטואציות בהדרכה</Link>
      <h1 style={{ fontSize: 'clamp(28px, 5vw, 40px)', fontWeight: 800, margin: '10px 0 8px' }}>איך מתמודדים עם בעיות משמעת בקבוצה</h1>
      <p style={{ fontSize: 17, lineHeight: 1.8, color: 'var(--ink-soft)', marginBottom: 16 }}>
        אוסף של השיטות שנמצאו הכי יעילות, עם מה לעשות, מה להגיד ומה לא. הסדר הוא לפי הזמן: לפני שמשהו קורה, ברגע עצמו, ואחרי.
      </p>

      <div className="card" style={{ padding: '16px 20px', marginBottom: 22, borderInlineStart: '5px solid var(--yellow)' }}>
        <b>לפני שמתחילים: כמה אפשר לסמוך על זה?</b>
        <p style={{ margin: '8px 0 0', fontSize: 14.5, lineHeight: 1.75 }}>
          רוב המחקר על ניהול התנהגות נעשה בבתי ספר, ובחלקו בגיל צעיר יותר. לא מצאנו מחקר שבדק במיוחד תנועות נוער. לכן סימנו ליד כל שיטה כמה חזקות הראיות, ומה מגיע מניסיון מעשי של מדריכים. הדוגמאות לניסוח הן הצעות שלנו, ולא ציטוטים.
        </p>
      </div>

      <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px' }}>בשורה אחת</h2>
      <p style={{ fontSize: 16, lineHeight: 1.8, margin: '0 0 22px' }}>
        <b>קשר קודם, מניעה לפני תגובה, תיקון בשקט, ותוצאה הגיונית שמוסכמת מראש.</b> רוב הבעיות נפתרות לפני שהן מתחילות, ומה שלא נפתר, נפתר בשיחה אחרי הפעולה ולא באמצע.
      </p>

      <nav aria-label="קפיצה בעמוד" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 28 }}>
        <a className="btn btn-outline" href="#quick">מצב קונקרטי, מה עושים</a>
        {layers.map((l) => <a key={l.id} className="btn btn-outline" href={`#layer-${l.id}`}>{l.title}</a>)}
        <a className="btn btn-outline" href="#dont">מה לא עושים</a>
        <a className="btn btn-outline" href="#escalate">מתי לא מטפלים לבד</a>
      </nav>

      <section id="quick" style={{ marginBottom: 40, scrollMarginTop: 90 }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 6px' }}>מצב קונקרטי: מה עושים עכשיו</h2>
        <p style={{ color: 'var(--ink-soft)', margin: '0 0 14px' }}>בחרו את המצב הדומה לשלכם, ולחצו לשיטה המלאה.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
          {quickSituations.map((q) => (
            <div key={q.problem} className="card" style={{ padding: 18 }}>
              <h3 style={{ fontSize: 16.5, fontWeight: 800, margin: '0 0 8px' }}>{q.problem}</h3>
              <ol style={{ margin: 0, paddingInlineStart: 20, fontSize: 14.5, lineHeight: 1.75 }}>
                {q.steps.map((s, i) => <li key={i} style={{ marginBottom: 3 }}>{s}</li>)}
              </ol>
              <a href={`#m-${q.go}`} style={{ display: 'inline-block', marginTop: 8, fontSize: 13.5, fontWeight: 700 }}>לשיטה המלאה ←</a>
            </div>
          ))}
        </div>
      </section>

      {layers.map((l) => (
        <section key={l.id} id={`layer-${l.id}`} style={{ marginBottom: 40, scrollMarginTop: 90 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 4px' }}>{l.title}</h2>
          <p style={{ color: 'var(--ink-soft)', margin: '0 0 14px' }}>{l.blurb}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {numbered.filter((x) => x.m.layer === l.id).map(({ m, n }) => (
              <MethodCard key={m.id} m={m} n={n} open={openSrc === m.id} onToggle={() => setOpenSrc(openSrc === m.id ? null : m.id)} />
            ))}
          </div>
          {l.id === 'after' && (
            <div className="card" style={{ padding: 20, marginTop: 16 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 8px' }}>מבנה לשיחה אישית (5 דקות)</h3>
              <ol style={{ margin: 0, paddingInlineStart: 20, fontSize: 14.5, lineHeight: 1.8 }}>
                {talkTemplate.map((s, i) => <li key={i} style={{ marginBottom: 3 }}>{s}</li>)}
              </ol>
              <div style={{ marginTop: 10 }}><CopyButton variant="mini" text={talkTemplate.map((s, i) => `${i + 1}. ${s}`).join('\n')} /></div>
            </div>
          )}
        </section>
      ))}

      <section id="dont" style={{ marginBottom: 40, scrollMarginTop: 90 }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 12px' }}>מה לא עושים</h2>
        <div className="card" style={{ padding: 20, borderInlineStart: '5px solid var(--magenta)' }}>
          <ul style={{ margin: 0, paddingInlineStart: 20, fontSize: 15, lineHeight: 1.9 }}>
            {dont.map((d, i) => <li key={i}>{d}</li>)}
          </ul>
        </div>
      </section>

      <section id="escalate" style={{ marginBottom: 40, scrollMarginTop: 90 }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 6px' }}>מתי לא מטפלים לבד</h2>
        <p style={{ color: 'var(--ink-soft)', margin: '0 0 12px' }}>במקרים האלה לא מנסים לפתור לבד: מעבירים לרכז או לראש הסניף לפי נוהל התנועה, ואם צריך, מערבים הורים.</p>
        <div className="card" style={{ padding: 20, borderInlineStart: '5px solid var(--flame)' }}>
          <ul style={{ margin: 0, paddingInlineStart: 20, fontSize: 15, lineHeight: 1.9 }}>
            {escalate.map((d, i) => <li key={i}>{d}</li>)}
          </ul>
        </div>
      </section>

      <section id="sources" style={{ scrollMarginTop: 90 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 10px' }}>מקורות</h2>
        <ul style={{ margin: 0, paddingInlineStart: 20, fontSize: 14.5, lineHeight: 1.8 }}>
          {sources.map((s) => (
            <li key={s.url} style={{ marginBottom: 8 }}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a>
              <div style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{s.note}</div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
