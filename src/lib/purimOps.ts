// פעולות על מצב מערכת שוק פורים. אותן פעולות מורצות מקומית ונשלחות לשרת (שמירה משותפת), וכך שני מכשירים לא דורסים זה את זה.
export interface CustomTask { id: string; text: string }
export interface Donation { id: string; amount: number; source: string; method: string; date: string }
export interface State {
  funds: Donation[];
  done: Record<string, boolean>;
  owner: Record<string, string>;
  custom: Record<string, CustomTask[]>;
  notes: Record<string, string>;
  fields: Record<string, string>;
  edits: Record<string, string>;
  hidden: Record<string, boolean>;
}
export type MapName = 'done' | 'owner' | 'notes' | 'fields' | 'edits' | 'hidden';
export type Op =
  | { t: 'set'; m: MapName; k: string; v: string | boolean | null }
  | { t: 'add'; a: 'custom'; g: string; item: CustomTask }
  | { t: 'add'; a: 'funds'; item: Donation }
  | { t: 'rm'; a: 'custom'; g: string; id: string }
  | { t: 'rm'; a: 'funds'; id: string }
  | { t: 'clear'; m: 'edits' | 'hidden' }
  | { t: 'reset' };

export const EMPTY_STATE: State = { funds: [], done: {}, owner: {}, custom: {}, notes: {}, fields: {}, edits: {}, hidden: {} };

export function applyOp(s: State, op: Op): State {
  switch (op.t) {
    case 'reset':
      return EMPTY_STATE;
    case 'clear':
      return { ...s, [op.m]: {} };
    case 'set': {
      const map = { ...(s[op.m] as Record<string, string | boolean>) };
      if (op.v === null || op.v === false) delete map[op.k]; else map[op.k] = op.v;
      return { ...s, [op.m]: map } as State;
    }
    case 'add':
      if (op.a === 'funds') return (s.funds ?? []).some((f) => f.id === op.item.id) ? s : { ...s, funds: [op.item, ...(s.funds ?? [])] };
      return (s.custom[op.g] ?? []).some((x) => x.id === op.item.id) ? s : { ...s, custom: { ...s.custom, [op.g]: [...(s.custom[op.g] ?? []), op.item] } };
    case 'rm':
      if (op.a === 'funds') return { ...s, funds: (s.funds ?? []).filter((f) => f.id !== op.id) };
      return { ...s, custom: { ...s.custom, [op.g]: (s.custom[op.g] ?? []).filter((x) => x.id !== op.id) } };
  }
}

// מאחד פעולות שמחליפות אחת את השנייה (הקלדה רציפה באותו שדה) כדי לשלוח פחות לשרת
export function coalesce(queue: Op[], next: Op): Op[] {
  if (next.t === 'set') {
    return [...queue.filter((o) => !(o.t === 'set' && o.m === next.m && o.k === next.k)), next];
  }
  if (next.t === 'reset') return [next];
  return [...queue, next];
}
