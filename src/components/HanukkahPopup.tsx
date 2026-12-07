import { useEffect, useRef } from 'react';

// מסך קופץ זמני בעמוד הבית: חדר הבריחה וחידון החנוכה. שבוע אחד, פעם ביום לכל דפדפן, ואז נעלם לבד.
const FROM = new Date('2026-12-07T00:00:00');
const TO = new Date('2026-12-14T23:59:59');
const SEEN_KEY = 'hanukkah-popup-day';

const GAMES = [
  { href: '/escape-hanukkah', icon: '🔐', title: 'חדר בריחה: מי העלים את פך השמן?', text: "8 מנעולים ו־40 דקות. משחקים בצוותים, כיתות ג'-ט'.", cta: 'נכנסים לחדר', color: '#ff8a2a' },
  { href: '/hanukkah-quiz', icon: '🕯️', title: 'חידון אור החנוכה', text: 'עונים נכון ומדליקים את שמונת הנרות. לכיתה, לקבוצה או לבד.', cta: 'לחידון', color: '#ffc93c' },
];

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function HanukkahPopup() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const now = new Date();
    if (now < FROM || now > TO) return;
    try {
      if (localStorage.getItem(SEEN_KEY) === today()) return;
    } catch { /* מצב פרטי */ }
    const timer = window.setTimeout(() => dialogRef.current?.showModal(), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  const close = () => dialogRef.current?.close();

  function remember() {
    try { localStorage.setItem(SEEN_KEY, today()); } catch { /* מצב פרטי */ }
  }

  return (
    <dialog
      ref={dialogRef}
      className="hanukkah-popup"
      aria-labelledby="hanukkah-popup-title"
      onClose={remember}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="hanukkah-popup-body">
        <button type="button" className="hanukkah-popup-x" onClick={close} aria-label="סגירה">✕</button>
        <div className="hanukkah-popup-kicker">חנוכה שמח!</div>
        <h2 id="hanukkah-popup-title">שני משחקים חדשים לחג</h2>
        {GAMES.map((g) => (
          // הסגירה לפני המעבר מבטיחה שחזרה אחורה לא תציג שוב את המסך
          <a key={g.href} href={g.href} onClick={close} className="hanukkah-popup-game" style={{ borderColor: g.color }}>
            <span className="hanukkah-popup-icon" aria-hidden="true">{g.icon}</span>
            <span className="hanukkah-popup-text">
              <b>{g.title}</b>
              <span>{g.text}</span>
              <em style={{ background: g.color }}>{g.cta}</em>
            </span>
          </a>
        ))}
        <button type="button" className="hanukkah-popup-later" onClick={close}>אחר כך</button>
      </div>
    </dialog>
  );
}
