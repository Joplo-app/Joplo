import { JoploError } from '@joplo-app/core';

type Heading = { level: number; title: string; line: number };

// H1 marks a new document (e.g. a plugin entry followed by its guide).
// A shorter fence, or a fence of the other kind, is part of the example.
function headings(lines: string[]): Heading[] {
  const found: Heading[] = [];
  let fence: string | undefined;
  for (const [line, text] of lines.entries()) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
    if (fence) {
      if (marker?.[1]?.startsWith(fence) && !marker[2]!.trim()) fence = undefined;
      continue;
    }
    if (marker && (marker[1]![0] === '~' || !marker[2]!.includes('`'))) {
      fence = marker[1];
      continue;
    }
    const match = /^ {0,3}(#{1,6})([ \t].*|$)/.exec(text);
    if (match) found.push({ level: match[1]!.length, title: match[2]!.replace(/[ \t]+#+[ \t]*$/, '').trim(), line });
  }
  return found;
}

export function readSkillSection(topic: string, markdown: string, opts: { sections?: boolean; section?: string }): string {
  if (!opts.sections && opts.section === undefined) return markdown;
  const lines = markdown.split(/\r?\n/);
  const all = headings(lines);
  const sections = all.filter(h => h.level > 1 && h.title);
  const command = `npx joplo skill ${topic}`;
  if (!sections.length) throw new JoploError('USAGE', `No sections in "${topic}". Read the full guide with ${command}.`);
  if (opts.sections) return sections.map(h => '#'.repeat(h.level) + ' ' + h.title).join('\n') + '\n';

  const query = opts.section!.trim().replace(/^#{2,6}[ \t]+/, '').toLowerCase();
  const hint = `Run ${command} --sections to list headings.`;
  const exact = sections.filter(h => h.title.toLowerCase() === query);
  const matches = exact.length ? exact : sections.filter(h => h.title.toLowerCase().startsWith(query));
  if (!query || !matches.length) throw new JoploError('USAGE', `Unknown section "${opts.section}" in "${topic}". ${hint}`);
  if (matches.length > 1) {
    const candidates = matches.slice(0, 5).map(h => h.title).join(' | ');
    throw new JoploError('USAGE', `Ambiguous section "${opts.section}" (${candidates}). Choose a unique heading or its parent. ${hint}`);
  }
  const heading = matches[0]!;
  const end = all.find(h => h.line > heading.line && h.level <= heading.level);
  return lines.slice(heading.line, end?.line).join('\n').trimEnd() + '\n';
}
