import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SOCIAL } from '../data/social';
import { InstagramIcon, WhatsAppIcon, YouTubeIcon } from './SocialIcons';

// מסך קופץ בדף הבית: הזמנה לקבוצת הוואטסאפ ולשאר הפלטפורמות. מוצג פעם ביום לכל מבקר.
const SEEN_KEY = 'join-popup-day';

const platforms = [
  { key: 'instagram', url: SOCIAL.instagram, label: 'אינסטגרם', icon: <InstagramIcon />, bg: 'var(--magenta-tint)', color: 'var(--magenta-ink)' },
  { key: 'youtube', url: SOCIAL.youtube, label: 'יוטיוב', icon: <YouTubeIcon />, bg: 'var(--sky-tint)', color: 'var(--sky-ink)' },
].filter((p) => p.url);

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function JoinPopup() {
  const [open, setOpen] = useState(false);
  const mainRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    let seen = '';
    try { seen = localStorage.getItem(SEEN_KEY) ?? ''; } catch { /* מצב פרטי */ }
    if (seen === today()) return;
    const t = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    mainRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  function close() {
    setOpen(false);
    try { localStorage.setItem(SEEN_KEY, today()); } catch { /* מצב פרטי */ }
  }

  if (!open) return null;

  // מוצמד ל-body כדי שיופיע במרכז המסך ולא במרכז הדף (לעטיפת הדף יש אנימציה עם transform)
  return createPortal(
    <div onClick={close} style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(45, 42, 62, .55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, overflowY: 'auto' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-title"
        onClick={(e) => e.stopPropagation()}
        className="card"
        style={{ position: 'relative', maxWidth: 420, width: '100%', margin: 'auto', padding: '34px 26px 22px', textAlign: 'center' }}
      >
        <button type="button" onClick={close} aria-label="סגירה" style={{ position: 'absolute', top: 8, left: 10, width: 36, height: 36, border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 20, color: 'var(--ink-soft)' }}>✕</button>
        <h2 id="join-title" style={{ fontSize: 25, fontWeight: 900, lineHeight: 1.3, color: 'var(--ink)', margin: '0 0 8px' }}>בואו להצטרף אלינו 💬</h2>
        <p style={{ fontSize: 15.5, lineHeight: 1.7, color: 'var(--ink-soft)', margin: '0 0 18px' }}>
          קבוצת הוואטסאפ של המדריך למדריך, עם פעולות ועדכונים מהאתר. ואנחנו גם באינסטגרם וביוטיוב.
        </p>
        <a
          ref={mainRef}
          href={SOCIAL.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
          className="btn"
          style={{ display: 'flex', justifyContent: 'center', gap: 10, width: '100%', background: '#1F7A45', color: '#fff', fontSize: 16.5, padding: '13px 18px' }}
        >
          <WhatsAppIcon /> לקבוצת הוואטסאפ
        </a>
        <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
          {platforms.map((p) => (
            <a key={p.key} href={p.url} target="_blank" rel="noopener noreferrer" onClick={close} className="btn" style={{ flex: 1, justifyContent: 'center', gap: 8, background: p.bg, color: p.color, padding: '11px 10px', fontSize: 15 }}>
              {p.icon} {p.label}
            </a>
          ))}
        </div>
        <button type="button" onClick={close} style={{ marginTop: 14, border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 13.5, color: 'var(--ink-soft)', textDecoration: 'underline' }}>אחר כך</button>
      </div>
    </div>,
    document.body,
  );
}
