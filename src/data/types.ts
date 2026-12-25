export type ShabbatFit = 'שבת' | 'חול' | 'שניהם';
export type Character = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface SeriesInfo {
  title: string;
  part: number;
  total?: number;
}

export interface SourceLink {
  title: string;
  url: string;
}

export interface Appendix {
  label: string;
  content: string;
}

export interface FlowStep {
  label: string;
  body?: string;
  items?: string[];
  link?: SourceLink;
  note?: string;
}

export interface Activity {
  id: string;
  title: string;
  categorySlug: string;
  series?: SeriesInfo;
  subtopics: string[];
  ageLabel: string;
  ageMin: number;
  ageMax: number;
  duration: number;
  groupSize: string;
  equipment: string[];
  shabbat: ShabbatFit;
  place: 'פנים' | 'חוץ' | 'שניהם';
  energy: 'נמוכה' | 'בינונית' | 'גבוהה';
  depth: 'קליל' | 'בינוני' | 'עמוק';
  values: string[];
  tags: string[];
  rating: number;
  character: Character;
  description: string;
  goals: string[];
  opening: string;
  game?: string;
  method: string;
  discussion: string[];
  reading?: { label: string; text: string };
  sourceLink?: SourceLink;
  flow?: FlowStep[];
  guideNotes: string;
  questions?: string[];
  summary: string;
  tip: string;
  shabbatNote?: string;
  appendices?: Appendix[];
  chuparIds?: string[]; // צ׳ופרים מוטבעים בפעולה (עם אפשרות להוסיף שם/פרטים)
}

export interface ChuparPrint {
  shape: 'card' | 'cert' | 'ticket' | 'label' | 'tag' | 'square' | 'image' | 'imagesq' | 'imagewide' | 'wide' | 'cinema' | 'note' | 'candy' | 'lollipop' | 'heart' | 'bubble' | 'bandaid' | 'pill' | 'drop' | 'cloud' | 'balloon';
  layout: 'center' | 'split' | 'seal' | 'label' | 'poem' | 'ticket' | 'sign' | 'pharmacy' | 'cinema' | 'plain' | 'bsd';
  palette: string;
  motif: string;
  font: 'suez' | 'secular' | 'rubik' | 'amatic' | 'karantina' | 'heebo' | 'playpen' | 'alef';
  look?: string; // קומפוזיציית הכרטיס (blobs, highlight, stripe...) — ראו chuparLooks.ts
  text: string;
  sub?: string;
  // כרטיס בסגנון חוברת פעולות השבת (layout: 'bsd'): ציטוט למעלה, ברכה בשורות מתחת, חתימה וכיתוב בצד. מותר להשתמש ב־{{תווית|ברירת מחדל}} כשדה שאפשר לשנות.
  attr?: string; // מקור הציטוט, למשל (הרב דרוקמן)
  sign?: string; // שורת חתימה
  side?: string; // כיתוב אנכי בצד
  div?: 'hearts' | 'arrow' | 'wave'; // סוג הקו שמפריד בין הציטוט לברכה
  customName?: { prefix: string; placeholder: string; example: string };
}

export interface Chupar {
  id: string;
  title: string;
  budget: '₪' | '₪₪' | '₪₪₪' | 'חינם';
  prepTime: string;
  forWhom: 'אישי' | 'קבוצתי';
  kind: 'אכיל' | 'מתנה מוחשית' | 'חוויה' | 'DIY';
  description: string;
  tip: string;
  character: Character;
  designImage?: string; // תמונת תצוגה מקדימה של עיצוב מקורי (קנבה וכו'), נתיב תחת public/
  print?: ChuparPrint; // עיצוב הכרטיס להדפסה (נוצר לפי תוכן הצ׳ופר)
  occasion?: string; // למשל 'מסע': צ׳ופרים שמתאימים לאירוע מסוים
  canvaTemplateUrl?: string; // קישור "שימוש בתבנית" של קנבה — מבקרים יכולים ללחוץ ולקבל עותק עריך משלהם
}

export interface Situation {
  id: string;
  title: string;
  scenario: string;
  approach: string[];
  avoid: string[];
  tip: string;
}

export interface Method {
  id: string;
  title: string;
  suitableFor: string;
  description: string;
  howToUse: string;
  tags: string[];
}

export interface Reading {
  id: string;
  title: string;
  domain: 'אמוני' | 'ערכי' | 'שניהם';
  ageLabel: string;
  ageMin: number;
  ageMax: number;
  description: string;
  text: string;
  howToUse: string;
  source: string;
  sourceLink?: SourceLink; // לקטע חיצוני (זכויות יוצרים) — קישור מעוצב לקריאת הטקסט המלא במקור
  tags: string[];
}

export interface StaffStudy {
  id: string;
  title: string;
  series?: SeriesInfo;
  topic: string;
  duration: number;
  forWhom: string;
  description: string;
  goals: string[];
  opening: string;
  content: string;
  discussion: string[];
  takeaway: string;
  explanation?: string; // הסבר מעמיק לקטע המקור — אופציונלי, למי שרוצה להעמיק
  contentLabel?: string; // מבנה פשוט: כותרת לתוכן (למשל ״קטע קריאה״) ומתחתיו ״שאלות״
  sourceLink?: SourceLink;
}

export interface CategoryDef {
  slug: string;
  label: string;
  description: string;
  color: 'flame' | 'lime' | 'magenta' | 'sky' | 'yellow';
  icon: string;
}

export interface MovementNames {
  id: string;
  movement: string;
  intro: string;
  groups: { grade: string; name: string; slogans: string[] }[];
  fixedTitle: string | null;
  fixed: string[];
  notes: string[];
}
