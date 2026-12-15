import { lazy, Suspense, useEffect, useState } from 'react';
import { useDocumentTitle } from '../lib/useDocumentTitle';

// מערכת שוק פורים פתוחה רק למי שקיבל הרשאה: קוד קבוצה (בקישור או בהקלדה) שהשרת מזהה.
// עמוד המערכת נטען רק אחרי שהקוד אושר.
const PurimMarket = lazy(() => import('./PurimMarket').then((m) => ({ default: m.PurimMarket })));
const CODE_KEY = 'purim-market-code';
const CODE_RE = /^[a-z0-9]{10,24}$/;

async function check(code: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/purim/${code}`, { cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}

function extractCode(raw: string): string {
  const v = raw.trim().toLowerCase();
  return (v.match(/code=([a-z0-9]+)/)?.[1] ?? v).replace(/[^a-z0-9]/g, '');
}

export function PurimGate() {
  useDocumentTitle('מערכת שוק פורים');
  const [state, setState] = useState<'checking' | 'locked' | 'open'>('checking');
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const created = !meta;
    if (!meta) { meta = document.createElement('meta'); meta.name = 'robots'; document.head.appendChild(meta); }
    const prev = meta.content;
    meta.content = 'noindex, nofollow';
    return () => { if (created) meta?.remove(); else if (meta) meta.content = prev; };
  }, []);

  useEffect(() => {
    const fromUrl = extractCode(new URLSearchParams(window.location.search).get('code') ?? '');
    const stored = (() => { try { return localStorage.getItem(CODE_KEY) ?? ''; } catch { return ''; } })();
    const code = CODE_RE.test(fromUrl) ? fromUrl : CODE_RE.test(stored) ? stored : '';
    if (!code) { setState('locked'); return; }
    void check(code).then((ok) => {
      if (ok) { try { localStorage.setItem(CODE_KEY, code); } catch { /* אחסון חסום */ } setState('open'); }
      else { try { localStorage.removeItem(CODE_KEY); } catch { /* אחסון חסום */ } setState('locked'); }
    });
  }, []);

  async function enter() {
    const code = extractCode(input);
    if (!CODE_RE.test(code)) { setMsg('הקוד לא נראה תקין. העתיקו את כל הקישור או הקוד כמו שקיבלתם.'); return; }
    setMsg('בודקים...');
    if (await check(code)) {
      try { localStorage.setItem(CODE_KEY, code); } catch { /* אחסון חסום */ }
      setState('open');
    } else {
      setMsg('הקוד לא נמצא, או שאין חיבור כרגע.');
    }
  }

  if (state === 'open') {
    return <Suspense fallback={<div className="wrap" style={{ padding: '60px 0', textAlign: 'center' }}>טוענים...</div>}><PurimMarket /></Suspense>;
  }
  if (state === 'checking') return <div className="wrap" style={{ padding: '60px 0', textAlign: 'center' }}>בודקים הרשאה...</div>;

  return (
    <div className="wrap" style={{ paddingTop: 50, paddingBottom: 80, maxWidth: 520, textAlign: 'center' }}>
      <div aria-hidden="true" style={{ fontSize: 54 }}>🔒</div>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: '8px 0 10px' }}>מערכת שוק פורים</h1>
      <p style={{ color: 'var(--ink-soft)', lineHeight: 1.8, marginBottom: 20 }}>
        המערכת פתוחה כרגע רק למי שקיבל הרשאה. אם קיבלתם קישור, פתחו אותו. אם קיבלתם קוד, הדביקו אותו כאן.
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void enter(); }} dir="ltr"
          placeholder="קוד או קישור" aria-label="קוד גישה" style={{ flex: 1, padding: '10px 14px', borderRadius: 12, border: '1.5px solid var(--stroke)', font: '15px Heebo, sans-serif' }} />
        <button className="btn btn-flame" onClick={enter}>כניסה</button>
      </div>
      {msg && <p style={{ marginTop: 12, color: 'var(--flame-ink)', fontSize: 14 }}>{msg}</p>}
    </div>
  );
}
