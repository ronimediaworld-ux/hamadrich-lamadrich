import { createContext, useContext, useEffect, useState, type CSSProperties, type ElementType, type ReactNode } from 'react';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { usePurimSync } from '../lib/usePurimSync';
import type { Donation, State } from '../lib/purimOps';
import {
  committees, equipment, guideDuties, kickoffAfter, kickoffBefore, kickoffPoints,
  meaningActivity, prizes, raffleSystem, shoppingMain, shoppingSweets, stations, fundMessageTemplate, sponsorTemplate, suppliers, vouchers, type Committee,
} from '../data/purimMarket';

// מערכת שוק פורים: כל ועדה עם משימות שמסמנים, אחראי לכל משימה, והוספת משימות משלכם.
// מצב עריכה: אפשר לשנות כל טקסט, להסתיר פריטים ולהחזיר אותם. הכול נשמר במכשיר הזה (localStorage), בלי חשבון.
const shareUrl = (code: string) => `${window.location.origin}/purim-market?code=${code}`;

interface Api {
  s: State;
  edit: boolean;
  tx: (k: string, def: string) => string;
  setTx: (k: string, v: string) => void;
  restoreTx: (k: string) => void;
  isHidden: (k: string) => boolean;
  setHidden: (k: string, v: boolean) => void;
  toggle: (id: string) => void;
  setOwner: (id: string, v: string) => void;
  addCustom: (group: string, text: string) => void;
  removeCustom: (group: string, id: string) => void;
  setNote: (k: string, v: string) => void;
  setField: (k: string, v: string) => void;
  addFund: (d: Omit<Donation, 'id'>) => void;
  removeFund: (id: string) => void;
}
const Ctx = createContext<Api | null>(null);
const useApi = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('PurimMarket context missing');
  return v;
};

const TAB_IDS = ['home', 'guides', 'kickoff', ...committees.map((c) => c.id), 'equipment', 'stations', 'shifts', 'shopping', 'suppliers', 'prizes', 'meaning'];

function visibleTaskIds(c: Committee, s: State) {
  return [
    ...c.tasks.map((_, i) => `${c.id}:${i}`).filter((id) => !s.hidden[id]),
    ...(s.custom[c.id] ?? []).map((t) => t.id),
  ];
}

// טקסט שאפשר לערוך: במצב רגיל מציג, במצב עריכה הופך לשדה.
function Txt({ k, def, multi, as, className, style }: { k: string; def: string; multi?: boolean; as?: ElementType; className?: string; style?: CSSProperties }) {
  const { edit, tx, setTx, restoreTx, s } = useApi();
  const val = tx(k, def);
  const Tag = as ?? 'span';
  if (!edit) return <Tag className={className} style={style}>{val}</Tag>;
  const edited = s.edits[k] !== undefined;
  const props = {
    className: 'pm-edit', value: val, 'aria-label': 'עריכת טקסט',
    onChange: (e: { target: { value: string } }) => setTx(k, e.target.value),
  };
  return (
    <span className="pm-editwrap" style={{ flex: 1 }}>
      {multi ? <textarea rows={Math.min(8, Math.max(2, Math.ceil(val.length / 38)))} {...props} /> : <input {...props} />}
      {edited && <button className="pm-mini" title="שחזור הטקסט המקורי" onClick={() => restoreTx(k)}>↺</button>}
    </span>
  );
}

// כפתור הסתרה והחזרה של פריט מובנה (רק במצב עריכה).
function HideBtn({ k }: { k: string }) {
  const { edit, isHidden, setHidden } = useApi();
  if (!edit) return null;
  return isHidden(k)
    ? <button className="pm-mini" onClick={() => setHidden(k, false)}>↺ החזרה</button>
    : <button className="pm-mini" onClick={() => setHidden(k, true)}>✕ הסתרה</button>;
}

export function PurimMarket() {
  useDocumentTitle('מערכת שוק פורים');
  const { s, dispatch, code, status, createGroup, leaveShare } = usePurimSync();
  const [edit, setEdit] = useState(false);
  const [tab, setTab] = useState(() => {
    const h = window.location.hash.replace('#', '');
    return TAB_IDS.includes(h) ? h : 'home';
  });

  useEffect(() => {
    const onHash = () => { const h = window.location.hash.replace('#', ''); if (TAB_IDS.includes(h)) setTab(h); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => { window.history.replaceState(null, '', `#${tab}`); window.scrollTo({ top: 0 }); }, [tab]);

  const api: Api = {
    s, edit,
    tx: (k, def) => s.edits[k] ?? def,
    setTx: (k, v) => dispatch({ t: 'set', m: 'edits', k, v }),
    restoreTx: (k) => dispatch({ t: 'set', m: 'edits', k, v: null }),
    isHidden: (k) => !!s.hidden[k],
    setHidden: (k, v) => dispatch({ t: 'set', m: 'hidden', k, v: v ? true : null }),
    toggle: (id) => dispatch({ t: 'set', m: 'done', k: id, v: s.done[id] ? null : true }),
    setOwner: (id, v) => dispatch({ t: 'set', m: 'owner', k: id, v }),
    addCustom: (group, text) => {
      if (!text.trim()) return;
      dispatch({ t: 'add', a: 'custom', g: group, item: { id: `${group}:c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, text: text.trim() } });
    },
    removeCustom: (group, id) => dispatch({ t: 'rm', a: 'custom', g: group, id }),
    setNote: (k, v) => dispatch({ t: 'set', m: 'notes', k, v }),
    setField: (k, v) => dispatch({ t: 'set', m: 'fields', k, v }),
    addFund: (d) => dispatch({ t: 'add', a: 'funds', item: { ...d, id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}` } }),
    removeFund: (id) => dispatch({ t: 'rm', a: 'funds', id }),
  };
  const { tx } = api;

  const progress = (c: Committee) => {
    const ids = visibleTaskIds(c, s);
    return { done: ids.filter((id) => s.done[id]).length, total: ids.length };
  };
  const all = committees.map(progress);
  const totalDone = all.reduce((a, b) => a + b.done, 0);
  const totalAll = all.reduce((a, b) => a + b.total, 0);
  const marketDate = s.fields.marketDate ?? '';
  const days = (() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(marketDate)) return null;
    const [y, m, d] = marketDate.split('-').map(Number);
    const target = new Date(y, m - 1, d).getTime();
    const now = new Date();
    return Math.round((target - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  })();
  const raised = (s.funds ?? []).reduce((a, f) => a + f.amount, 0);
  const target = Number(s.fields.fundTarget) || 0;

  function reset() {
    const where = code ? 'לכל הקבוצה' : 'במכשיר הזה';
    if (window.confirm(`למחוק ${where} את כל הסימונים, השמות, העריכות והמשימות שהוספתם?`)) dispatch({ t: 'reset' });
  }
  function restoreOriginals() {
    if (window.confirm('להחזיר את כל הטקסטים המקוריים ואת הפריטים שהוסתרו? הסימונים והמשימות שהוספתם יישארו.')) {
      dispatch({ t: 'clear', m: 'edits' });
      dispatch({ t: 'clear', m: 'hidden' });
    }
  }

  const committee = committees.find((c) => c.id === tab);
  const tabs = [
    { id: 'home', label: 'סקירה' },
    { id: 'guides', label: 'למדריכים' },
    { id: 'kickoff', label: 'פעולת חשיפה' },
    ...committees.map((c) => ({ id: c.id, label: tx(`${c.id}:name`, c.name) })),
    { id: 'equipment', label: 'ציוד' },
    { id: 'stations', label: 'תחנות' },
    { id: 'shifts', label: 'משמרות' },
    { id: 'shopping', label: 'רשימת קניות' },
    { id: 'suppliers', label: 'ספקים' },
    { id: 'prizes', label: 'פרסים ושוברים' },
    { id: 'meaning', label: 'פעולה: משמעות' },
  ];

  return (
    <Ctx.Provider value={api}>
    <div className="wrap" style={{ paddingTop: 26, paddingBottom: 80, maxWidth: 1040 }}>
      <style>{`
        .pm-tabs { display:flex; gap:8px; overflow-x:auto; padding:4px 2px 10px; margin-bottom:18px; position:sticky; top:0; background:var(--bg); z-index:5; }
        .pm-tab { flex:none; border:1.5px solid var(--stroke); background:var(--paper); color:var(--ink); border-radius:999px; padding:8px 16px; font:700 14px Rubik,sans-serif; cursor:pointer; }
        .pm-tab[aria-current="true"] { background:var(--ink); color:#fff; border-color:var(--ink); }
        .pm-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(210px,1fr)); gap:14px; }
        .pm-tile { position:relative; display:flex; flex-direction:column; gap:10px; min-height:170px; padding:14px; border-radius:16px; border:2px solid var(--tile-c); background:var(--tile-t); transition:background .2s, opacity .2s; }
        .pm-tile.is-done { background:#EEF6F0; border-color:#9CC8A8; }
        .pm-tile.is-done .pm-text { text-decoration:line-through; color:var(--ink-faint); }
        .pm-toggle { all:unset; cursor:pointer; display:flex; gap:10px; align-items:flex-start; flex:1; }
        .pm-toggle:focus-visible { outline:3px solid var(--ink); outline-offset:3px; border-radius:8px; }
        .pm-num { flex:none; width:26px; height:26px; border-radius:50%; background:var(--tile-c); color:#fff; font:800 13px Rubik,sans-serif; display:flex; align-items:center; justify-content:center; }
        .pm-box { flex:none; margin-inline-start:auto; width:26px; height:26px; border-radius:8px; border:2px solid var(--ink-faint); background:#fff; display:flex; align-items:center; justify-content:center; font-size:16px; color:#fff; }
        .is-done .pm-box { background:#3E8E5A; border-color:#3E8E5A; }
        .pm-text { font:600 15px/1.5 Heebo,sans-serif; }
        .pm-input { width:100%; border:1.5px dashed var(--line-strong); background:rgba(255,255,255,.7); border-radius:10px; padding:6px 10px; font:14px Heebo,sans-serif; }
        .pm-add { border:2px dashed var(--line-strong); background:transparent; justify-content:center; align-items:center; text-align:center; }
        .pm-row { display:flex; gap:12px; align-items:flex-start; padding:11px 14px; border-radius:12px; border:1.5px solid var(--stroke); background:var(--paper); cursor:pointer; }
        .pm-row input[type=checkbox] { margin-top:5px; width:19px; height:19px; accent-color:var(--flame-deep); flex:none; }
        .pm-row.is-done span { text-decoration:line-through; color:var(--ink-faint); }
        .pm-chip { background:var(--magenta-tint); color:var(--magenta-ink); border-radius:999px; padding:4px 12px; font:700 13px Rubik,sans-serif; }
        .pm-h2 { font:800 20px Rubik,sans-serif; margin:26px 0 10px; }
        .pm-edit { width:100%; border:1.5px solid var(--flame); background:#fff; border-radius:8px; padding:5px 8px; font:inherit; color:var(--ink); }
        .pm-editwrap { display:inline-flex; gap:4px; align-items:flex-start; width:100%; }
        .pm-mini { all:unset; cursor:pointer; flex:none; font:700 12.5px Rubik,sans-serif; color:var(--ink-faint); text-decoration:underline; padding:2px 4px; }
        .is-hidden { opacity:.45; }
        .pm-editbar { display:flex; gap:10px; flex-wrap:wrap; align-items:center; background:var(--flame-tint); border:1.5px solid var(--flame); border-radius:14px; padding:10px 14px; margin-bottom:14px; font-size:14.5px; }
        @media print { .pm-tabs, .pm-noprint { display:none !important; } .pm-tile { break-inside:avoid; } }
      `}</style>

      <h1 style={{ fontSize: 30, fontWeight: 800, marginBottom: 6 }}>מערכת שוק פורים</h1>
      <Txt as="p" multi k="intro" style={{ color: 'var(--ink-soft)', fontSize: 15, marginBottom: 16, maxWidth: 700 }}
        def="שוק פורים הוא לרוב פרויקט של כיתה ט בסניף, ומדריכי הקבוצה מלווים. בכל ועדה מסמנים מה כבר נעשה, כותבים מי אחראי על כל משימה, ומוסיפים משימות משלכם. הכול נשמר במכשיר, ואפשר לשתף את אותו מצב בין כל מי שבקבוצה (הכפתור למטה)." />

      <div className="pm-noprint" style={{ marginBottom: 12 }}>
        {edit ? (
          <div className="pm-editbar">
            <strong>מצב עריכה:</strong>
            <span>משנים כל טקסט, מסתירים פריטים (✕) ומחזירים (↺).</span>
            <button className="btn btn-outline" onClick={restoreOriginals}>שחזור כל המקור</button>
            <button className="btn btn-flame" onClick={() => setEdit(false)}>סיום עריכה</button>
          </div>
        ) : (
          <button className="btn btn-outline" onClick={() => setEdit(true)}>✏️ מצב עריכה</button>
        )}
      </div>

      {days !== null && (
        <div style={{ marginBottom: 12 }}>
          <span className="pm-chip" style={{ fontSize: 15, padding: '6px 16px', background: days < 0 ? 'var(--line)' : 'var(--flame-tint)', color: days < 0 ? 'var(--ink-soft)' : 'var(--flame-ink)' }}>
            {days > 1 ? `נשארו ${days} ימים לשוק` : days === 1 ? 'מחר השוק!' : days === 0 ? 'היום השוק! 🎉' : 'השוק כבר היה'}
          </span>
        </div>
      )}

      <div className="pm-noprint" style={{ marginBottom: 14 }}>
        <SharePanel code={code} status={status} createGroup={createGroup} leaveShare={leaveShare} />
      </div>

      <nav className="pm-tabs" aria-label="חלקי המערכת">
        {tabs.map((t) => (
          <button key={t.id} className="pm-tab" aria-current={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>

      {tab === 'home' && (
        <>
          <div className="card" style={{ padding: '16px 20px', marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontFamily: 'Rubik, sans-serif', marginBottom: 8 }}>
              <span>ההתקדמות של כל השוק</span><span>{totalDone} מתוך {totalAll} משימות</span>
            </div>
            <div style={{ height: 12, borderRadius: 999, background: 'var(--line)', overflow: 'hidden' }}>
              <div style={{ width: `${totalAll ? (totalDone / totalAll) * 100 : 0}%`, height: '100%', background: '#3E8E5A', transition: 'width .3s' }} />
            </div>
            {(raised > 0 || target > 0) && (
              <button onClick={() => setTab('fund')} style={{ all: 'unset', cursor: 'pointer', display: 'block', marginTop: 10, fontWeight: 800, fontFamily: 'Rubik, sans-serif', fontSize: 14.5 }}>
                התרמות: {shekel(raised)}{target > 0 ? ` מתוך יעד של ${shekel(target)}` : ''}
              </button>
            )}
          </div>

          <div className="card" style={{ padding: '12px 18px', marginBottom: 18, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ fontWeight: 800, fontFamily: 'Rubik, sans-serif' }}>תאריך השוק</label>
            <input type="date" className="pm-input" style={{ width: 180, borderStyle: 'solid' }} value={marketDate} onChange={(e) => api.setField('marketDate', e.target.value)} aria-label="תאריך השוק" />
            <span style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>אחרי שבוחרים תאריך מופיעה ספירה לאחור בראש כל הלשוניות.</span>
          </div>

          <div className="pm-grid">
            {committees.map((c, i) => (
              <button key={c.id} onClick={() => setTab(c.id)} className="pm-tile"
                style={{ ['--tile-c' as string]: c.color, ['--tile-t' as string]: c.tint, cursor: 'pointer', textAlign: 'right', font: 'inherit', color: 'var(--ink)' }}>
                <span style={{ fontFamily: 'Rubik, sans-serif', fontWeight: 800, fontSize: 20, color: c.ink }}>{tx(`${c.id}:name`, c.name)}</span>
                <span style={{ fontSize: 13.5, color: 'var(--ink-soft)', lineHeight: 1.5, flex: 1 }}>{tx(`${c.id}:about`, c.about)}</span>
                <span style={{ fontWeight: 800, fontFamily: 'Rubik, sans-serif', fontSize: 14 }}>{all[i].done} / {all[i].total} משימות</span>
                <span style={{ height: 8, borderRadius: 999, background: 'rgba(255,255,255,.8)', overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: `${all[i].total ? (all[i].done / all[i].total) * 100 : 0}%`, background: '#3E8E5A' }} />
                </span>
              </button>
            ))}
          </div>

          <Txt as="h2" className="pm-h2" k="care:title" def="לשים לב לחניכים בתקופה הזאת" />
          <Txt as="p" multi k="care:text" style={{ color: 'var(--ink-soft)', fontSize: 14.5, marginBottom: 8 }}
            def="זאת תקופה שחשוב לשים לב בה לחניכים. אפשר לרשום כאן הערות למדריכים (נשמר רק במכשיר הזה)." />
          <textarea className="pm-input" rows={4} value={s.notes.care ?? ''} onChange={(e) => api.setNote('care', e.target.value)} placeholder="הערות על חניכים, לשיחה עם מדריכי הקבוצה..." aria-label="הערות על חניכים" />

          <div className="pm-noprint" style={{ display: 'flex', gap: 10, marginTop: 28 }}>
            <button className="btn btn-outline" onClick={() => window.print()}>הדפסה</button>
            <button className="btn btn-outline" onClick={reset}>איפוס המערכת</button>
          </div>
        </>
      )}

      {tab === 'kickoff' && (
        <>
          <Txt as="h2" className="pm-h2" style={{ marginTop: 0 }} k="ko:title" def="פעולת חשיפת שוק פורים" />
          <div className="card" style={{ padding: '14px 18px', marginBottom: 16, display: 'flex', gap: 22, flexWrap: 'wrap', fontFamily: 'Rubik, sans-serif', fontWeight: 800 }}>
            <Txt k="ko:t1" def="17:30 כינוס" /><Txt k="ko:t2" def="18:00 התחלנו!" /><Txt k="ko:t3" def="עד חצי שעה, גג גג" />
          </div>
          <Checklist titleKey="kb:title" title="לפני הפעולה" items={kickoffBefore} prefix="kb" />
          <CustomList group="kb" placeholder="עוד שלב לפני הפעולה..." />
          <Checklist titleKey="ko:ptitle" title="בפעולה (במליאה)" items={kickoffPoints} prefix="ko" />
          <CustomList group="ko" placeholder="עוד נקודה לפעולה..." />
          <Checklist titleKey="ka:title" title="ואז" items={kickoffAfter} prefix="ka" />
          <CustomList group="ka" placeholder="עוד שלב אחרי הפעולה..." />
          <Txt as="p" multi k="ko:foot" style={{ color: 'var(--ink-soft)', fontSize: 14, marginTop: 14 }}
            def="הסקר נשלח לפני הפעולה. אחרי המליאה כל ועדה פותחת את הלשונית שלה כאן ומתחילה לבסס את המשימות." />
        </>
      )}

      {committee && (
        <CommitteeView c={committee}
          sponsor={committee.id === 'sponsors' ? <SponsorMessage /> : null}
          fund={committee.id === 'fund' ? <><FundTracker /><FundMessage /></> : null} />
      )}

      {tab === 'equipment' && (
        <>
          <Txt as="h2" className="pm-h2" style={{ marginTop: 0 }} k="eq:title" def="רשימת ציוד" />
          <Checklist items={equipment} prefix="eq" />
          <CustomList group="eq" placeholder="עוד פריט לציוד..." />
        </>
      )}

      {tab === 'guides' && (
        <>
          <Txt as="h2" className="pm-h2" style={{ marginTop: 0 }} k="gd:title" def="למדריכים: על מה צריך לדאוג" />
          <Txt as="p" multi k="gd:text" style={{ color: 'var(--ink-soft)', fontSize: 14.5, marginBottom: 12 }}
            def="הפרויקט של החניכים, ואנחנו איתם. זה מה שהמדריכים צריכים לדאוג לו, לפי סדר הזמן, מתוך כל החומר במערכת." />
          {guideDuties.map((g, gi) => <Checklist key={g.title} titleKey={`gd${gi}:title`} title={g.title} items={g.items} prefix={`gd${gi}`} />)}
          <CustomList group="gd" placeholder="עוד דבר שהמדריכים צריכים לדאוג לו..." />
        </>
      )}

      {tab === 'shifts' && <ShiftsView />}

      {tab === 'stations' && <StationsView />}

      {tab === 'shopping' && (
        <>
          <Txt as="h2" className="pm-h2" style={{ marginTop: 0 }} k="shop:title" def="רשימת קניות" />
          <Checklist items={shoppingMain} prefix="shop" />
          <Checklist items={shoppingSweets} prefix="shs" />
          <CustomList group="shop" placeholder="עוד פריט לקנות..." />
        </>
      )}

      {tab === 'suppliers' && <SuppliersView />}

      {tab === 'meaning' && <MeaningView />}

      {tab === 'prizes' && (
        <>
          <Txt as="h2" className="pm-h2" style={{ marginTop: 0 }} k="rs:title" def="איך ההגרלה עובדת" />
          <Checklist items={raffleSystem} prefix="rs" plain />
          <CustomList group="rs" placeholder="עוד שלב בהגרלה..." plain />
          <Txt as="h2" className="pm-h2" k="pz:title" def="דברים להגרלה (מסמנים כשהשגתם)" />
          <Checklist items={prizes} prefix="pz" />
          <CustomList group="pz" placeholder="עוד פרס..." />
          <Txt as="h2" className="pm-h2" k="vc:title" def="שוברים: רעיונות" />
          <Txt as="p" multi k="vc:text" style={{ color: 'var(--ink-soft)', fontSize: 14.5, marginBottom: 10 }}
            def="אלה סוגי שוברים לדוגמה. כל סניף מוצא עסקים מקומיים משלו להגרלה." />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {vouchers.map((v, i) => {
              const k = `vc0:${i}`;
              if (api.isHidden(k) && !edit) return null;
              return (
                <span key={k} className={`pm-chip${api.isHidden(k) ? ' is-hidden' : ''}`} style={{ background: 'var(--line)', color: 'var(--ink)', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                  <Txt k={k} def={v} /><HideBtn k={k} />
                </span>
              );
            })}
          </div>
          <Txt as="h3" k="vc:own" style={{ fontSize: 16, fontWeight: 800, margin: '4px 0 8px' }} def="השוברים שלנו (מסמנים כשהשגנו)" />
          <CustomList group="vc" placeholder="עסק מקומי שנפנה אליו..." />
        </>
      )}
    </div>
    </Ctx.Provider>
  );
}

const shekel = (n: number) => `${n.toLocaleString('he-IL')} ₪`;
const METHODS = ['דלתות', 'ביט', 'פייבוקס', 'אחר'];

function FundTracker() {
  const { s, addFund, removeFund, setField } = useApi();
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('');
  const [method, setMethod] = useState(METHODS[0]);
  const funds = s.funds ?? [];
  const total = funds.reduce((a, f) => a + f.amount, 0);
  const target = Number(s.fields.fundTarget) || 0;
  const pct = target > 0 ? Math.min(100, (total / target) * 100) : 0;
  const add = () => {
    const n = Number(amount);
    if (!n || n <= 0) return;
    addFund({ amount: n, source: source.trim(), method, date: new Date().toLocaleDateString('he-IL') });
    setAmount(''); setSource('');
  };

  return (
    <section style={{ marginTop: 28 }}>
      <Txt as="h3" k="fund:tracker" style={{ fontSize: 20, fontWeight: 800, marginBottom: 10 }} def="מעקב התרמות" />
      <div className="card" style={{ padding: '16px 20px', marginBottom: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-soft)' }}>סך הכול גויס</div>
            <div style={{ fontFamily: 'Rubik, sans-serif', fontWeight: 800, fontSize: 34 }}>{shekel(total)}</div>
          </div>
          <label style={{ fontSize: 13.5, color: 'var(--ink-soft)' }}>יעד סכומי (₪)
            <input className="pm-input" style={{ display: 'block', width: 140, borderStyle: 'solid', marginTop: 4 }} inputMode="numeric" value={s.fields.fundTarget ?? ''}
              onChange={(e) => setField('fundTarget', e.target.value.replace(/[^\d]/g, ''))} placeholder="למשל 5000" />
          </label>
        </div>
        {target > 0 && (
          <>
            <div style={{ height: 12, borderRadius: 999, background: 'var(--line)', overflow: 'hidden', marginTop: 12 }}>
              <div style={{ width: `${pct}%`, height: '100%', background: '#3E8E5A', transition: 'width .3s' }} />
            </div>
            <div style={{ fontSize: 13.5, marginTop: 6, fontWeight: 700 }}>
              {total >= target ? 'הגענו ליעד! 🎉' : `חסרים עוד ${shekel(target - total)}`}
            </div>
          </>
        )}
        {total > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {METHODS.map((m) => {
              const sum = funds.filter((f) => f.method === m).reduce((a, f) => a + f.amount, 0);
              return sum > 0 ? <span key={m} className="pm-chip">{m}: {shekel(sum)}</span> : null;
            })}
          </div>
        )}
      </div>

      <div className="pm-noprint" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <input className="pm-input" style={{ width: 120, borderStyle: 'solid' }} inputMode="numeric" placeholder="סכום ₪" aria-label="סכום" value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
        <input className="pm-input" style={{ flex: '1 1 180px', width: 'auto', borderStyle: 'solid' }} placeholder="ממי / מאיפה (לא חובה)" aria-label="ממי" value={source}
          onChange={(e) => setSource(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
        <select className="pm-input" style={{ width: 120, borderStyle: 'solid' }} value={method} onChange={(e) => setMethod(e.target.value)} aria-label="איך התרמנו">
          {METHODS.map((m) => <option key={m}>{m}</option>)}
        </select>
        <button className="btn btn-flame" onClick={add}>הוספת סכום</button>
      </div>

      {funds.length === 0 ? (
        <p style={{ color: 'var(--ink-faint)', fontSize: 14 }}>עוד לא נרשמו התרמות. כל סכום שנכנס, רושמים כאן.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {funds.map((f) => (
            <div key={f.id} className="pm-row" style={{ cursor: 'default', alignItems: 'center' }}>
              <strong style={{ fontFamily: 'Rubik, sans-serif', minWidth: 78 }}>{shekel(f.amount)}</strong>
              <span style={{ flex: 1 }}>{f.source || '—'} <span style={{ color: 'var(--ink-faint)', fontSize: 13 }}>· {f.method} · {f.date}</span></span>
              <button className="pm-noprint" onClick={() => removeFund(f.id)} aria-label="מחיקת סכום" style={{ all: 'unset', cursor: 'pointer', color: 'var(--ink-faint)', fontSize: 18 }}>✕</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function StationsView() {
  const { s, edit, tx, toggle, setOwner, addCustom, removeCustom, isHidden, setHidden } = useApi();
  const [missing, setMissing] = useState(false);
  const [text, setText] = useState('');
  const all = [
    ...stations.map((x, i) => ({ key: `stn:${i}`, name: x.name, items: x.items, custom: false })),
    ...(s.custom.stations ?? []).map((x) => ({ key: x.id, name: x.text, items: [] as string[], custom: true })),
  ];
  const itemsOf = (st: typeof all[number]) => [
    ...st.items.map((it, j) => ({ id: `${st.key}:${j}`, text: it, custom: false })),
    ...(s.custom[`st:${st.key}`] ?? []).map((c) => ({ id: c.id, text: c.text, custom: true })),
  ].filter((it) => !isHidden(it.id));
  const live = all.filter((st) => !isHidden(st.key));
  const flat = live.flatMap((st) => itemsOf(st));
  const doneCount = flat.filter((it) => s.done[it.id]).length;
  const removed = all.filter((st) => isHidden(st.key));
  const add = () => { addCustom('stations', text); setText(''); };

  const card = (st: typeof all[number]) => {
    const gone = isHidden(st.key);
    const items = itemsOf(st);
    const shownItems = edit ? [
      ...st.items.map((it, j) => ({ id: `${st.key}:${j}`, text: it, custom: false })),
      ...(s.custom[`st:${st.key}`] ?? []).map((c) => ({ id: c.id, text: c.text, custom: true })),
    ] : items.filter((it) => !missing || !s.done[it.id]);
    if (missing && !edit && !gone && shownItems.length === 0) return null;
    const complete = items.length > 0 && items.every((it) => s.done[it.id]);
    return (
      <div key={st.key} className={`pm-tile${complete ? ' is-done' : ''}${gone ? ' is-hidden' : ''}`}
        style={{ ['--tile-c' as string]: 'var(--lime)', ['--tile-t' as string]: 'var(--lime-tint)', minHeight: 0 }}>
        <div style={{ fontFamily: 'Rubik, sans-serif', fontWeight: 800, fontSize: 17 }}>
          <Txt k={`${st.key}:name`} def={st.name} />
        </div>
        {!gone && <input className="pm-input" placeholder="אחראי/ת על התחנה" aria-label={`אחראי על התחנה ${tx(`${st.key}:name`, st.name)}`} value={s.owner[st.key] ?? ''} onChange={(e) => setOwner(st.key, e.target.value)} />}
        {!gone && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {shownItems.map((it) => {
              const ihidden = isHidden(it.id);
              if (edit) {
                return (
                  <div key={it.id} className={ihidden ? 'is-hidden' : ''} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <Txt k={it.id} def={it.text} />
                    {it.custom ? <button className="pm-mini" onClick={() => removeCustom(`st:${st.key}`, it.id)}>✕</button> : <HideBtn k={it.id} />}
                  </div>
                );
              }
              return (
                <label key={it.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', cursor: 'pointer', fontSize: 14.5, lineHeight: 1.5, textDecoration: s.done[it.id] ? 'line-through' : 'none', color: s.done[it.id] ? 'var(--ink-faint)' : 'inherit' }}>
                  <input type="checkbox" checked={!!s.done[it.id]} onChange={() => toggle(it.id)} style={{ marginTop: 4, width: 17, height: 17, accentColor: '#3E8E5A', flex: 'none' }} />
                  <span>{tx(it.id, it.text)}</span>
                </label>
              );
            })}
            {items.length === 0 && !edit && <span style={{ fontSize: 13, color: 'var(--ink-faint)' }}>אין עדיין פריטים. אפשר להוסיף.</span>}
          </div>
        )}
        {!gone && <AddInline group={`st:${st.key}`} placeholder="עוד פריט לתחנה..." />}
        {gone
          ? <button className="pm-mini pm-noprint" onClick={() => setHidden(st.key, false)}>↺ החזרה</button>
          : st.custom
            ? <button className="pm-mini pm-noprint" onClick={() => removeCustom('stations', st.key)}>הסרת התחנה</button>
            : <button className="pm-mini pm-noprint" onClick={() => setHidden(st.key, true)}>הסרת התחנה</button>}
      </div>
    );
  };

  return (
    <>
      <Txt as="h2" className="pm-h2" style={{ marginTop: 0 }} k="stn:title" def="תחנות: שלטים וציוד" />
      <Txt as="p" multi k="stn:text" style={{ color: 'var(--ink-soft)', fontSize: 14.5, marginBottom: 10 }}
        def="לכל תחנה רשימה של מה שצריך: שלט וציוד. מסמנים מה כבר יש, כותבים מי אחראי על התחנה, מסירים תחנות שלא רלוונטיות ומוסיפים משלכם." />
      <div className="card" style={{ padding: '12px 18px', marginBottom: 14, display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontWeight: 800, fontFamily: 'Rubik, sans-serif' }}>יש כבר {doneCount} מתוך {flat.length} פריטים</span>
        <button className="btn btn-outline pm-noprint" onClick={() => setMissing((v) => !v)}>{missing ? 'הצגת הכול' : 'הצגת מה שעוד חסר'}</button>
      </div>
      <div className="pm-grid">
        {all.filter((st) => edit || !isHidden(st.key) || false).map(card)}
        <div className="pm-tile pm-add pm-noprint" style={{ ['--tile-c' as string]: 'var(--lime)', minHeight: 0 }}>
          <input className="pm-input" style={{ borderStyle: 'solid' }} placeholder="תחנה חדשה..." aria-label="תחנה חדשה" value={text}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
          <button className="btn btn-outline" onClick={add}>הוספת תחנה</button>
        </div>
      </div>
      {removed.length > 0 && !edit && <p className="pm-noprint" style={{ marginTop: 14, fontSize: 13.5, color: 'var(--ink-faint)' }}>הוסרו {removed.length} תחנות. אפשר להחזיר אותן במצב עריכה.</p>}
    </>
  );
}

function AddInline({ group, placeholder }: { group: string; placeholder: string }) {
  const { addCustom } = useApi();
  const [v, setV] = useState('');
  const add = () => { addCustom(group, v); setV(''); };
  return (
    <input className="pm-input pm-noprint" placeholder={placeholder} aria-label={placeholder} value={v}
      onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} onBlur={add} />
  );
}

function SharePanel({ code, status, createGroup, leaveShare }: {
  code: string | null; status: string; createGroup: () => Promise<string | null>; leaveShare: () => void;
}) {
  const [copied, setCopied] = useState('');
  const [newCode, setNewCode] = useState('');
  const [msg, setMsg] = useState('');
  const statusText = status === 'ok' ? 'מסונכרן' : status === 'offline' ? 'אין חיבור כרגע, השינויים נשמרים ויישלחו' : status === 'notfound' ? 'הקוד לא נמצא' : '';

  async function copy(text: string, which: string) {
    try { await navigator.clipboard.writeText(text); setCopied(which); window.setTimeout(() => setCopied(''), 2000); } catch { /* אין הרשאה */ }
  }
  async function more() {
    setMsg('יוצרים קבוצה...');
    const c = await createGroup();
    if (c) { setNewCode(c); setMsg(''); } else setMsg('לא הצלחנו ליצור קבוצה. נסו שוב עוד רגע.');
  }
  if (!code) return null;
  return (
    <div className="pm-editbar" style={{ background: 'var(--lime-tint)', borderColor: 'var(--lime)' }}>
      <strong>🔗 הקבוצה מחוברת</strong>
      {statusText && <span style={{ color: status === 'ok' ? 'var(--lime-ink)' : 'var(--flame-ink)' }}>{statusText}</span>}
      <button className="btn btn-outline" onClick={() => copy(shareUrl(code), 'link')}>{copied === 'link' ? 'הקישור הועתק ✓' : 'העתקת קישור לקבוצה'}</button>
      <button className="pm-mini" onClick={more}>יצירת קבוצה נוספת (ריקה)</button>
      <button className="pm-mini" onClick={() => { if (window.confirm('להתנתק מהקבוצה במכשיר הזה? כדי לחזור צריך את הקישור או הקוד.')) leaveShare(); }}>התנתקות</button>
      {msg && <span>{msg}</span>}
      {newCode && (
        <div style={{ flexBasis: '100%', fontSize: 14 }}>
          קבוצה חדשה נוצרה. הקישור שלה (מעבירים רק למי שמורשה):{' '}
          <button className="btn btn-outline" onClick={() => copy(shareUrl(newCode), 'new')}>{copied === 'new' ? 'הועתק ✓' : 'העתקת קישור'}</button>
        </div>
      )}
    </div>
  );
}

function useLiveStations() {
  const { s, tx, isHidden } = useApi();
  return [
    ...stations.map((x, i) => ({ key: `stn:${i}`, name: tx(`stn:${i}:name`, x.name) })),
    ...(s.custom.stations ?? []).map((x) => ({ key: x.id, name: tx(`${x.id}:name`, x.text) })),
  ].filter((st) => !isHidden(st.key));
}

function ShiftsView() {
  const { s, setField, addCustom, removeCustom } = useApi();
  const list = useLiveStations();
  const slots = s.custom.slots ?? [];
  const [slot, setSlot] = useState('');
  const empty = slots.length * list.length - list.reduce((n, st) => n + slots.filter((sl) => (s.fields[`shift:${st.key}:${sl.id}`] ?? '').trim()).length, 0);
  const add = () => { addCustom('slots', slot); setSlot(''); };

  return (
    <>
      <Txt as="h2" className="pm-h2" style={{ marginTop: 0 }} k="sh:title" def="משמרות ביום השוק" />
      <Txt as="p" multi k="sh:text" style={{ color: 'var(--ink-soft)', fontSize: 14.5, marginBottom: 10 }}
        def="מוסיפים שעות (למשל 16:00–17:00) ורושמים מי בכל תחנה בכל שעה, כדי שאף תחנה לא תישאר ריקה. התחנות הן אלה שבלשונית תחנות." />
      <div className="pm-noprint" style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input className="pm-input" style={{ borderStyle: 'solid', maxWidth: 280 }} placeholder="שעה חדשה, למשל 16:00–17:00" aria-label="שעה חדשה" value={slot}
          onChange={(e) => setSlot(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
        <button className="btn btn-outline" onClick={add}>הוספת שעה</button>
      </div>
      {slots.length === 0 ? (
        <p style={{ color: 'var(--ink-faint)', fontSize: 14 }}>עוד אין שעות. מוסיפים שעה ראשונה כדי להתחיל.</p>
      ) : (
        <>
          <div className="card" style={{ padding: '10px 16px', marginBottom: 12, fontWeight: 800, fontFamily: 'Rubik, sans-serif' }}>
            {empty === 0 ? 'כל המשבצות מאוישות 🎉' : `עוד ${empty} משבצות ריקות`}
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'separate', borderSpacing: 6, minWidth: 360 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'right', fontFamily: 'Rubik, sans-serif' }}>תחנה</th>
                  {slots.map((sl) => (
                    <th key={sl.id} style={{ fontFamily: 'Rubik, sans-serif', fontSize: 13.5, whiteSpace: 'nowrap' }}>
                      <Txt k={sl.id} def={sl.text} />{' '}
                      <button className="pm-mini pm-noprint" onClick={() => removeCustom('slots', sl.id)} aria-label={`הסרת השעה ${sl.text}`}>✕</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((st) => (
                  <tr key={st.key}>
                    <td style={{ fontWeight: 700, whiteSpace: 'nowrap', paddingInlineEnd: 8 }}>{st.name}</td>
                    {slots.map((sl) => {
                      const k = `shift:${st.key}:${sl.id}`;
                      const v = s.fields[k] ?? '';
                      return (
                        <td key={sl.id}>
                          <input className="pm-input" style={{ minWidth: 110, borderStyle: 'solid', background: v.trim() ? '#fff' : '#FFF1EE' }} value={v} placeholder="מי?"
                            aria-label={`${st.name} ${sl.text}`} onChange={(e) => setField(k, e.target.value)} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

function MeaningView() {
  const { s, toggle } = useApi();
  return (
    <>
      <Txt as="h2" className="pm-h2" style={{ marginTop: 0 }} k="mn:title" def="פעולה: משמעות בתוך השוק" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {meaningActivity.map((b, bi) => {
          const id = `mn:${bi}`;
          return (
            <section key={id} className={`card${s.done[id] ? ' is-done' : ''}`} style={{ padding: '16px 20px', background: s.done[id] ? '#EEF6F0' : undefined }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <input type="checkbox" checked={!!s.done[id]} onChange={() => toggle(id)} aria-label={`בוצע: ${b.title}`} style={{ width: 20, height: 20, accentColor: '#3E8E5A' }} />
                <Txt as="h3" k={`${id}:t`} def={b.title} style={{ fontSize: 18, fontWeight: 800 }} />
              </div>
              {b.paras.map((p, pi) => (
                <Txt key={pi} as="p" multi k={`${id}:${pi}`} def={p}
                  style={{ margin: '0 0 12px', fontSize: 15.5, lineHeight: 1.9, whiteSpace: 'pre-wrap', display: 'block', ...(b.quote ? { borderInlineStart: '4px solid var(--lilac)', paddingInlineStart: 14, color: 'var(--ink-soft)' } : null) }} />
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}

function SuppliersView() {
  const { s, edit, tx, toggle, setField, addCustom, removeCustom, isHidden, setHidden } = useApi();
  const [text, setText] = useState('');
  const [showRemoved, setShowRemoved] = useState(false);
  const all = [
    ...suppliers.map((x, i) => ({ id: `sup:${i}`, text: x.text, must: !!x.must, custom: false })),
    ...(s.custom.sup ?? []).map((x) => ({ id: x.id, text: x.text, must: false, custom: true })),
  ];
  const removed = all.filter((x) => isHidden(x.id));
  const items = all.filter((x) => !isHidden(x.id) || showRemoved);
  const kindOf = (x: { id: string; must: boolean }) => (s.fields[`${x.id}:kind`] ?? (x.must ? 'must' : 'idea')) as 'must' | 'idea';
  const live = all.filter((x) => !isHidden(x.id));
  const musts = live.filter((x) => kindOf(x) === 'must');
  const mustDone = musts.filter((x) => s.done[x.id]).length;
  const closed = live.filter((x) => s.done[x.id]).length;
  const add = () => { addCustom('sup', text); setText(''); };

  const tile = (x: typeof items[number]) => {
    const kind = kindOf(x);
    const gone = isHidden(x.id);
    const got = !!s.done[x.id] && !gone;
    return (
      <div key={x.id} className={`pm-tile${got ? ' is-done' : ''}${gone ? ' is-hidden' : ''}`}
        style={{ ['--tile-c' as string]: kind === 'must' ? 'var(--flame)' : 'var(--sky)', ['--tile-t' as string]: kind === 'must' ? 'var(--flame-tint)' : 'var(--sky-tint)', minHeight: 0 }}>
        {edit ? (
          <div className="pm-toggle" style={{ cursor: 'default' }}><Txt k={x.id} def={x.text} /></div>
        ) : (
          <button className="pm-toggle" onClick={() => toggle(x.id)} aria-pressed={got}>
            <span className="pm-text" style={{ fontWeight: 800, fontSize: 16.5 }}>{tx(x.id, x.text)}</span>
            <span className="pm-box" aria-hidden="true">{got ? '✓' : ''}</span>
          </button>
        )}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="pm-chip" onClick={() => setField(`${x.id}:kind`, kind === 'must' ? 'idea' : 'must')} title="לחיצה מחליפה בין אופציה לחובה"
            style={{ border: 0, cursor: 'pointer', background: kind === 'must' ? 'var(--flame-deep)' : 'var(--sky)', color: '#fff' }}>
            {kind === 'must' ? 'חובה' : 'אופציה'}
          </button>
          {got && <span style={{ fontSize: 13, fontWeight: 700, color: '#3E8E5A' }}>סגרנו</span>}
        </div>
        {!gone && (
          <>
            <input className="pm-input" placeholder="שם הספק" aria-label={`ספק: ${tx(x.id, x.text)}`} value={s.fields[`${x.id}:name`] ?? ''} onChange={(e) => setField(`${x.id}:name`, e.target.value)} />
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="pm-input" placeholder="טלפון" inputMode="tel" aria-label={`טלפון: ${tx(x.id, x.text)}`} value={s.fields[`${x.id}:phone`] ?? ''} onChange={(e) => setField(`${x.id}:phone`, e.target.value)} />
              <input className="pm-input" placeholder="מחיר" aria-label={`מחיר: ${tx(x.id, x.text)}`} value={s.fields[`${x.id}:price`] ?? ''} onChange={(e) => setField(`${x.id}:price`, e.target.value)} />
            </div>
          </>
        )}
        {gone
          ? <button className="pm-mini pm-noprint" onClick={() => setHidden(x.id, false)}>↺ החזרה</button>
          : x.custom
            ? <button className="pm-mini pm-noprint" onClick={() => removeCustom('sup', x.id)}>הסרה</button>
            : <button className="pm-mini pm-noprint" onClick={() => setHidden(x.id, true)}>הסרה</button>}
      </div>
    );
  };

  const mustItems = items.filter((x) => kindOf(x) === 'must');
  const optItems = items.filter((x) => kindOf(x) !== 'must');

  return (
    <>
      <Txt as="h2" className="pm-h2" style={{ marginTop: 0 }} k="sup:title" def="ספקים" />
      <Txt as="p" multi k="sup:text" style={{ color: 'var(--ink-soft)', fontSize: 14.5, marginBottom: 10 }}
        def="כל הספקים הם אופציות. מסירים מה שלא רלוונטי, מסמנים 'חובה' על מי שחייבים, רושמים שם, טלפון ומחיר, ומסמנים כשסגרנו." />
      <div className="card" style={{ padding: '12px 18px', marginBottom: 16, fontWeight: 800, fontFamily: 'Rubik, sans-serif' }}>
        סגרנו {closed} מתוך {live.length} ספקים{musts.length > 0 ? ` · ספקי חובה: ${mustDone} מתוך ${musts.length}` : ''}
      </div>
      {mustItems.length > 0 && (
        <>
          <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 10px' }}>חובה</h3>
          <div className="pm-grid" style={{ marginBottom: 22 }}>{mustItems.map(tile)}</div>
        </>
      )}
      {mustItems.length > 0 && <h3 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 10px' }}>אופציות</h3>}
      <div className="pm-grid">
        {optItems.map(tile)}
        <div className="pm-tile pm-add pm-noprint" style={{ ['--tile-c' as string]: 'var(--sky)', minHeight: 0 }}>
          <input className="pm-input" style={{ borderStyle: 'solid' }} placeholder="ספק חדש..." aria-label="ספק חדש" value={text}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
          <button className="btn btn-outline" onClick={add}>הוספה</button>
        </div>
      </div>
      {removed.length > 0 && (
        <p className="pm-noprint" style={{ marginTop: 16 }}>
          <button className="pm-mini" onClick={() => setShowRemoved((v) => !v)}>
            {showRemoved ? 'הסתרת הספקים שהוסרו' : `הוסרו ${removed.length} ספקים · הצגה והחזרה`}
          </button>
        </p>
      )}
    </>
  );
}

interface MsgField { key: string; token: string; placeholder: string }

// הודעה להעתקה: תבנית עם שדות למילוי. אפשר לערוך את הנוסח במצב עריכה.
function MessageBox({ titleKey, title, tplKey, tpl, fields }: { titleKey: string; title: string; tplKey: string; tpl: string; fields: MsgField[] }) {
  const { s, setField, edit, tx } = useApi();
  const [copied, setCopied] = useState(false);
  const text = fields.reduce((acc, f) => acc.split(`{${f.token}}`).join(s.fields[f.key]?.trim() || '-----'), tx(tplKey, tpl));
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* אין הרשאה: אפשר לסמן ולהעתיק ידנית */ }
  }
  return (
    <section style={{ marginTop: 28 }}>
      <Txt as="h3" k={titleKey} style={{ fontSize: 20, fontWeight: 800, marginBottom: 10 }} def={title} />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        {fields.map((f) => (
          <input key={f.key} className="pm-input" style={{ flex: '1 1 200px', width: 'auto', borderStyle: 'solid' }} placeholder={f.placeholder} aria-label={f.placeholder}
            value={s.fields[f.key] ?? ''} onChange={(e) => setField(f.key, e.target.value)} />
        ))}
      </div>
      {edit ? (
        <>
          <p style={{ fontSize: 13.5, color: 'var(--ink-soft)', margin: '0 0 6px' }}>
            בנוסח אפשר להשאיר את {fields.map((f) => `{${f.token}}`).join(' ')}: הם מוחלפים בפרטים שכתבתם למעלה.
          </p>
          <Txt multi k={tplKey} def={tpl} />
        </>
      ) : (
        <pre className="card" style={{ whiteSpace: 'pre-wrap', fontFamily: 'Heebo, sans-serif', fontSize: 15.5, lineHeight: 1.8, padding: '18px 20px', margin: 0 }}>{text}</pre>
      )}
      <div className="pm-noprint" style={{ marginTop: 12 }}><button className="btn btn-flame" onClick={copy}>{copied ? 'הועתק ✓' : 'העתקת ההודעה'}</button></div>
    </section>
  );
}

function SponsorMessage() {
  return <MessageBox titleKey="sp:title" title="הודעת חסות לחולצות" tplKey="sponsorTpl" tpl={sponsorTemplate}
    fields={[{ key: 'sponsorName', token: 'name', placeholder: 'השם שלך' }, { key: 'sponsorBranch', token: 'branch', placeholder: 'שם הסניף' }]} />;
}

function FundMessage() {
  return <MessageBox titleKey="fm:title" title="הודעת הפצה להתרמה (ביט ופייבוקס)" tplKey="fundTpl" tpl={fundMessageTemplate}
    fields={[
      { key: 'fmGroup', token: 'group', placeholder: 'שם הקבוצה' },
      { key: 'fmBranch', token: 'branch', placeholder: 'שם הסניף' },
      { key: 'fmCity', token: 'city', placeholder: 'העיר' },
      { key: 'fmCause', token: 'cause', placeholder: 'למי תורמים (למשל: לגמ״ח...)' },
      { key: 'fmPaybox', token: 'paybox', placeholder: 'קישור פייבוקס' },
      { key: 'fmBit', token: 'bit', placeholder: 'קישור ביט' },
      { key: 'fmPhone', token: 'phone', placeholder: 'מספר לביט' },
    ]} />;
}

function Checklist({ title, titleKey, items, prefix, plain }: { title?: string; titleKey?: string; items: string[]; prefix: string; plain?: boolean }) {
  const { s, edit, toggle, isHidden } = useApi();
  return (
    <section style={{ marginBottom: 16 }}>
      {title && titleKey && <Txt as="h3" k={titleKey} def={title} style={{ fontSize: 17, fontWeight: 800, margin: '4px 0 8px', display: 'block' }} />}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.map((t, i) => {
          const id = `${prefix}:${i}`;
          const hidden = isHidden(id);
          if (hidden && !edit) return null;
          const cls = `pm-row${s.done[id] && !plain ? ' is-done' : ''}${hidden ? ' is-hidden' : ''}`;
          if (edit) {
            return (
              <div key={id} className={cls} style={{ cursor: 'default', alignItems: 'center' }}>
                <Txt multi k={id} def={t} /><HideBtn k={id} />
              </div>
            );
          }
          return (
            <label key={id} className={cls} style={plain ? { cursor: 'default' } : undefined}>
              {!plain && <input type="checkbox" checked={!!s.done[id]} onChange={() => toggle(id)} />}
              <Txt k={id} def={t} />
            </label>
          );
        })}
      </div>
    </section>
  );
}

function CustomList({ group, placeholder, plain }: { group: string; placeholder: string; plain?: boolean }) {
  const { s, toggle, addCustom, removeCustom } = useApi();
  const [text, setText] = useState('');
  const list = s.custom[group] ?? [];
  const add = () => { addCustom(group, text); setText(''); };
  return (
    <div style={{ marginTop: 10, marginBottom: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 8 }}>
        {list.map((t) => (
          <div key={t.id} className={`pm-row${s.done[t.id] && !plain ? ' is-done' : ''}`} style={{ cursor: 'default', alignItems: 'center' }}>
            {!plain && <input type="checkbox" checked={!!s.done[t.id]} onChange={() => toggle(t.id)} aria-label={t.text} />}
            <span style={{ flex: 1 }}><Txt k={t.id} def={t.text} /></span>
            <button onClick={() => removeCustom(group, t.id)} aria-label="מחיקה" style={{ all: 'unset', cursor: 'pointer', color: 'var(--ink-faint)', fontSize: 18 }}>✕</button>
          </div>
        ))}
      </div>
      <div className="pm-noprint" style={{ display: 'flex', gap: 8 }}>
        <input className="pm-input" style={{ borderStyle: 'solid' }} value={text} placeholder={placeholder} aria-label={placeholder}
          onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
        <button className="btn btn-outline" onClick={add}>הוספה</button>
      </div>
    </div>
  );
}

function CommitteeView({ c, sponsor, fund }: { c: Committee; sponsor: ReactNode; fund: ReactNode }) {
  const { s, edit, tx, toggle, setOwner, addCustom, removeCustom, setNote, isHidden } = useApi();
  const [text, setText] = useState('');
  const custom = s.custom[c.id] ?? [];
  const base = c.tasks.map((t, i) => ({ id: `${c.id}:${i}`, text: t, mine: false }));
  const tiles = [...base, ...custom.map((t) => ({ id: t.id, text: t.text, mine: true }))]
    .filter((t) => edit || !isHidden(t.id));
  const shown = tiles.filter((t) => !isHidden(t.id));
  const doneCount = shown.filter((t) => s.done[t.id]).length;
  const add = () => { addCustom(c.id, text); setText(''); };
  const noteText = tx(`${c.id}:note`, c.note ?? '');
  let n = 0;

  return (
    <>
      <div style={{ ['--tile-c' as string]: c.color, ['--tile-t' as string]: c.tint, background: c.tint, borderRadius: 18, padding: '18px 22px', marginBottom: 18, border: `2px solid ${c.color}` }}>
        <h2 style={{ fontSize: 26, fontWeight: 800, color: c.ink, marginBottom: 6 }}>
          {edit ? <Txt k={`${c.id}:name`} def={c.name} /> : <>{c.id === 'super' ? '' : 'ועדת '}{tx(`${c.id}:name`, c.name)}</>}
        </h2>
        <Txt as="p" multi k={`${c.id}:about`} def={c.about} style={{ fontSize: 15, lineHeight: 1.7, marginBottom: 6, display: 'block' }} />
        {(edit || noteText) && <Txt as="p" multi k={`${c.id}:note`} def={c.note ?? ''} style={{ fontSize: 14.5, fontWeight: 700, margin: 0, display: 'block' }} />}
      </div>
      <div style={{ fontFamily: 'Rubik, sans-serif', fontWeight: 800, marginBottom: 10 }}>{doneCount} מתוך {shown.length} משימות הושלמו</div>

      <div className="pm-grid">
        {tiles.map((t) => {
          const hidden = isHidden(t.id);
          if (!hidden) n += 1;
          return (
            <div key={t.id} className={`pm-tile${s.done[t.id] && !hidden ? ' is-done' : ''}${hidden ? ' is-hidden' : ''}`} style={{ ['--tile-c' as string]: c.color, ['--tile-t' as string]: c.tint }}>
              {edit ? (
                <div className="pm-toggle" style={{ cursor: 'default' }}>
                  <span className="pm-num">{hidden ? '–' : n}</span>
                  <Txt multi k={t.id} def={t.text} />
                </div>
              ) : (
                <button className="pm-toggle" onClick={() => toggle(t.id)} aria-pressed={!!s.done[t.id]}>
                  <span className="pm-num">{n}</span>
                  <span className="pm-text">{tx(t.id, t.text)}</span>
                  <span className="pm-box" aria-hidden="true">{s.done[t.id] ? '✓' : ''}</span>
                </button>
              )}
              {!hidden && <input className="pm-input" placeholder="אחראי/ת על המשימה" aria-label={`אחראי על: ${tx(t.id, t.text)}`} value={s.owner[t.id] ?? ''} onChange={(e) => setOwner(t.id, e.target.value)} />}
              {t.mine
                ? <button className="pm-noprint pm-mini" onClick={() => removeCustom(c.id, t.id)}>מחיקת המשימה</button>
                : <HideBtn k={t.id} />}
            </div>
          );
        })}
        <div className="pm-tile pm-add pm-noprint" style={{ ['--tile-c' as string]: c.color }}>
          <input className="pm-input" style={{ borderStyle: 'solid' }} placeholder="משימה חדשה..." aria-label="משימה חדשה" value={text}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
          <button className="btn btn-outline" onClick={add}>הוספת משימה</button>
        </div>
      </div>

      {sponsor}
      {fund}
      <Txt as="h3" k={`${c.id}:notes-title`} style={{ fontSize: 17, fontWeight: 800, margin: '24px 0 8px', display: 'block' }} def="הערות ורעיונות של הוועדה" />
      <textarea className="pm-input" rows={4} value={s.notes[c.id] ?? ''} onChange={(e) => setNote(c.id, e.target.value)} placeholder="רעיונות, מחירים, טלפונים..." aria-label={`הערות ועדת ${tx(`${c.id}:name`, c.name)}`} />
    </>
  );
}
