/**
 * Static validator for optional authoring-side `narrative-plan.yaml` files.
 * Zero external YAML dependency: parses the strict YAML subset used by Joplo narrative plans
 * with 1-based line numbers, then cross-checks claims, prerequisites, sources, and slice/step references
 * against the compiled Joplo Project IR (including real `playSequence` ordering).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { playSequence, scenariosOf, sliceKey, type Diagnostic, type Project, type Scenario } from '@joplo-app/core';

const FILE = 'narrative-plan.yaml';

class YamlParseError extends Error {
  readonly line: number;
  constructor(message: string, line: number) {
    super(message);
    this.line = line;
  }
}

type LineRecord = { line: number; text: string; indent: number };

const nodeLines = new WeakMap<object, number>();
const keyLines = new WeakMap<object, Map<string, number>>();

function lineOf(obj: unknown, key?: string): number {
  if (obj && typeof obj === 'object') {
    if (key) {
      const m = keyLines.get(obj);
      const kl = m?.get(key);
      if (kl !== undefined) return kl;
    }
    const nl = nodeLines.get(obj);
    if (nl !== undefined) return nl;
  }
  return 1;
}

function stripComment(raw: string, line: number): string {
  let quote: '"' | "'" | null = null;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
    if (quote === '"') {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') quote = null;
      continue;
    }
    if (quote === "'") {
      if (ch === "'" && raw[i + 1] === "'") {
        i++;
      } else if (ch === "'") {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '#' && (i === 0 || raw[i - 1] === ' ' || raw[i - 1] === '\t')) {
      return raw.slice(0, i).trimEnd();
    }
  }
  if (quote !== null) throw new YamlParseError(`Unterminated ${quote} string`, line);
  return raw.trimEnd();
}

function tokenizeLines(source: string): LineRecord[] {
  const rawLines = source.replace(/\r\n?/g, '\n').split('\n');
  const out: LineRecord[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const lineNo = i + 1;
    const raw = rawLines[i]!;
    let indent = 0;
    while (indent < raw.length) {
      if (raw[indent] === ' ') indent++;
      else if (raw[indent] === '\t') throw new YamlParseError('Tab indentation is not allowed in narrative-plan.yaml; use spaces', lineNo);
      else break;
    }
    const cleaned = stripComment(raw.slice(indent), lineNo).trim();
    if (!cleaned || cleaned === '---' || cleaned === '...') continue;
    out.push({ line: lineNo, text: cleaned, indent });
  }
  return out;
}

function parseQuoted(text: string, start: number, line: number): { value: string; next: number } {
  const quote = text[start] as '"' | "'";
  let out = '';
  let i = start + 1;
  while (i < text.length) {
    const ch = text[i]!;
    if (quote === '"') {
      if (ch === '\\') {
        const next = text[i + 1];
        if (next === undefined) throw new YamlParseError('Trailing backslash in double-quoted string', line);
        if (next === 'n') out += '\n';
        else if (next === 't') out += '\t';
        else if (next === 'r') out += '\r';
        else if (next === '"' || next === '\\' || next === '/') out += next;
        else out += next;
        i += 2;
        continue;
      }
      if (ch === '"') return { value: out, next: i + 1 };
      out += ch;
      i++;
    } else {
      if (ch === "'" && text[i + 1] === "'") {
        out += "'";
        i += 2;
        continue;
      }
      if (ch === "'") return { value: out, next: i + 1 };
      out += ch;
      i++;
    }
  }
  throw new YamlParseError(`Unterminated ${quote} string`, line);
}

function parseScalar(raw: string, line: number): unknown {
  const text = raw.trim();
  if (!text) return '';
  if (text[0] === '"' || text[0] === "'") {
    const parsed = parseQuoted(text, 0, line);
    if (text.slice(parsed.next).trim()) throw new YamlParseError(`Unexpected trailing characters after quoted string`, line);
    return parsed.value;
  }
  if (text === 'true') return true;
  if (text === 'false') return false;
  if (text === 'null' || text === '~') return null;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text)) return Number(text);
  return text;
}

function parseFlow(text: string, start: number, line: number): { value: unknown; next: number } {
  const skipWs = (idx: number) => {
    while (idx < text.length && (text[idx] === ' ' || text[idx] === '\t')) idx++;
    return idx;
  };
  let i = skipWs(start);
  const ch = text[i];
  if (ch === '[') {
    const arr: unknown[] = [];
    nodeLines.set(arr, line);
    i = skipWs(i + 1);
    if (text[i] === ']') return { value: arr, next: i + 1 };
    while (i < text.length) {
      const item = parseFlow(text, i, line);
      arr.push(item.value);
      i = skipWs(item.next);
      if (text[i] === ',') {
        i = skipWs(i + 1);
        if (text[i] === ']') return { value: arr, next: i + 1 };
        continue;
      }
      if (text[i] === ']') return { value: arr, next: i + 1 };
      throw new YamlParseError('Expected "," or "]" inside flow sequence', line);
    }
    throw new YamlParseError('Unterminated "[" flow sequence', line);
  }
  if (ch === '{') {
    const obj: Record<string, unknown> = {};
    const km = new Map<string, number>();
    nodeLines.set(obj, line);
    keyLines.set(obj, km);
    i = skipWs(i + 1);
    if (text[i] === '}') return { value: obj, next: i + 1 };
    while (i < text.length) {
      let key: string;
      if (text[i] === '"' || text[i] === "'") {
        const q = parseQuoted(text, i, line);
        key = q.value;
        i = skipWs(q.next);
      } else {
        const ks = i;
        while (i < text.length && text[i] !== ':' && text[i] !== '}' && text[i] !== ',') i++;
        key = text.slice(ks, i).trim();
        i = skipWs(i);
      }
      if (!key || text[i] !== ':') throw new YamlParseError('Expected "key: value" inside flow mapping', line);
      i = skipWs(i + 1);
      const val = parseFlow(text, i, line);
      obj[key] = val.value;
      km.set(key, line);
      i = skipWs(val.next);
      if (text[i] === ',') {
        i = skipWs(i + 1);
        if (text[i] === '}') return { value: obj, next: i + 1 };
        continue;
      }
      if (text[i] === '}') return { value: obj, next: i + 1 };
      throw new YamlParseError('Expected "," or "}" inside flow mapping', line);
    }
    throw new YamlParseError('Unterminated "{" flow mapping', line);
  }
  if (ch === '"' || ch === "'") {
    return parseQuoted(text, i, line);
  }
  const begin = i;
  while (i < text.length && text[i] !== ',' && text[i] !== ']' && text[i] !== '}') i++;
  const raw = text.slice(begin, i).trim();
  if (!raw) throw new YamlParseError('Empty value inside flow collection', line);
  return { value: parseScalar(raw, line), next: i };
}

function parseInlineValue(raw: string, line: number): unknown {
  const text = raw.trim();
  if (text[0] === '[' || text[0] === '{') {
    const parsed = parseFlow(text, 0, line);
    if (text.slice(parsed.next).trim()) throw new YamlParseError('Unexpected trailing characters after flow collection', line);
    return parsed.value;
  }
  return parseScalar(text, line);
}

/** Find key/value colon separator outside quotes: ":" followed by space or end-of-line. */
function findMapColon(text: string): number {
  let quote: '"' | "'" | null = null;
  let escaped = false;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quote === '"') {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') quote = null;
      continue;
    }
    if (quote === "'") {
      if (ch === "'" && text[i + 1] === "'") i++;
      else if (ch === "'") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    else if (ch === ':' && depth === 0 && (i + 1 === text.length || text[i + 1] === ' ')) return i;
  }
  return -1;
}

function unquoteKey(raw: string, line: number): string {
  const t = raw.trim();
  if (t[0] === '"' || t[0] === "'") {
    const q = parseQuoted(t, 0, line);
    if (t.slice(q.next).trim()) throw new YamlParseError('Unexpected characters after quoted key', line);
    return q.value;
  }
  return t;
}

function isSeqLine(text: string): boolean {
  return text === '-' || text.startsWith('- ');
}

export function parseSimpleYaml(source: string): unknown {
  const lines = tokenizeLines(source);
  if (!lines.length) return null;
  let cursor = 0;

  const parseBlock = (minIndent: number): unknown => {
    const cur = lines[cursor];
    if (!cur) return null;
    if (isSeqLine(cur.text)) return parseSeq(cur.indent);
    if (findMapColon(cur.text) >= 0) return parseMap(cur.indent);
    if (cur.indent < minIndent) return null;
    cursor++;
    return parseInlineValue(cur.text, cur.line);
  };

  const parseSeq = (seqIndent: number): unknown[] => {
    const arr: unknown[] = [];
    nodeLines.set(arr, lines[cursor]!.line);
    while (cursor < lines.length) {
      const rec = lines[cursor]!;
      if (rec.indent < seqIndent) break;
      if (rec.indent > seqIndent || !isSeqLine(rec.text)) {
        throw new YamlParseError(`Unexpected indentation or non-sequence line inside sequence`, rec.line);
      }
      const rest = rec.text === '-' ? '' : rec.text.slice(2).trim();
      const itemIndent = rec.indent + 2;
      cursor++;
      if (!rest) {
        const next = lines[cursor];
        if (next && next.indent > rec.indent) arr.push(parseBlock(next.indent));
        else arr.push(null);
        continue;
      }
      const colon = findMapColon(rest);
      if (colon >= 0) {
        const obj: Record<string, unknown> = {};
        const km = new Map<string, number>();
        nodeLines.set(obj, rec.line);
        keyLines.set(obj, km);
        const key = unquoteKey(rest.slice(0, colon), rec.line);
        if (!key) throw new YamlParseError('Empty mapping key in sequence item', rec.line);
        const valText = rest.slice(colon + 1).trim();
        km.set(key, rec.line);
        if (valText) {
          obj[key] = parseInlineValue(valText, rec.line);
        } else {
          const next = lines[cursor];
          if (next && (next.indent > itemIndent || (next.indent === itemIndent && isSeqLine(next.text)))) {
            obj[key] = parseBlock(next.indent);
          } else {
            obj[key] = null;
          }
        }
        // Consume sibling keys aligned at itemIndent (or deeper-nested first sibling indent).
        if (cursor < lines.length && lines[cursor]!.indent >= itemIndent && !isSeqLine(lines[cursor]!.text)) {
          const mapIndent = lines[cursor]!.indent;
          parseMapInto(obj, km, mapIndent);
        }
        arr.push(obj);
      } else {
        arr.push(parseInlineValue(rest, rec.line));
      }
    }
    return arr;
  };

  const parseMapInto = (obj: Record<string, unknown>, km: Map<string, number>, mapIndent: number) => {
    while (cursor < lines.length) {
      const rec = lines[cursor]!;
      if (rec.indent < mapIndent) break;
      if (rec.indent > mapIndent) throw new YamlParseError('Unexpected extra indentation inside mapping', rec.line);
      if (isSeqLine(rec.text)) break;
      const colon = findMapColon(rec.text);
      if (colon < 0) throw new YamlParseError('Expected "key: value" mapping entry', rec.line);
      const key = unquoteKey(rec.text.slice(0, colon), rec.line);
      if (!key) throw new YamlParseError('Empty mapping key', rec.line);
      const valText = rec.text.slice(colon + 1).trim();
      cursor++;
      km.set(key, rec.line);
      if (valText) {
        obj[key] = parseInlineValue(valText, rec.line);
      } else {
        const next = lines[cursor];
        if (!next || next.indent < mapIndent) {
          obj[key] = null;
        } else if (next.indent === mapIndent && isSeqLine(next.text)) {
          obj[key] = parseSeq(next.indent);
        } else if (next.indent > mapIndent) {
          obj[key] = parseBlock(next.indent);
        } else {
          obj[key] = null;
        }
      }
    }
  };

  const parseMap = (mapIndent: number): Record<string, unknown> => {
    const obj: Record<string, unknown> = {};
    const km = new Map<string, number>();
    nodeLines.set(obj, lines[cursor]!.line);
    keyLines.set(obj, km);
    parseMapInto(obj, km, mapIndent);
    return obj;
  };

  const result = parseBlock(lines[0]!.indent);
  if (cursor < lines.length) {
    throw new YamlParseError('Unexpected trailing content after root YAML document', lines[cursor]!.line);
  }
  return result;
}

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const asString = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const asStringList = (v: unknown): string[] | null => {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) return null;
  const out: string[] = [];
  for (const item of v) {
    const s = asString(item);
    if (!s) return null;
    out.push(s);
  }
  return out;
};

type PlanBeat = {
  id: string;
  claimIds: string[];
  requires: string[];
  introduce: string[];
  stepKeys: string[];
  line: number;
};

type PlanScene = {
  id: string;
  sliceKey: string;
  beats: PlanBeat[];
  line: number;
};

function selectTargetWorkId(project: Project, declaredWork: string | null, selectedWorkId: string | undefined, sceneSliceKeys: string[]): { workId: string | null; skip?: boolean; error?: string } {
  const workIds = Object.keys(project.works);
  if (!workIds.length) return { workId: null };

  if (declaredWork) {
    const matched = workIds.find(id => id === declaredWork || project.works[id]?.key === declaredWork) ?? null;
    if (!matched) return { workId: null, error: `narrative.work "${declaredWork}" does not match any compiled work in this project` };
    if (selectedWorkId && matched !== selectedWorkId) return { workId: null, skip: true };
    return { workId: matched };
  }

  if (selectedWorkId && project.works[selectedWorkId]) return { workId: selectedWorkId };
  if (workIds.length === 1) return { workId: workIds[0]! };

  // Match the unique work that covers the declared slice_keys when a multi-work repo has one plan.
  if (sceneSliceKeys.length) {
    const matches = workIds.filter(wid => {
      const keys = new Set(scenariosOf(project, wid).map(sc => sliceKey(sc)));
      return sceneSliceKeys.every(k => keys.has(k));
    });
    if (matches.length === 1) return { workId: matches[0]! };
  }
  return { workId: workIds[0]! };
}

/**
 * Validate `narrative-plan.yaml` at project root against the compiled Project IR.
 * Silently returns [] when `narrative-plan.yaml` is absent.
 */
export function validateNarrativePlan(root: string, project: Project, selectedWorkId?: string): Diagnostic[] {
  const planPath = join(root, FILE);
  if (!existsSync(planPath)) return [];

  const diagnostics: Diagnostic[] = [];
  const err = (code: string, message: string, line: number) => {
    const source: Diagnostic['source'] =
      code === 'NARRATIVE_REFERENCE_UNKNOWN' ? 'reference'
      : code === 'NARRATIVE_PLAN_INVALID' ? 'schema'
      : 'structure';
    diagnostics.push({ severity: 'error', code, message, source, at: `${FILE}:${Math.max(1, line)}:1` });
  };

  let parsed: unknown;
  try {
    parsed = parseSimpleYaml(readFileSync(planPath, 'utf8'));
  } catch (e) {
    const line = e instanceof YamlParseError ? e.line : 1;
    err('NARRATIVE_PLAN_INVALID', `Failed to parse ${FILE}: ${e instanceof Error ? e.message : String(e)}`, line);
    return diagnostics;
  }

  if (!isRecord(parsed) || !isRecord(parsed.narrative)) {
    err('NARRATIVE_PLAN_INVALID', `${FILE} must contain a top-level "narrative:" mapping`, lineOf(parsed, 'narrative'));
    return diagnostics;
  }
  const narrative = parsed.narrative;

  const sourceIds = new Set<string>();
  if (narrative.source_refs !== undefined && narrative.source_refs !== null) {
    if (!Array.isArray(narrative.source_refs)) {
      err('NARRATIVE_PLAN_INVALID', 'narrative.source_refs must be a list of { id, title } objects', lineOf(narrative, 'source_refs'));
    } else {
      for (const item of narrative.source_refs) {
        if (!isRecord(item) || !asString(item.id)) {
          err('NARRATIVE_PLAN_INVALID', 'Each narrative.source_refs item must be an object with a non-empty string id', lineOf(item));
          continue;
        }
        sourceIds.add(asString(item.id)!);
      }
    }
  }

  const assumedKnown = new Set<string>();
  if (narrative.audience !== undefined && narrative.audience !== null) {
    if (!isRecord(narrative.audience)) {
      err('NARRATIVE_PLAN_INVALID', 'narrative.audience must be a mapping', lineOf(narrative, 'audience'));
    } else if (narrative.audience.assumed_known !== undefined && narrative.audience.assumed_known !== null) {
      const list = asStringList(narrative.audience.assumed_known);
      if (!list) err('NARRATIVE_PLAN_INVALID', 'narrative.audience.assumed_known must be a list of concept IDs', lineOf(narrative.audience, 'assumed_known'));
      else for (const id of list) assumedKnown.add(id);
    }
  }

  const VALID_KINDS = new Set(['source_fact', 'observed_execution', 'inference', 'proposal', 'illustrative_model', 'unknown']);
  const VALID_IMPORTANCE = new Set(['critical', 'high', 'medium', 'low']);
  const claims = new Map<string, { importance: string; kind?: string; sourceRefs: string[]; coveredBy: string[]; line: number }>();
  if (narrative.claims !== undefined && narrative.claims !== null) {
    if (!Array.isArray(narrative.claims)) {
      err('NARRATIVE_PLAN_INVALID', 'narrative.claims must be a list of claim objects', lineOf(narrative, 'claims'));
    } else {
      for (const item of narrative.claims) {
        if (!isRecord(item) || !asString(item.id)) {
          err('NARRATIVE_PLAN_INVALID', 'Each claim must be an object with a non-empty string id', lineOf(item));
          continue;
        }
        const id = asString(item.id)!;
        if (claims.has(id)) {
          err('NARRATIVE_PLAN_INVALID', `Duplicate claim id "${id}"`, lineOf(item, 'id'));
          continue;
        }
        const srefs = asStringList(item.source_refs);
        const cov = asStringList(item.covered_by);
        const importance = asString(item.importance) ?? 'medium';
        const kind = asString(item.kind);
        if (item.importance !== undefined && !VALID_IMPORTANCE.has(importance)) {
          err('NARRATIVE_PLAN_INVALID', `Claim "${id}" importance must be one of: critical, high, medium, low`, lineOf(item, 'importance'));
        }
        if (item.kind !== undefined && (!kind || !VALID_KINDS.has(kind))) {
          err('NARRATIVE_PLAN_INVALID', `Claim "${id}" kind must be one of: source_fact, observed_execution, inference, proposal, illustrative_model, unknown`, lineOf(item, 'kind'));
        }
        if (!srefs) err('NARRATIVE_PLAN_INVALID', `Claim "${id}" source_refs must be a list of source IDs`, lineOf(item, 'source_refs'));
        if (!cov) err('NARRATIVE_PLAN_INVALID', `Claim "${id}" covered_by must be a list of scene IDs`, lineOf(item, 'covered_by'));
        if (kind === 'source_fact' && (srefs ?? []).length === 0) {
          err('NARRATIVE_PLAN_INVALID', `Claim "${id}" has kind "source_fact" and requires at least one source_refs entry`, lineOf(item, 'source_refs'));
        }
        claims.set(id, {
          importance,
          ...(kind ? { kind } : {}),
          sourceRefs: srefs ?? [],
          coveredBy: cov ?? [],
          line: lineOf(item),
        });
      }
    }
  }

  const concepts = new Map<string, { requires: string[]; line: number }>();
  if (narrative.concepts !== undefined && narrative.concepts !== null) {
    if (!Array.isArray(narrative.concepts)) {
      err('NARRATIVE_PLAN_INVALID', 'narrative.concepts must be a list of { id, requires? } objects', lineOf(narrative, 'concepts'));
    } else {
      for (const item of narrative.concepts) {
        if (!isRecord(item) || !asString(item.id)) {
          err('NARRATIVE_PLAN_INVALID', 'Each concept must be an object with a non-empty string id', lineOf(item));
          continue;
        }
        const id = asString(item.id)!;
        if (concepts.has(id)) {
          err('NARRATIVE_PLAN_INVALID', `Duplicate concept id "${id}"`, lineOf(item, 'id'));
          continue;
        }
        const reqs = asStringList(item.requires);
        if (!reqs) err('NARRATIVE_PLAN_INVALID', `Concept "${id}" requires must be a list of concept IDs`, lineOf(item, 'requires'));
        concepts.set(id, { requires: reqs ?? [], line: lineOf(item) });
      }
    }
  }

  const scenes: PlanScene[] = [];
  const sceneIds = new Set<string>();
  if (narrative.scenes !== undefined && narrative.scenes !== null) {
    if (!Array.isArray(narrative.scenes)) {
      err('NARRATIVE_PLAN_INVALID', 'narrative.scenes must be a list of scene objects', lineOf(narrative, 'scenes'));
    } else {
      for (const item of narrative.scenes) {
        if (!isRecord(item) || !asString(item.id) || !asString(item.slice_key)) {
          err('NARRATIVE_PLAN_INVALID', 'Each scene must be an object with string id and slice_key', lineOf(item));
          continue;
        }
        const id = asString(item.id)!;
        const sk = asString(item.slice_key)!;
        sceneIds.add(id);
        const beats: PlanBeat[] = [];
        if (item.beats !== undefined && item.beats !== null) {
          if (!Array.isArray(item.beats)) {
            err('NARRATIVE_PLAN_INVALID', `Scene "${id}" beats must be a list`, lineOf(item, 'beats'));
          } else {
            for (const b of item.beats) {
              if (!isRecord(b) || !asString(b.id)) {
                err('NARRATIVE_PLAN_INVALID', `Each beat in scene "${id}" must be an object with a string id`, lineOf(b));
                continue;
              }
              const bid = asString(b.id)!;
              const claimIds = asStringList(b.claim_ids);
              const reqs = asStringList(b.requires);
              const intro = asStringList(b.introduce);
              const stepKeys = asStringList(b.step_keys);
              if (!claimIds) err('NARRATIVE_PLAN_INVALID', `Beat "${bid}" claim_ids must be a list of strings`, lineOf(b, 'claim_ids'));
              if (!reqs) err('NARRATIVE_PLAN_INVALID', `Beat "${bid}" requires must be a list of strings`, lineOf(b, 'requires'));
              if (!intro) err('NARRATIVE_PLAN_INVALID', `Beat "${bid}" introduce must be a list of strings`, lineOf(b, 'introduce'));
              if (!stepKeys) err('NARRATIVE_PLAN_INVALID', `Beat "${bid}" step_keys must be a list of strings`, lineOf(b, 'step_keys'));
              beats.push({
                id: bid,
                claimIds: claimIds ?? [],
                requires: reqs ?? [],
                introduce: intro ?? [],
                stepKeys: stepKeys ?? [],
                line: lineOf(b),
              });
            }
          }
        }
        scenes.push({ id, sliceKey: sk, beats, line: lineOf(item) });
      }
    }
  }

  const declaredWork = asString(narrative.work);
  const target = selectTargetWorkId(project, declaredWork, selectedWorkId, scenes.map(s => s.sliceKey));
  if (target.skip) return [];
  if (target.error) {
    err('NARRATIVE_REFERENCE_UNKNOWN', target.error, lineOf(narrative, 'work'));
    return diagnostics;
  }
  const workId = target.workId;
  const workScenarios = workId ? scenariosOf(project, workId) : [];
  const scenarioBySliceKey = new Map<string, Scenario>(workScenarios.map(sc => [sliceKey(sc), sc]));

  // 1. Validate references across claims, concepts, scenes, beats, and validation checks.
  const allConceptIds = new Set<string>([...assumedKnown, ...concepts.keys()]);

  for (const [cid, claim] of claims) {
    for (const sr of claim.sourceRefs) {
      if (!sourceIds.has(sr)) {
        err('NARRATIVE_REFERENCE_UNKNOWN', `Claim "${cid}" references unknown source_ref "${sr}"`, claim.line);
      }
    }
    for (const sid of claim.coveredBy) {
      if (!sceneIds.has(sid)) {
        err('NARRATIVE_REFERENCE_UNKNOWN', `Claim "${cid}" covered_by references unknown scene "${sid}"`, claim.line);
      }
    }
  }

  for (const [id, concept] of concepts) {
    for (const req of concept.requires) {
      if (!allConceptIds.has(req)) {
        err('NARRATIVE_REFERENCE_UNKNOWN', `Concept "${id}" requires unknown concept "${req}" (declare it in audience.assumed_known or concepts)`, concept.line);
      }
    }
  }

  for (const scene of scenes) {
    const sc = scenarioBySliceKey.get(scene.sliceKey);
    if (workId && !sc) {
      err('NARRATIVE_REFERENCE_UNKNOWN', `Scene "${scene.id}" slice_key "${scene.sliceKey}" does not match any scenario in work "${workId}"`, scene.line);
    }
    const validStepKeys = new Set((sc?.steps ?? []).map(st => st.key).filter((k): k is string => Boolean(k)));
    for (const beat of scene.beats) {
      for (const cid of beat.claimIds) {
        if (!claims.has(cid)) {
          err('NARRATIVE_REFERENCE_UNKNOWN', `Beat "${beat.id}" references unknown claim "${cid}"`, beat.line);
        }
      }
      for (const req of beat.requires) {
        if (!allConceptIds.has(req)) {
          err('NARRATIVE_REFERENCE_UNKNOWN', `Beat "${beat.id}" requires unknown concept "${req}"`, beat.line);
        }
      }
      for (const intro of beat.introduce) {
        if (!allConceptIds.has(intro)) {
          err('NARRATIVE_REFERENCE_UNKNOWN', `Beat "${beat.id}" introduces undeclared concept "${intro}" (declare it in narrative.concepts)`, beat.line);
        }
      }
      for (const sk of beat.stepKeys) {
        if (sc && !validStepKeys.has(sk)) {
          err('NARRATIVE_REFERENCE_UNKNOWN', `Beat "${beat.id}" references unknown step_key "${sk}" in slice "${scene.sliceKey}"`, beat.line);
        }
      }
    }
  }

  if (Array.isArray(narrative.validation)) {
    for (const item of narrative.validation) {
      if (!isRecord(item)) continue;
      const cid = asString(item.claim_id);
      if (cid && !claims.has(cid)) {
        err('NARRATIVE_REFERENCE_UNKNOWN', `Validation entry references unknown claim_id "${cid}"`, lineOf(item, 'claim_id'));
      }
    }
  }

  // 2. Detect prerequisite cycles in narrative.concepts.
  const visitState = new Map<string, 'visiting' | 'done'>();
  const stack: string[] = [];
  const reportedCycles = new Set<string>();
  const dfs = (id: string) => {
    const state = visitState.get(id);
    if (state === 'done') return;
    if (state === 'visiting') {
      const startIdx = stack.indexOf(id);
      const cycle = [...stack.slice(startIdx), id].join(' -> ');
      if (!reportedCycles.has(cycle)) {
        reportedCycles.add(cycle);
        err('NARRATIVE_PREREQUISITE_CYCLE', `Circular concept prerequisite detected: ${cycle}`, concepts.get(id)?.line ?? 1);
      }
      return;
    }
    const c = concepts.get(id);
    if (!c) return;
    visitState.set(id, 'visiting');
    stack.push(id);
    for (const req of c.requires) dfs(req);
    stack.pop();
    visitState.set(id, 'done');
  };
  for (const id of concepts.keys()) dfs(id);

  // 3. Walk mainline playSequence order: check prerequisite availability & critical claim coverage.
  // Optional slices (autoplay: false) are excluded from playSequence, so they cannot satisfy mainline prerequisites or critical claims.
  const mainlineScenarios = workId ? playSequence(project, workId) : [];
  const mainlineSliceKeys = new Set(mainlineScenarios.map(sc => sliceKey(sc)));
  const sceneBySlice = new Map<string, PlanScene[]>();
  for (const scene of scenes) {
    const list = sceneBySlice.get(scene.sliceKey) ?? [];
    list.push(scene);
    sceneBySlice.set(scene.sliceKey, list);
  }

  const known = new Set<string>(assumedKnown);
  const mainlineCoveredClaims = new Set<string>();
  const mainlineSceneIds = new Set<string>();

  for (const sc of mainlineScenarios) {
    const sk = sliceKey(sc);
    const matchingScenes = sceneBySlice.get(sk) ?? [];
    const stepIndexByKey = new Map<string, number>();
    sc.steps.forEach((st, idx) => { if (st.key) stepIndexByKey.set(st.key, idx); });
    const sliceHasKeyedSteps = stepIndexByKey.size > 0;
    for (const scene of matchingScenes) {
      mainlineSceneIds.add(scene.id);
      // Order beats by their earliest actual compiled step index (not YAML declaration order)
      // so a YAML plan cannot declare "introduce on later step" above "use on earlier step" to bypass prerequisite checks.
      const orderedBeats = scene.beats
        .map((beat, yamlIdx) => {
          const indices = beat.stepKeys.map(k => stepIndexByKey.get(k)).filter((n): n is number => n !== undefined);
          return { beat, yamlIdx, stepIdx: indices.length ? Math.min(...indices) : Number.POSITIVE_INFINITY, hasBoundStep: indices.length > 0 };
        })
        .sort((a, b) => (a.stepIdx !== b.stepIdx ? a.stepIdx - b.stepIdx : a.yamlIdx - b.yamlIdx));
      for (const { beat, hasBoundStep } of orderedBeats) {
        // Require a real bound mainline step_key when the compiled slice uses keyed steps (reject phantom empty-beat claim coverage).
        if (!sliceHasKeyedSteps || hasBoundStep) {
          for (const cid of beat.claimIds) mainlineCoveredClaims.add(cid);
        }
        for (const req of beat.requires) {
          if (allConceptIds.has(req) && !known.has(req)) {
            err(
              'NARRATIVE_PREREQUISITE_GAP',
              `Beat "${beat.id}" in mainline scene "${scene.id}" (${scene.sliceKey}) requires concept "${req}" before it is introduced on the mainline`,
              beat.line,
            );
          }
        }
        for (const intro of beat.introduce) {
          const def = concepts.get(intro);
          if (def) {
            for (const req of def.requires) {
              if (allConceptIds.has(req) && !known.has(req)) {
                err(
                  'NARRATIVE_PREREQUISITE_GAP',
                  `Concept "${intro}" introduced in beat "${beat.id}" (${scene.sliceKey}) requires "${req}", which is not yet established on the mainline`,
                  beat.line,
                );
              }
            }
          }
        }
        for (const intro of beat.introduce) known.add(intro);
      }
    }
  }

  // Also flag critical claims not covered on any mainline beat (optional autoplay: false branches do not count).
  for (const [cid, claim] of claims) {
    if (claim.importance !== 'critical') continue;
    const coveredByMainlineScene = claim.coveredBy.some(sid => mainlineSceneIds.has(sid));
    const hasMainlineBeat = mainlineCoveredClaims.has(cid);
    const anySceneHasBeats = scenes.some(s => mainlineSliceKeys.has(s.sliceKey) && s.beats.length > 0);
    if ((anySceneHasBeats && !hasMainlineBeat) || (!anySceneHasBeats && !coveredByMainlineScene)) {
      err(
        'NARRATIVE_CLAIM_UNCOVERED',
        `Critical claim "${cid}" is not covered by any mainline scene/beat (optional autoplay: false branches cannot cover critical claims)`,
        claim.line,
      );
    }
  }

  return diagnostics;
}
