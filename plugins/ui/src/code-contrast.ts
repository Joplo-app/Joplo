/** Only mark a common context when all alternatives actually show code.
 * Compare tokens without trimming, executing, or interpreting the language. */
export function codeContrast(lines: readonly (string | undefined)[]) {
  if (lines.length < 2 || lines.some(line => !line)) return null;
  const parts = lines.map(line => line!.match(/[\p{L}\p{M}\p{N}_$]+|\s+|./gu)!);
  const first = parts[0]!;
  const min = Math.min(...parts.map(tokens => tokens.length));
  let start = 0, end = 0;
  while (start < min && parts.every(tokens => tokens[start] === first[start])) start++;
  while (start + end < min && parts.every(tokens => tokens.at(-end - 1) === first.at(-end - 1))) end++;
  if (start + end === 0) return null;
  const ranges = parts.map(tokens => ({
    before: tokens.slice(0, start).join(''),
    change: tokens.slice(start, tokens.length - end).join(''),
    after: tokens.slice(tokens.length - end).join(''),
  }));
  return ranges.some(range => range.change.trim()) ? ranges : null;
}
