import { Fragment, type ReactNode } from 'react';

// ה-AI מחזיר סימוני Markdown (###, **, *). כאן הופכים אותם לעיצוב, כדי שלא יוצגו כסימנים בצ'אט.

const HEADING = /^\s{0,3}#{1,6}\s+(.*)$/;
const BULLET = /^(\s*)[-*•]\s+(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const INLINE = /\*\*(.+?)\*\*|\*(?!\s)([^*\n]*?[^*\s])\*|`([^`\n]+)`/;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = text;
  for (let m = INLINE.exec(rest); m; m = INLINE.exec(rest)) {
    if (m.index > 0) out.push(rest.slice(0, m.index));
    const key = out.length;
    if (m[1] !== undefined) out.push(<strong key={key}>{inline(m[1])}</strong>);
    else if (m[2] !== undefined) out.push(<em key={key}>{inline(m[2])}</em>);
    else out.push(<Fragment key={key}>{m[3]}</Fragment>);
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest) out.push(rest);
  return out;
}

function plainInline(text: string): string {
  let result = text;
  for (let m = INLINE.exec(result); m; m = INLINE.exec(result)) {
    result = result.slice(0, m.index) + (m[1] ?? m[2] ?? m[3]) + result.slice(m.index + m[0].length);
  }
  return result;
}

export function formatChatText(content: string): ReactNode[] {
  const lines = content.split('\n');
  return lines.map((line, i) => {
    const newline = i < lines.length - 1 ? '\n' : '';
    if (RULE.test(line)) return <Fragment key={i}>{newline}</Fragment>;
    const heading = HEADING.exec(line);
    if (heading) return <Fragment key={i}><strong>{inline(heading[1])}</strong>{newline}</Fragment>;
    const bullet = BULLET.exec(line);
    if (bullet) return <Fragment key={i}>{bullet[1]}• {inline(bullet[2])}{newline}</Fragment>;
    return <Fragment key={i}>{inline(line)}{newline}</Fragment>;
  });
}

// לכפתור ההעתקה: אותו טקסט בלי הסימנים
export function plainChatText(content: string): string {
  return content
    .split('\n')
    .map((line) => {
      if (RULE.test(line)) return '';
      const heading = HEADING.exec(line);
      if (heading) return plainInline(heading[1]);
      const bullet = BULLET.exec(line);
      if (bullet) return `${bullet[1]}• ${plainInline(bullet[2])}`;
      return plainInline(line);
    })
    .join('\n');
}
