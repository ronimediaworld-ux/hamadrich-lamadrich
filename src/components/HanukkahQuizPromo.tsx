import { useState } from 'react';

// קידום עונתי בעמוד הבית: חידון אור החנוכה. מוצג רק בטווח התאריכים ונעלם לבד.
const FROM = new Date('2026-12-01T00:00:00');
const TO = new Date('2026-12-16T23:59:59');
const URL_PATH = '/hanukkah-quiz';

function active(): boolean {
  const now = new Date();
  return now >= FROM && now <= TO;
}

function Candles() {
  return (
    <svg width="92" height="64" viewBox="0 0 92 64" aria-hidden="true" style={{ flex: 'none' }}>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
        const x = 6 + i * 10;
        const shamash = i === 4;
        return (
          <g key={i}>
            <rect x={x} y={shamash ? 20 : 30} width="6" height={shamash ? 26 : 16} rx="1.5" fill="#fff6e2" />
            <path d={`M${x + 3} ${shamash ? 8 : 18}c3 4 5 7 3 10-1 2-5 2-6 0-2-3 1-6 3-10z`} fill="#ffc93c" />
          </g>
        );
      })}
      <rect x="3" y="48" width="86" height="6" rx="3" fill="#ffc93c" />
      <rect x="38" y="54" width="16" height="7" rx="2" fill="#ffc93c" />
    </svg>
  );
}

export function HanukkahQuizPromo() {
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
    <div className="wrap" style={{ paddingBottom: 30 }}>
      <section
        aria-label="חידון אור החנוכה"
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '18px 26px', background: '#0d1638', color: '#fff6e2', borderRadius: 26, padding: '22px 28px', border: '2.5px solid #ffc93c', boxShadow: '6px 7px 0 rgba(13,22,56,.22)' }}
      >
        <Candles />
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#ffc93c', letterSpacing: 0.4 }}>חג חנוכה בפתח</div>
          <h2 style={{ fontFamily: 'Rubik, sans-serif', fontWeight: 800, fontSize: 'clamp(22px, 3.4vw, 30px)', margin: '2px 0 6px' }}>חידון אור החנוכה</h2>
          <p style={{ fontSize: 15, lineHeight: 1.65, color: '#c9d2f2', margin: 0, maxWidth: '58ch' }}>
            משחק אינטראקטיבי לכיתה, לקבוצה או לשחקן יחיד: עונים נכון, מדליקים את שמונת הנרות ומלאים את הקופה בדמי חנוכה.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <a href={URL_PATH} className="btn btn-flame">לשחק עכשיו</a>
          <button type="button" className="btn btn-outline" onClick={copyLink} style={{ background: 'transparent', color: '#fff6e2', borderColor: '#ffc93c' }} aria-live="polite">
            {copied ? '✓ הקישור הועתק' : 'העתקת קישור להפצה'}
          </button>
        </div>
      </section>
    </div>
  );
}
