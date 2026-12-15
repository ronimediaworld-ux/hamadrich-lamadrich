import { useCallback, useEffect, useRef, useState } from 'react';
import { applyOp, coalesce, EMPTY_STATE, type Op, type State } from './purimOps';

// מצב מערכת שוק פורים: תמיד נשמר במכשיר, ואם הקבוצה מחוברת לקוד, גם מסתנכרן דרך השרת עם כל מי שיש לו את הקוד.
const CODE_KEY = 'purim-market-code';
const CODE_RE = /^[a-z0-9]{10,24}$/;
const stateKey = (code: string | null) => (code ? `purim-market-v1:${code}` : 'purim-market-v1');

function loadState(code: string | null): State {
  try {
    const raw = localStorage.getItem(stateKey(code));
    return raw ? { ...EMPTY_STATE, ...JSON.parse(raw) } : EMPTY_STATE;
  } catch {
    return EMPTY_STATE;
  }
}

function initialCode(): string | null {
  try {
    const q = new URLSearchParams(window.location.search).get('code');
    const c = (q || localStorage.getItem(CODE_KEY) || '').toLowerCase();
    return CODE_RE.test(c) ? c : null;
  } catch {
    return null;
  }
}

export type SyncStatus = 'local' | 'ok' | 'offline' | 'notfound';

export function usePurimSync() {
  const [code, setCode] = useState<string | null>(initialCode);
  const [s, setS] = useState<State>(() => loadState(initialCode()));
  const [status, setStatus] = useState<SyncStatus>(() => (initialCode() ? 'ok' : 'local'));
  const queue = useRef<Op[]>([]);
  const inflight = useRef(false);
  const ver = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const codeRef = useRef(code);
  codeRef.current = code;

  useEffect(() => {
    try { localStorage.setItem(stateKey(code), JSON.stringify(s)); } catch { /* אחסון מלא */ }
  }, [s, code]);

  const flush = useCallback(async () => {
    const c = codeRef.current;
    if (!c || inflight.current || queue.current.length === 0) return;
    const ops = queue.current;
    queue.current = [];
    inflight.current = true;
    try {
      const res = await fetch(`/api/purim/${c}/ops`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ops }), keepalive: true });
      if (res.status === 404) { setStatus('notfound'); return; }
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      ver.current = data.v;
      setStatus('ok');
      if (queue.current.length === 0) setS(data.state);
    } catch {
      queue.current = [...ops, ...queue.current];
      setStatus('offline');
    } finally {
      inflight.current = false;
      if (queue.current.length > 0 && codeRef.current) {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(flush, 2500);
      }
    }
  }, []);

  const pull = useCallback(async () => {
    const c = codeRef.current;
    if (!c) return;
    if (inflight.current || queue.current.length > 0) { void flush(); return; }
    try {
      const res = await fetch(`/api/purim/${c}?since=${ver.current}`, { cache: 'no-store' });
      if (res.status === 404) { setStatus('notfound'); return; }
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setStatus('ok');
      if (!data.same && queue.current.length === 0 && !inflight.current) { ver.current = data.v; setS({ ...EMPTY_STATE, ...data.state }); }
    } catch {
      setStatus('offline');
    }
  }, [flush]);

  useEffect(() => {
    if (!code) return undefined;
    ver.current = 0;
    void pull();
    const id = window.setInterval(() => { void pull(); }, 5000);
    const onVisible = () => { if (document.visibilityState === 'visible') void pull(); };
    const onHide = () => { void flush(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', onHide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', onHide);
    };
  }, [code, pull, flush]);

  const dispatch = useCallback((op: Op) => {
    setS((prev) => applyOp(prev, op));
    if (codeRef.current) {
      queue.current = coalesce(queue.current, op);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, 350);
    }
  }, [flush]);

  // יצירת קבוצה נוספת (ריקה): מותרת רק מתוך קבוצה קיימת. לא עוברים אליה, רק מקבלים את הקוד שלה.
  const createGroup = useCallback(async (): Promise<string | null> => {
    const from = codeRef.current;
    if (!from) return null;
    try {
      const res = await fetch('/api/purim/new', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from }) });
      if (!res.ok) return null;
      return (await res.json()).code as string;
    } catch {
      return null;
    }
  }, []);

  const joinShare = useCallback(async (input: string): Promise<boolean> => {
    const raw = input.trim().toLowerCase();
    const c = (raw.match(/code=([a-z0-9]+)/)?.[1] ?? raw).replace(/[^a-z0-9]/g, '');
    if (!CODE_RE.test(c)) return false;
    try {
      const res = await fetch(`/api/purim/${c}`, { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      localStorage.setItem(CODE_KEY, c);
      ver.current = data.v;
      setS({ ...EMPTY_STATE, ...data.state });
      setCode(c);
      setStatus('ok');
      return true;
    } catch {
      return false;
    }
  }, []);

  const leaveShare = useCallback(() => {
    localStorage.removeItem(CODE_KEY);
    queue.current = [];
    window.location.assign('/purim-market');
  }, []);

  return { s, dispatch, code, status, createGroup, joinShare, leaveShare };
}
