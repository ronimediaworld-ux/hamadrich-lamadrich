// שני משחקי החנוכה (דפים עצמאיים) בקטגוריית אירועים מיוחדים: נשארים באתר גם אחרי החג.
const GAMES = [
  { href: '/escape-hanukkah', icon: '🔐', title: 'חדר בריחה לחנוכה: מי העלים את פך השמן?', text: "שמונה מנעולים, שבעה חשודים ו־40 דקות עד שהנר כבה. משחקים בצוותים, טלפון אחד לכל צוות, לכיתות ג'-ט'.", cta: 'נכנסים לחדר', color: '#ff8a2a' },
  { href: '/hanukkah-quiz', icon: '🕯️', title: 'חידון אור החנוכה', text: 'עונים נכון ומדליקים את שמונת הנרות. לכיתה, לקבוצה או לבד.', cta: 'לחידון', color: '#ffc93c' },
];

export function HanukkahGamesCards() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 26 }}>
      {GAMES.map((g) => (
        <section key={g.href} className="card" style={{ flex: '1 1 320px', padding: '18px 20px', display: 'flex', gap: 14, alignItems: 'center', border: `1.5px solid ${g.color}` }}>
          <span aria-hidden="true" style={{ fontSize: 38, flex: 'none' }}>{g.icon}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'Rubik, sans-serif', fontWeight: 800, fontSize: 18, marginBottom: 4 }}>{g.title}</div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-soft)', lineHeight: 1.6, marginBottom: 10 }}>{g.text}</div>
            <a href={g.href} className="btn btn-flame">{g.cta}</a>
          </div>
        </section>
      ))}
    </div>
  );
}
