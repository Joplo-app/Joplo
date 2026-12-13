import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { compile, LocalReviewWrite, localReviewStatus } from '@joplo-app/core';
import { localReviewWatcherCount, readLocalReview, writeLocalReview, localReviewFile } from '@joplo-app/core/node';
import { reviewSource } from '../../core/test/fixtures/review.ts';
import { LocalReviewHub } from '../../server/src/local-review.ts';
import { followLocalReviews, reviewSessions, watchLocalReview } from '../src/local-review.ts';
import { runCli } from '../src/cli.ts';
import { checkWithProject } from '../src/check.ts';
import { localFeedbackEvent, writeFeedbackEvent } from '../src/feedback-stream.ts';

const dirs: string[] = [];
const controllers: AbortController[] = [];
afterEach(() => {
  controllers.splice(0).forEach(c => c.abort());
  vi.unstubAllGlobals();
  dirs.splice(0).forEach(d => fs.rmSync(d, { recursive: true, force: true }));
});
const setup = () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'joplo-watch-'))); dirs.push(dir);
  const project = compile(reviewSource(), 'dev').project!;
  const hub = new LocalReviewHub(() => 'http://127.0.0.1:4790/'); hub.sync(dir, 'test-project', project);
  const session = hub.state(dir, 'f.a').session;
  const context = { scenarioId: 'f.a.main', position: 1, sceneId: project.scenarios['f.a.main']!.initial.sceneId };
  return { dir, project, hub, session, feedback: (body = 'Make the title clearer') => hub.write(dir, project, { sessionId: session.id, requestId: crypto.randomUUID(), type: 'feedback', body, context }), approve: () => hub.write(dir, project, { sessionId: session.id, requestId: crypto.randomUUID(), type: 'approved' }) };
};
const capture = () => { let out = '', err = ''; return { io: { out: (s: string) => { out += s; }, err: (s: string) => { err += s; } }, get out() { return out; }, get err() { return err; } }; };
const until = async (test: () => boolean) => { const end = Date.now() + 4000; while (!test()) { if (Date.now() > end) throw new Error('Timed out'); await new Promise(r => setTimeout(r, 20)); } };
const bContext = (project: ReturnType<typeof compile>['project'] & object) => { const sc = Object.values(project.scenarios).find(s => s.workId === 'f.b')!; return { scenarioId: sc.id, position: 0, sceneId: sc.initial.sceneId }; };
const signal = () => { const c = new AbortController(); controllers.push(c); return c; };

it('streams submitted feedback before approval and returns 0 only after approval', async () => {
  const x = setup(), io = capture(), ac = signal();
  let ended = false;
  const result = watchLocalReview(x.dir, { session: x.session.id, json: true }, io.io, ac.signal).then(code => { ended = true; return code; });
  expect(localReviewWatcherCount(x.dir, x.session.id)).toBe(1);
  x.feedback();
  await until(() => io.out.includes('feedback'));
  expect(ended).toBe(false);
  expect(JSON.parse(io.out.trim())).toMatchObject({ sessionId: x.session.id, seq: 1, type: 'feedback', workId: 'f.a', context: { route: '/', position: 1 } });
  x.approve();
  expect(await result).toBe(0);
  expect(io.out.trim().split('\n').map(l => JSON.parse(l).type)).toEqual(['feedback', 'approved']);
  expect(io.err).toContain('Watching');
  expect(localReviewWatcherCount(x.dir, x.session.id)).toBe(0);
});

it('reconnects with --after and also reads a completed session after its server stopped', async () => {
  const x = setup(); x.feedback(); x.feedback('Second page feedback'); x.approve();
  x.hub.invalidate(x.dir, 'server_stopped');
  const io = capture();
  expect(await watchLocalReview(x.dir, { session: x.session.id, after: 1, json: true }, io.io)).toBe(0);
  expect(io.out.trim().split('\n').map(l => JSON.parse(l).seq)).toEqual([2, 3]);
  const consumed = capture();
  expect(await watchLocalReview(x.dir, { session: x.session.id, after: 3, json: true }, consumed.io)).toBe(0);
  expect(consumed.out).toBe('');
});

it('refuses ambiguous options across instances and never lets B confirmation finish A', async () => {
  const x = setup(), second = new LocalReviewHub(() => 'http://127.0.0.1:4791/'); second.sync(x.dir, 'test-project', x.project);
  await expect(watchLocalReview(x.dir, { workId: 'f.a' }, capture().io)).rejects.toThrow(/Multiple local reviews/);
  const io = capture(), ac = signal();
  let ended = false;
  const result = watchLocalReview(x.dir, { session: x.session.id, json: true }, io.io, ac.signal).then(code => { ended = true; return code; });
  second.write(x.dir, x.project, { sessionId: second.state(x.dir, 'f.a').session.id, requestId: crypto.randomUUID(), type: 'approved' });
  await new Promise(r => setTimeout(r, 550));
  expect(ended).toBe(false); expect(io.out).toBe('');
  x.approve(); expect(await result).toBe(0);
});

it('two listeners have independent cursors and both receive approval', async () => {
  const x = setup(), a = capture(), b = capture(), ac = signal(); x.feedback();
  const one = watchLocalReview(x.dir, { session: x.session.id, json: true }, a.io, ac.signal);
  const two = watchLocalReview(x.dir, { session: x.session.id, after: 1, json: true }, b.io, ac.signal);
  x.approve(); expect(await Promise.all([one, two])).toEqual([0, 0]);
  expect(a.out.trim().split('\n')).toHaveLength(2); expect(b.out.trim().split('\n')).toHaveLength(1);
});

it('aborting exits 130 and leaves the review open', async () => {
  const x = setup(), ac = signal(), io = capture();
  const result = watchLocalReview(x.dir, { session: x.session.id }, io.io, ac.signal);
  ac.abort(); expect(await result).toBe(130);
  expect(localReviewStatus(readLocalReview(x.dir, x.session.id))).toBe('open');
  expect(localReviewWatcherCount(x.dir, x.session.id)).toBe(0);
});

it('source changes exit nonzero and keep the new session separate', async () => {
  const x = setup(), ac = signal(), io = capture();
  const result = watchLocalReview(x.dir, { session: x.session.id, json: true }, io.io, ac.signal);
  x.project.works['f.a']!.title = 'Revised'; x.hub.sync(x.dir, 'test-project', x.project);
  expect(await result).toBe(1);
  expect(JSON.parse(io.out.trim())).toMatchObject({ type: 'closed', reason: 'source_changed' });
  expect(reviewSessions(x.dir, { workId: 'f.a' })[0]!.id).not.toBe(x.session.id);
});

it('validates cursors, corrupt records, and paths before streaming', async () => {
  const x = setup();
  await expect(watchLocalReview(x.dir, { session: x.session.id, after: -1 }, capture().io)).rejects.toThrow(/after/);
  await expect(watchLocalReview(x.dir, { session: x.session.id, after: 1 }, capture().io)).rejects.toThrow(/after/);
  await expect(watchLocalReview(x.dir, { session: '../../other' }, capture().io)).rejects.toThrow(/Invalid/);
  writeLocalReview(localReviewFile(x.dir, x.session.id), { ...x.session, projectDir: '/another-project' });
  expect(() => reviewSessions(x.dir, { session: x.session.id })).toThrow(/Invalid local review file/);
});

it('CLI errors stay on stderr and approved replay is pure NDJSON on stdout', async () => {
  const x = setup(); let out = '', err = '';
  const deps = { stdout: (s: string) => { out += s; }, stderr: (s: string) => { err += s; } };
  expect(await runCli(['feedback', 'watch', x.dir, '--local', '--json'], deps)).toBe(2);
  expect(out).toBe(''); expect(JSON.parse(err.trim()).error.code).toBe('USAGE');
  x.feedback(); x.approve(); out = ''; err = '';
  expect(await runCli(['feedback', 'watch', x.dir, '--local', '--session', x.session.id, '--json'], deps)).toBe(0);
  expect(out.trim().split('\n').map(l => JSON.parse(l).type)).toEqual(['feedback', 'approved']);
});

it('feedback watch --local never needs cloud credentials', async () => {
  const x = setup(); x.feedback(); x.approve();
  const primary = capture();
  expect(await runCli(['feedback', 'watch', x.dir, '--local', '--session', x.session.id, '--json'], {
    stdout: primary.io.out, stderr: primary.io.err, cloud: { env: { JOPLO_API_KEY: 'invalid-on-purpose' } },
  })).toBe(0);
  expect(JSON.parse(primary.out.split('\n')[0]!)).toMatchObject({ source: 'local', eventId: `${x.session.id}:1` });
});

it('--follow streams every option of the project, keeps going after one is approved, and picks up new rounds after source edits', async () => {
  const x = setup(), io = capture(), ac = signal();
  let ended = false;
  const result = followLocalReviews(x.dir, { json: true }, io.io, ac.signal).then(code => { ended = true; return code; });
  const options = reviewSessions(x.dir).map(s => s.workId).sort();
  expect(options.length).toBeGreaterThan(1);
  // Every followed round shows an agent listening in the board.
  for (const s of reviewSessions(x.dir)) expect(localReviewWatcherCount(x.dir, s.id)).toBe(1);
  const b = x.hub.state(x.dir, 'f.b').session;
  x.hub.write(x.dir, x.project, { sessionId: b.id, requestId: crypto.randomUUID(), type: 'feedback', body: 'B needs a hint', context: bContext(x.project) });
  await until(() => io.out.includes('B needs a hint'));
  x.approve();
  await until(() => io.out.includes('"approved"'));
  await new Promise(r => setTimeout(r, 550));
  expect(ended).toBe(false);
  // A source edit closes the open round and opens a new one; the follower attaches by itself.
  x.project.works['f.b']!.title = 'Revised'; x.hub.sync(x.dir, 'test-project', x.project);
  await until(() => io.out.includes('source_changed'));
  const next = x.hub.state(x.dir, 'f.b').session;
  expect(next.id).not.toBe(b.id);
  x.hub.write(x.dir, x.project, { sessionId: next.id, requestId: crypto.randomUUID(), type: 'feedback', body: 'Round two', context: bContext(x.project) });
  await until(() => io.out.includes('Round two'));
  const events = io.out.trim().split('\n').map(l => JSON.parse(l));
  expect(new Set(events.map(e => e.eventId)).size).toBe(events.length);
  expect(events.find(e => e.body === 'Round two')).toMatchObject({ sessionId: next.id, workId: 'f.b', seq: 1 });
  expect(io.err).toContain('Following');
  ac.abort();
  expect(await result).toBe(130);
});

it('--follow ends with 1 once the board that owns the reviews has stopped', async () => {
  const x = setup(), io = capture();
  const result = followLocalReviews(x.dir, { json: true }, io.io);
  await until(() => io.err.includes('Following'));
  x.hub.invalidate(x.dir, 'server_stopped');
  for (const s of reviewSessions(x.dir, { all: true })) writeLocalReview(localReviewFile(x.dir, s.id), { ...readLocalReview(x.dir, s.id), ownerPid: 2 ** 22 + 12345 });
  expect(await result).toBe(1);
  expect(io.out).toContain('server_stopped');
  expect(io.err).toMatch(/board stopped/i);
});

it('--follow refuses an exact session or cursor and needs a running board', async () => {
  const x = setup();
  await expect(followLocalReviews(x.dir, { session: x.session.id }, capture().io)).rejects.toThrow(/--follow/);
  await expect(followLocalReviews(x.dir, { after: 2 }, capture().io)).rejects.toThrow(/--follow/);
  x.hub.invalidate(x.dir, 'server_stopped');
  await expect(followLocalReviews(x.dir, {}, capture().io)).rejects.toThrow(/joplo dev/);
  let err = '';
  expect(await runCli(['feedback', 'watch', x.dir, '--follow', '--json'], { stdout: () => {}, stderr: (s: string) => { err += s; } })).toBe(2);
  expect(JSON.parse(err.trim()).error.message).toMatch(/--local/);
});

it('--follow --once exits 0 after the first new events, so a host that only wakes the agent on exit gets them; --since resumes without replay or loss', async () => {
  const x = setup(), io = capture();
  const result = followLocalReviews(x.dir, { json: true, once: true }, io.io);
  await until(() => io.err.includes('Following'));
  x.feedback('First note');
  expect(await result).toBe(0);
  const first = io.out.trim().split('\n').map(l => JSON.parse(l));
  expect(first.map(e => e.body)).toEqual(['First note']);
  // The exit message tells the agent exactly how to resume.
  expect(io.err).toContain(`--since ${first[0].createdAt}`);
  // Feedback that arrives while the agent handles the first one is not lost, and the first is not replayed.
  await new Promise(r => setTimeout(r, 5));
  x.feedback('Arrived in between');
  const io2 = capture();
  expect(await followLocalReviews(x.dir, { json: true, once: true, since: first[0].createdAt }, io2.io)).toBe(0);
  expect(io2.out.trim().split('\n').map(l => JSON.parse(l).body)).toEqual(['Arrived in between']);
  // An approval also wakes it.
  const io3 = capture();
  const third = followLocalReviews(x.dir, { json: true, once: true, since: new Date().toISOString() }, io3.io);
  await until(() => io3.err.includes('Following'));
  x.approve();
  expect(await third).toBe(0);
  expect(JSON.parse(io3.out.trim())).toMatchObject({ type: 'approved', workId: 'f.a' });
});

it('--since must be an ISO time and --once / --since need --follow', async () => {
  const x = setup();
  await expect(followLocalReviews(x.dir, { since: 'yesterday' }, capture().io)).rejects.toThrow(/--since/);
  let err = '';
  expect(await runCli(['feedback', 'watch', x.dir, '--local', '--once', '--json'], { stdout: () => {}, stderr: (s: string) => { err += s; } })).toBe(2);
  expect(JSON.parse(err.trim()).error.message).toMatch(/--follow/);
});

it('--once ignores closed rounds from source edits (the agent own work) and still exits on the next reviewer feedback', async () => {
  const x = setup(), io = capture();
  let ended = false;
  const result = followLocalReviews(x.dir, { json: true, once: true }, io.io).then(code => { ended = true; return code; });
  await until(() => io.err.includes('Following'));
  x.project.works['f.b']!.title = 'Revised'; x.hub.sync(x.dir, 'test-project', x.project);
  await until(() => io.out.includes('source_changed'));
  await new Promise(r => setTimeout(r, 550));
  expect(ended).toBe(false);
  x.feedback('After the edit');
  expect(await result).toBe(0);
  expect(io.out).toContain('After the edit');
});

it('--once prints receipts without exiting before the next reviewer action', async () => {
  const x = setup(), io = capture(), ac = signal(); x.feedback();
  const createdAt = readLocalReview(x.dir, x.session.id).events[0]!.createdAt;
  await new Promise(r => setTimeout(r, 5));
  x.hub.write(x.dir, x.project, { sessionId: x.session.id, requestId: crypto.randomUUID(), type: 'receipt', targetEventId: `${x.session.id}:1`, status: 'addressed', note: 'Updated the title' });
  let ended = false;
  const result = followLocalReviews(x.dir, { json: true, once: true, since: createdAt }, io.io, ac.signal).then(code => { ended = true; return code; });
  await until(() => io.out.includes('"receipt"'));
  await new Promise(r => setTimeout(r, 550));
  expect(ended).toBe(false);
  expect(JSON.parse(io.out.trim())).toMatchObject({ type: 'receipt', targetEventId: `${x.session.id}:1`, status: 'addressed', note: 'Updated the title', target: null });
  x.approve(); expect(await result).toBe(0);
  expect(io.err).toContain('Received 1 reviewer event');
});

it('formats receipt details in JSON and safe text output', () => {
  const x = setup(); x.feedback();
  const saved = x.hub.write(x.dir, x.project, { sessionId: x.session.id, requestId: crypto.randomUUID(), type: 'receipt', targetEventId: `${x.session.id}:1`, status: 'deferred', note: 'Later\u001b[31m', target: { scenarioId: 'f.a.main', position: 1, sceneId: x.project.scenarios['f.a.main']!.initial.sceneId } });
  const event = localFeedbackEvent(saved.session, saved.session.events.at(-1)!);
  const json = capture(), text = capture(); writeFeedbackEvent(event, true, json.io); writeFeedbackEvent(event, false, text.io);
  expect(JSON.parse(json.out)).toMatchObject({ source: 'local', eventId: `${x.session.id}:2`, targetEventId: `${x.session.id}:1`, type: 'receipt', status: 'deferred', target: { scenarioId: 'f.a.main', position: 1 } });
  expect(text.out).toContain(`deferred → ${x.session.id}:1`);
  expect(text.out).toContain('step 1'); expect(text.out).toContain('Later'); expect(text.out).not.toContain('\u001b');
});

const replySetup = async () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'joplo-reply-cli-'))); dirs.push(root);
  const dir = path.join(root, 'project'), home = path.join(root, 'home'); fs.mkdirSync(home);
  fs.cpSync('examples/invite', dir, { recursive: true, filter: source => !/[/\\](dist|node_modules|\.joplo)([/\\]|$)/.test(source) });
  fs.symlinkSync(path.resolve('node_modules'), path.join(root, 'node_modules'));
  const project = (await checkWithProject(dir)).project!;
  const hub = new LocalReviewHub(() => 'http://127.0.0.1:4790/'); hub.sync(dir, 'test', project);
  const workId = 'invite.a-modal', scenarioId = 'invite.a-modal.success';
  const old = hub.state(dir, workId).session;
  hub.write(dir, project, { sessionId: old.id, requestId: crypto.randomUUID(), type: 'feedback', body: 'Explain recovery', context: { scenarioId, position: 1, sceneId: project.scenarios[scenarioId]!.initial.sceneId } });
  hub.invalidate(dir, 'source_changed'); hub.sync(dir, 'test', project);
  const current = hub.state(dir, workId).session;
  // Exercise CLI parsing, compilation, BoardClient serialization and the real Hub with an in-memory HTTP transport.
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (new URL(url).pathname === '/__joplo/ping') return Response.json({ joplo: true, pid: process.pid });
    try { return Response.json(hub.write(dir, project, LocalReviewWrite.parse(JSON.parse(String(init?.body))))); }
    catch (error) { const e = error as { code: string; message: string }; return Response.json({ error: { code: e.code, message: e.message } }, { status: 409 }); }
  });
  fs.writeFileSync(path.join(home, 'server.json'), JSON.stringify({ port: 4790, pid: process.pid, token: 'test-token' }));
  const cli = async (args: string[]) => {
    const io = capture(); const code = await runCli(['feedback', 'reply', dir, ...args], { stdout: io.io.out, stderr: io.io.err, cloud: { env: { JOPLO_HOME: home } } });
    return { code, out: io.out, err: io.err };
  };
  return { dir, project, hub, old, current, workId, scenarioId, cli, args: ['--local', '--event', `${old.id}:1`, '--status', 'addressed'] };
};

it('feedback reply infers the original work and writes an idempotent receipt to its current round', { timeout: 20_000 }, async () => {
  const x = await replySetup(), requestId = crypto.randomUUID();
  const args = [...x.args, '--scenario', x.scenarioId, '--position', '1', '--note', '  Recovery explained  ', '--request-id', requestId, '--format', 'json'];
  const first = await x.cli(args); expect(first.code, first.out + first.err).toBe(0);
  expect(JSON.parse(first.out).data).toMatchObject({ sessionId: x.current.id, type: 'receipt', requestId, state: { session: { events: [{ type: 'receipt', targetEventId: `${x.old.id}:1`, targetBody: 'Explain recovery', note: 'Recovery explained', status: 'addressed', target: { scenarioId: x.scenarioId, position: 1 } }] } } });
  expect((await x.cli(args)).code).toBe(0);
  expect(x.hub.state(x.dir, x.workId).session.events).toHaveLength(1);
  const changed = await x.cli([...args, '--note', 'Different']);
  expect(changed.code).toBe(1); expect(JSON.parse(changed.out).error.code).toBe('IDEMPOTENCY_MISMATCH');
  const text = await x.cli([...x.args, '--work', x.workId, '--status', 'deferred', '--format', 'text']);
  expect(text.code, text.err).toBe(0); expect(text.out).toContain(`Replied to ${x.old.id}:1 in ${x.current.id}`);
  expect(x.hub.state(x.dir, x.workId).session.events.at(-1)).toMatchObject({ target: null, note: null, status: 'deferred' });
  expect((await x.cli([...x.args, '--session', x.current.id, '--status', 'declined'])).code).toBe(0);
});

it('feedback reply validates paired locations, ownership, bounds, statuses, and explicit sessions', { timeout: 20_000 }, async () => {
  const x = await replySetup();
  for (const [extra, code] of [
    [['--scenario', x.scenarioId], 'USAGE'], [['--position', '1'], 'USAGE'], [['--scene', 'missing'], 'USAGE'],
    [['--scenario', x.scenarioId, '--position', '9999'], 'USAGE'], [['--scenario', 'missing', '--position', '0'], 'INVALID_REFERENCE'],
    [['--status', 'pending'], 'USAGE'], [['--event', `${x.old.id}:0`], 'USAGE'], [['--session', x.old.id], 'REVISION_CONFLICT'],
    [['--scenario', 'invite.b-page.success', '--position', '0'], 'INVALID_REFERENCE'], [['--request-id', 'invalid'], 'USAGE'],
  ] as const) {
    const result = await x.cli([...x.args, ...extra, '--format', 'json']);
    expect(result.code, result.out + result.err).toBe(code === 'USAGE' ? 2 : 1); expect(JSON.parse(result.out).error.code, extra.join(' ')).toBe(code);
  }
  const other = new LocalReviewHub(() => 'http://127.0.0.1:4791/'); other.sync(x.dir, 'test', x.project);
  const ambiguous = await x.cli([...x.args, '--format', 'json']);
  expect(ambiguous.code).toBe(2); expect(JSON.parse(ambiguous.out).error.message).toContain('Multiple local reviews');
  expect((await x.cli([...x.args, '--session', x.current.id, '--format', 'json'])).code).toBe(0);
});

it('核心统一忽略旧版本，显式 CLI 会话选择保留重新发起提示', () => {
  const x = setup();
  const before = reviewSessions(x.dir, { all: true });
  const id = `rv_${crypto.randomBytes(16).toString('hex')}`;
  const file = localReviewFile(x.dir, id);
  writeLocalReview(file, { ...x.session, id, v: 1 });
  expect(reviewSessions(x.dir, { all: true })).toEqual(before);
  expect(() => reviewSessions(x.dir, { session: id })).toThrowError(expect.objectContaining({ code: 'NOT_FOUND', message: expect.stringMatching(/older version of Joplo.*start a new review/i) }));
  expect(fs.existsSync(file)).toBe(true);
});

it('独立作品的空功能归属在反馈流与 watch 回放中保持为空', async () => {
  const x = setup(); x.feedback(); x.approve();
  const saved = readLocalReview(x.dir, x.session.id);
  writeLocalReview(localReviewFile(x.dir, saved.id), { ...saved, featureId: null, featureName: null, workId: 'intro', workTitle: 'Intro' });
  const io = capture();
  expect(await watchLocalReview(x.dir, { session: saved.id, json: true }, io.io)).toBe(0);
  expect(io.out.trim().split('\n').map(line => JSON.parse(line))).toEqual([
    expect.objectContaining({ type: 'feedback', featureId: null, workId: 'intro' }),
    expect.objectContaining({ type: 'approved', featureId: null, workId: 'intro' }),
  ]);
});
