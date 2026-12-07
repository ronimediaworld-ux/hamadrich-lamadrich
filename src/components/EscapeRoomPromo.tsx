import { useState } from 'react';

// קידום עונתי בעמוד הבית: חדר הבריחה לחנוכה. מוצג רק בטווח התאריכים ונעלם לבד.
const FROM = new Date('2026-12-01T00:00:00');
const TO = new Date('2026-12-16T23:59:59');
const URL_PATH = '/escape-hanukkah';

function active(): boolean {
  const now = new Date();
  return now >= FROM && now <= TO;
}

function OilJug() {
  return (
    <svg width="64" height="82" viewBox="0 0 200 240" aria-hidden="true" style={{ flex: 'none' }}>
      <path d="M76 62C76 82 42 96 36 138C30 184 52 218 100 218C148 218 170 184 164 138C158 96 124 82 124 62Z" fill="#ffc93c" />
      <path d="M38 134C70 146 130 146 162 134L164 154C128 168 72 168 36 154Z" fill="#b9692a" />
      <rect x="78" y="40" width="44" height="26" rx="5" fill="#e8a33d" />
      <rect x="70" y="30" width="60" height="14" rx="7" fill="#ffc93c" />
      <rect x="84" y="12" width="32" height="20" rx="6" fill="#b9692a" />
      <path d="M122 50C162 46 176 80 154 108" fill="none" stroke="#e8a33d" strokeWidth="12" strokeLinecap="round" />
      <text x="100" y="201" textAnchor="middle" fontFamily="Rubik, sans-serif" fontWeight="800" fontSize="58" fill="#0d1638">?</text>
    </svg>
  );
}

export function EscapeRoomPromo() {
  const [copied, setCopied] = useState(false);
  if (!active()) return null;

  async function copyLink() {
    const url = `${window.location.origin}${URL_PATH}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('העתיקו את הקישור:', url);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2400);
  }

  return (
    <div className="wrap" style={{ paddingBottom: 18 }}>
      <section
        aria-label="חדר בריחה לחנוכה"
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '18px 26px', background: 'linear-gradient(135deg, #26397f, #0d1638 70%)', color: '#fff6e2', borderRadius: 26, padding: '22px 28px', border: '2.5px solid #ff8a2a', boxShadow: '6px 7px 0 rgba(13,22,56,.22)' }}
      >
        <OilJug />
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#ff8a2a', letterSpacing: 0.4 }}>חדש לחנוכה · חדר בריחה</div>
          <h2 style={{ fontFamily: 'Rubik, sans-serif', fontWeight: 800, fontSize: 'clamp(22px, 3.4vw, 30px)', margin: '2px 0 6px' }}>מי העלים את פך השמן?</h2>
          <p style={{ fontSize: 15, lineHeight: 1.65, color: '#c9d2f2', margin: 0, maxWidth: '58ch' }}>
            שמונה מנעולים, שבעה חשודים ו־40 דקות עד שהנר כבה. משחקים בצוותים, טלפון אחד לכל צוות, לכיתות ג'-ט'.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <a href={URL_PATH} className="btn btn-flame">נכנסים לחדר</a>
          <button type="button" className="btn btn-outline" onClick={copyLink} style={{ background: 'transparent', color: '#fff6e2', borderColor: '#ff8a2a' }} aria-live="polite">
            {copied ? '✓ הקישור הועתק' : 'העתקת קישור להפצה'}
          </button>
        </div>
      </section>
    </div>
  );
}
