import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getActivity } from '../data/activities';
import { getCategory, getActivityDomain } from '../data/categories';
import { TeenAvatar } from '../components/TeenAvatar';
import { ClockIcon, UsersIcon, StarIcon, MapPinIcon, HeartIcon } from '../components/Icons';
import { Reveal } from '../components/Reveal';
import { isFavorite, toggleFavorite } from '../lib/favorites';
import { burst } from '../lib/effects';
import { activityToText } from '../lib/contentText';
import { CopyButton } from '../components/CopyButton';
import { PrintButton } from '../components/PrintButton';
import { ViewCount } from '../components/ViewCount';
import { Comments } from '../components/Comments';
import { RateActivity } from '../components/RateActivity';
import { ShareButton } from '../components/ShareButton';
import { buildActivityPrintHtml } from '../lib/activityPrint';
import { ChuparDesign } from '../components/ChuparDesign';
import { getChupar } from '../data/chuparim';
import { buildChuparPrintHtml, copiesPerPage, getFields } from '../lib/chuparDesign';
import { offerHtml } from '../lib/printFile';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { SEVEN_BONUS, SEVEN_PARTS } from '../data/sevenParts';

// החלק בשיטת שבעת החלקים לפי שם השלב (למשל "פתיחה" הוא חלק 2 וירוק, "משחק" הוא חלק 3 וכתום).
// כל שלב מקבל את הצבע ואת מספר החלק שלו לפי התבנית, ולכן הצבעים אחידים בכל הפעולות.
function partFor(label: string) {
  const find = (key: string) => SEVEN_PARTS.find((p) => p.key === key);
  if (/צ[׳']ופר/.test(label)) return SEVEN_BONUS;
  if (/^מטרות/.test(label)) return find('topic');
  if (/^פתיחה/.test(label)) return find('opening');
  if (/דיון|שאלות/.test(label)) return find('discussion');
  if (/קטע|סיפור|מקור|קריאה/.test(label)) return find('reading');
  if (/הסבר|חיבור/.test(label)) return find('explanation');
  if (/סיכום/.test(label)) return find('summary');
  if (/משחק|מתודה|מהלך|תרגיל/.test(label)) return find('game');
  return undefined;
}


// שמות השלבים לפי התבנית, לפי הסדר בפעולה: פתיחה, משחק, מתודה, דיון, הסבר, סיכום.
// שלב בשם חופשי (למשל "הזוג המשלים") מקבל את שם השלב שלו וצבע השלב, והשם החופשי נשאר כשורת משנה.
interface FlowStage { stage: string; minutes: string; sub: string }
function assignStages(flow: { label: string }[], hasGame: boolean): FlowStage[] {
  let seenOpening = false, seenDiscussion = false, seenGame = false;
  return flow.map((f) => {
    const m = f.label.match(/\s*\(([^()]*דק[^()]*)\)\s*$/);
    const minutes = m ? m[1] : '';
    const base = (m ? f.label.slice(0, m.index) : f.label).trim();
    let stage: string;
    if (/^פתיחה/.test(base)) { stage = 'פתיחה'; seenOpening = true; }
    else if (/דיון|שאלות/.test(base)) { stage = 'דיון'; seenDiscussion = true; }
    else if (/סיכום|^סיום/.test(base)) stage = 'סיכום';
    else if (/צ[׳']ופר/.test(base)) stage = 'צ׳ופר';
    else if (/הסבר|חיבור/.test(base)) stage = 'הסבר';
    else if (/קטע|סיפור|מקור|קריאה/.test(base)) stage = 'קטע קריאה';
    else if (/^משחק/.test(base)) { stage = 'משחק'; seenGame = true; }
    else if (/^מתודה/.test(base)) stage = 'מתודה';
    else if (!seenOpening) { stage = 'פתיחה'; seenOpening = true; }
    else if (seenDiscussion) stage = 'הסבר';
    else if (!seenGame && hasGame) { stage = 'משחק'; seenGame = true; }
    else stage = 'מתודה';
    const sub = base === stage ? '' : base.replace(new RegExp('^' + stage + '\\s*[—:\\-–]\\s*'), '');
    return { stage, minutes, sub: sub === base && base === stage ? '' : sub };
  });
}

// שלב שהכותרת שלו מסתיימת ב־״· בונוס״ מקבל תג צבעוני בולט ליד הכותרת
const BONUS_MARK = /\s*·\s*בונוס\s*$/;

function Section({ label, subtitle, children }: { label: string; subtitle?: string; step?: number; children: React.ReactNode }) {
  const part = partFor(label);
  const color = part?.color ?? 'var(--flame)';
  return (
    <div style={{ marginBottom: 26 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8, flexWrap: 'wrap' }}>
        <span style={{ flex: 'none', width: 12, height: 12, borderRadius: 4, background: color }} />
        <h3 style={{ fontSize: 16.5, fontWeight: 800, color: part ? color : undefined }}>{label}</h3>
        {subtitle && <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-soft)' }}>· {subtitle.replace(BONUS_MARK, '')}</span>}
        {subtitle && BONUS_MARK.test(subtitle) && (
          <span style={{ flex: 'none', background: '#FF2E88', color: '#fff', fontSize: 13.5, fontWeight: 800, padding: '3px 13px', borderRadius: 999, boxShadow: '0 0 0 3px #FFE45C', transform: 'rotate(-3deg)', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>★ בונוס</span>
        )}
      </div>
      <div style={{ fontSize: 15, lineHeight: 1.75, color: 'var(--ink-soft)', paddingInlineStart: 16, borderInlineStart: `3px solid ${color}`, marginInlineStart: 5 }}>{children}</div>
    </div>
  );
}

import { MoreOrLess } from '../components/MoreOrLess';

export function ActivityDetail() {
  const { id } = useParams();
  const activity = getActivity(id ?? '');
  const [saved, setSaved] = useState(false);
  const [chuparVals, setChuparVals] = useState<string[]>([]);
  const [chuparBusy, setChuparBusy] = useState(false);
  useDocumentTitle(activity?.title);

  useEffect(() => {
    if (id) setSaved(isFavorite(id));
    setChuparVals([]);
  }, [id]);

  function handleSave(e: React.MouseEvent<HTMLButtonElement>) {
    if (!id) return;
    const now = toggleFavorite(id);
    setSaved(now);
    if (now) burst(e.currentTarget);
  }

  if (!activity) {
    return (
      <div className="wrap" style={{ padding: '60px 0', textAlign: 'center' }}>
        <h1 style={{ fontSize: 24, fontWeight: 800 }}>הפעולה לא נמצאה</h1>
        <Link to="/" className="btn btn-outline" style={{ marginTop: 16 }}>חזרה לדף הבית</Link>
      </div>
    );
  }

  const category = getCategory(activity.categorySlug);
  const chuparim = (activity.chuparIds ?? []).map((cid) => getChupar(cid)).filter((c): c is NonNullable<typeof c> => !!c);
  const badgeLabel = activity.categorySlug === 'activities' ? getActivityDomain(activity.tags) : category?.label;

  const flowStages = assignStages(activity.flow ?? [], !!activity.game);

  return (
    <div className="wrap" style={{ paddingTop: 24, paddingBottom: 80 }}>
      <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: 'var(--ink-faint)', marginBottom: 18 }}>
        <Link to="/">בית</Link><span>›</span>
        <Link to={`/category/${activity.categorySlug}`}>{category?.label}</Link><span>›</span>
        <span style={{ color: 'var(--ink)', fontWeight: 700 }}>{activity.title}</span>
      </div>

      <div className="detail-layout">
        <div className="detail-head"><Reveal>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--bg)', border: '1px solid var(--line)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <TeenAvatar character={activity.character} size={38} />
              </div>
              <span style={{ padding: '5px 13px', borderRadius: 999, background: 'var(--flame-tint)', color: 'var(--flame-ink)', fontSize: 12.5, fontWeight: 700 }}>
                {badgeLabel}
              </span>
            </div>
            {activity.series && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: 13.5, fontWeight: 700, color: 'var(--magenta-ink)' }}>
                <span style={{ padding: '3px 10px', borderRadius: 999, background: 'var(--magenta-tint)' }}>מערך: {activity.series.title}</span>
                <span style={{ color: 'var(--ink-faint)', fontWeight: 600 }}>
                  מפגש {activity.series.part}{activity.series.total ? ` מתוך ${activity.series.total}` : ''}
                </span>
              </div>
            )}
            <h1 style={{ fontSize: 'clamp(26px, 4vw, 38px)', fontWeight: 800, marginBottom: 12, lineHeight: 1.2 }}>{activity.title}</h1>
            <p style={{ fontSize: 15.5, color: 'var(--ink-soft)', maxWidth: '58ch', marginBottom: 10 }}>{activity.description}</p>
            {activity.subtopics?.length > 0 && (
              <p className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '0 0 12px', fontSize: 13 }}>
                {activity.subtopics.slice(0, 4).map((t) => <Link key={t} to={`/topic/${encodeURIComponent(t)}`} style={{ padding: '3px 11px', borderRadius: 999, background: '#F3EEE8', color: 'var(--ink-soft)', fontWeight: 600 }}>{t}</Link>)}
              </p>
            )}
            <ViewCount kind="activity" id={activity.id} />
          </div>
        </Reveal></div>

        <div className="detail-side"><Reveal>
          <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12, height: 'fit-content' }}>
            <Row icon={<UsersIcon size={16} />} label={activity.ageLabel} />
            <Row icon={<ClockIcon size={16} />} label={`${activity.duration} דקות`} />
            <Row icon={<MapPinIcon size={16} />} label={activity.place === 'שניהם' ? 'פנים וחוץ' : activity.place} />
            <Row icon={<StarIcon size={16} />} label={`${activity.rating.toFixed(1)} דירוג מדריכים`} />
            <div style={{ height: 1, background: 'var(--line)' }} />
            <div style={{ fontSize: 13.5 }}>
              <b>שבת/חול: </b>{activity.shabbat === 'שניהם' ? 'מתאים לשניהם' : `מתאים ל${activity.shabbat} בלבד`}
            </div>
            <div style={{ fontSize: 13.5 }}>
              <b>ציוד: </b>{activity.equipment.length ? activity.equipment.join(', ') : 'ללא ציוד מיוחד'}
            </div>
            <div className="no-print detail-actions" style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <PrintButton filename={`${activity.id}.html`} title={activity.title} buildHtml={() => buildActivityPrintHtml(activity, category?.label ?? 'פעולות', [badgeLabel, activity.tags.find((t) => t !== badgeLabel)].filter(Boolean).join(' · '), chuparim.length ? { chuparim, vals: chuparVals } : undefined)} style={{ flex: 1 }} />
              <button
                className="btn btn-outline"
                onClick={handleSave}
                style={{ flex: 1, justifyContent: 'center', background: saved ? 'var(--flame-tint)' : undefined, borderColor: saved ? 'var(--flame)' : undefined }}
              >
                <HeartIcon size={15} color={saved ? 'var(--flame)' : 'currentColor'} />
                {saved ? 'נשמר בקלסר שלי' : 'שמירה בקלסר שלי'}
              </button>
            </div>
            <CopyButton
              text={activityToText(activity)}
              label="העתקת הפעולה כטקסט"
              copiedLabel="✓ הועתק — אפשר להדביק ולערוך"
            />
            <ShareButton title={activity.title} />
            <Link to={`/my/${activity.id}`} className="btn btn-outline no-print" style={{ justifyContent: 'center' }}>עותק אישי לעריכה והערות</Link>
            <Link to={`/present/${activity.id}`} className="btn btn-flame no-print" style={{ justifyContent: 'center' }}>מצב "בפעולה" — מסך גדול</Link>
          </div>
        </Reveal></div>

        <div className="detail-body">
      {activity.shabbatNote && (
        <Reveal>
          <div style={{ background: 'var(--sky-tint)', border: '1px solid var(--sky)', borderRadius: 12, padding: '14px 18px', fontSize: 14, color: 'var(--sky-ink)', marginBottom: 28 }}>
            <b>התאמה לשבת: </b>{activity.shabbatNote}
          </div>
        </Reveal>
      )}

      <Reveal>
        <div style={{ maxWidth: 760 }}>
          <Section label="מטרות">
            <ul style={{ margin: 0, paddingInlineStart: 18 }}>
              {activity.goals.map((g, i) => <li key={i} style={{ marginBottom: 6 }}>{g}</li>)}
            </ul>
          </Section>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '30px 0 18px' }}>
            <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.4, color: 'var(--ink-faint)', textTransform: 'uppercase' }}>מהלך הפעולה</h2>
            <div style={{ flex: 1, height: 1, background: 'var(--line)' }} />
          </div>

          {activity.flow && activity.flow.length > 0 ? (
            <>
              {activity.flow.map((s, i) => (
                <Section key={i} label={flowStages[i].stage + (flowStages[i].minutes ? ` (${flowStages[i].minutes})` : '')} subtitle={flowStages[i].sub} step={i + 1}>
                  {s.body && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{s.body}</p>}
                  {s.items && s.items.length > 0 && (
                    <ul style={{ margin: s.body ? '8px 0 0' : 0, paddingInlineStart: 18 }}>
                      {s.items.map((q, j) => <li key={j} style={{ marginBottom: 6 }}>{q}</li>)}
                    </ul>
                  )}
                  {s.link && (
                    <div style={{ background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 10, padding: '14px 18px', marginTop: s.body || s.items ? 10 : 0 }}>
                      <a href={s.link.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, color: 'var(--flame-ink)', textDecoration: 'underline' }}>
                        {s.link.title} ↗
                      </a>
                    </div>
                  )}
                  {s.note && <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--ink-faint)' }}>{s.note}</p>}
                </Section>
              ))}
              {activity.sourceLink && (
                <Section label="מקור חיצוני — צפייה/קריאה" step={activity.flow.length + 1}>
                  <div style={{ background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 10, padding: '14px 18px' }}>
                    <a href={activity.sourceLink.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, color: 'var(--flame-ink)', textDecoration: 'underline' }}>
                      {activity.sourceLink.title} ↗
                    </a>
                  </div>
                </Section>
              )}
            </>
          ) : (() => {
            let step = 0;
            return (
              <>
                <Section label="פתיחה" step={++step}>
                  <p style={{ margin: 0 }}>{activity.opening}</p>
                </Section>

                {activity.game && (
                  <Section label="משחק" step={++step}>
                    <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{activity.game}</p>
                  </Section>
                )}

                <Section label="מתודה" step={++step}>
                  <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{activity.method}</p>
                </Section>

                {activity.reading && (
                  <Section label="קטע קריאה" step={++step}>
                    <div style={{ background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 10, padding: '14px 18px' }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-faint)', marginBottom: 6 }}>{activity.reading.label}</div>
                      <div style={{ fontStyle: 'italic', whiteSpace: 'pre-line' }}>{activity.reading.text}</div>
                    </div>
                  </Section>
                )}

                {activity.sourceLink && (
                  <Section label="מקור חיצוני — צפייה/קריאה" step={++step}>
                    <div style={{ background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 10, padding: '14px 18px' }}>
                      <p style={{ margin: '0 0 8px', fontSize: 14 }}>
                        התוכן לא מובא כאן מטעמי זכויות יוצרים. יש לפתוח/להדפיס אותו מהמקור:
                      </p>
                      <a
                        href={activity.sourceLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontWeight: 700, color: 'var(--flame-ink)', textDecoration: 'underline' }}
                      >
                        {activity.sourceLink.title} ↗
                      </a>
                    </div>
                  </Section>
                )}

                <Section label="דיון" step={++step}>
                  <ul style={{ margin: 0, paddingInlineStart: 18 }}>
                    {activity.discussion.map((q, i) => <li key={i} style={{ marginBottom: 6 }}>{q}</li>)}
                  </ul>
                </Section>

                {activity.questions && (
                  <Section label="שאלות נוספות" step={++step}>
                    <ul style={{ margin: 0, paddingInlineStart: 18 }}>
                      {activity.questions.map((q, i) => <li key={i} style={{ marginBottom: 6 }}>{q}</li>)}
                    </ul>
                  </Section>
                )}

                <Section label="סיכום" step={++step}>
                  <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{activity.summary}</p>
                </Section>
              </>
            );
          })()}

          {chuparim.length > 0 && (
            <div style={{ marginBottom: 26 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--flame)' }} />
                <h3 style={{ fontSize: 15.5, fontWeight: 800 }}>צ׳ופר לסיום — כרטיסים להדפסה</h3>
              </div>
              <div className="card" style={{ padding: 18 }}>
                {getFields(chuparim[0]).length > 0 && (
                  <div className="no-print" style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', alignItems: 'flex-start' }}>
                    <div style={{ width: '100%', textAlign: 'center', fontSize: 13, color: 'var(--ink-faint)' }}>
                      {getFields(chuparim[0]).some((f) => f.def !== undefined) ? 'אפשר לשנות כאן שמות וכיתובים לפני ההדפסה (או להשאיר ריק ולכתוב בעט):' : 'כתבו כאן את השם שלכם, לא לכולם קוראים רוני (או השאירו ריק וכתבו בעט):'}
                    </div>
                    {getFields(chuparim[0]).map((f, i) => (
                      <label key={i} style={{ fontSize: 13.5, fontWeight: 700, display: 'flex', flexDirection: 'column', gap: 4, flex: f.long ? '1 1 100%' : '0 1 auto' }}>
                        {f.def !== undefined || f.label !== 'מילוי' ? f.label : 'השם שלכם'}:
                        {f.long ? (
                          <textarea
                            value={chuparVals[i] ?? ''}
                            placeholder={f.def}
                            rows={4}
                            onChange={(e) => setChuparVals((prev) => { const next = [...prev]; next[i] = e.target.value.slice(0, 600); return next; })}
                            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line)', fontSize: 14, fontFamily: 'inherit', width: '100%', resize: 'vertical' }}
                          />
                        ) : (
                          <input
                            value={chuparVals[i] ?? ''}
                            placeholder={f.def}
                            onChange={(e) => setChuparVals((prev) => { const next = [...prev]; next[i] = e.target.value.slice(0, 40); return next; })}
                            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line)', fontSize: 14.5, width: 190 }}
                          />
                        )}
                      </label>
                    ))}
                  </div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
                  {chuparim.map((ch) => (
                    <div key={ch.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 800 }}>{/\(לבנים\)/.test(ch.title) ? 'גרסה גברית (לבנים)' : 'גרסה נשית (לבנות)'}</div>
                      <ChuparDesign chupar={ch} maxWidth={260} values={chuparVals} />
                      <button
                        type="button"
                        className="btn btn-flame no-print"
                        disabled={chuparBusy}
                        onClick={async () => { setChuparBusy(true); await offerHtml(`${ch.id}.html`, buildChuparPrintHtml(ch, 1, window.location.origin, '', chuparVals)); setChuparBusy(false); }}
                      >
                        {chuparBusy ? 'רגע...' : `הורדה להדפסה (${copiesPerPage(ch)} בעמוד)`}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activity.guideNotes?.trim() && (
            <Section label="הסבר למדריך">
              <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{activity.guideNotes}</p>
            </Section>
          )}

          {activity.appendices && activity.appendices.length > 0 && (
            <div style={{ marginTop: 34, marginBottom: 26 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.4, color: 'var(--ink-faint)', textTransform: 'uppercase' }}>נספחים — חומרים לחלוקה/הקראה</h2>
                <div style={{ flex: 1, height: 1, background: 'var(--line)' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {activity.appendices.map((a, i) => (
                  <div key={i} className="card" style={{ padding: '16px 20px' }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--flame-ink)', marginBottom: 8 }}>
                      {/^נספח/.test(a.label) ? a.label : `נספח ${i + 1}: ${a.label}`}
                    </div>
                    <div style={{ fontSize: 14.5, lineHeight: 1.75, whiteSpace: 'pre-line' }}>{a.content}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ background: 'var(--yellow-tint)', border: '1px solid var(--yellow)', borderRadius: 12, padding: '16px 20px', fontSize: 14.5, marginTop: 8 }}>
            <b>טיפ למדריך: </b>{activity.tip}
          </div>
          <MoreOrLess activity={activity} />
          <RateActivity kind="activity" id={activity.id} />
          <Comments kind="activity" targetId={activity.id} />
        </div>
      </Reveal>
        </div>
      </div>
    </div>
  );
}

function Row({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 14 }}>
      <span style={{ color: 'var(--flame)' }}>{icon}</span>{label}
    </div>
  );
}
