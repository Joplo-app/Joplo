import { installFixturePlugins } from '../../../scripts/test/fixtures.ts';
import { fixtureConfigSource } from '../../../scripts/test/fixtures.ts';
/**
 * 一个进程、多个项目（D39）：注册表、server.json、再次 joplo dev 只注册不另起进程、新接口的 Host/Origin/令牌、
 * 删除记录不删文件、按项目的编译与选中、导出（图片 / 视频，注入假的 Playwright）。
 * JOPLO_HOME 一律指向临时目录。
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import * as vite from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { JoploError, localReviewStatus } from '@joplo-app/core';
import { listLocalReviews } from '@joplo-app/core/node';
import { attachToRunning, createHub, startDev, type Hub } from '../src/dev.ts';
import { Registry, clearProjectServerInfo, projectIdOf, projectServerInfoFile, readProjectServerInfo, readServerInfo, serverInfoFile, writeProjectServerInfo, writeServerInfo, writeSettings } from '../src/home.ts';
import { missingError } from '../src/export-runtime.ts';

vi.mock('vite', async importOriginal => {
  const actual = await importOriginal<typeof import('vite')>();
  return { ...actual, createServer: vi.fn(actual.createServer) };
});

const EXAMPLE = path.resolve(import.meta.dirname, '../../../examples/invite');
const tmp = (p: string) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));
const copy = () => {
  const d = tmp('joplo-hub-');
  fs.cpSync(EXAMPLE, d, { recursive: true, filter: (s) => !/[/\\](\.joplo|dist|node_modules|exports)([/\\]|$)/.test(s.slice(EXAMPLE.length)) });
  installFixturePlugins(d);
  return d;
};
const minimal = (name: string) => {
  const d = tmp('joplo-min-');
  fs.writeFileSync(path.join(d, 'joplo.config.ts'), fixtureConfigSource(`import { config } from '@joplo-app/kit';\nexport default config({ name: ${JSON.stringify(name)} });\n`));
  return d;
};

function req(port: number, opts: { method?: string; path: string; headers?: Record<string, string>; body?: string }): Promise<{ status: number; body: any; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method: opts.method ?? 'GET', path: opts.path, headers: { host: `127.0.0.1:${port}`, ...opts.headers } }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks);
        let body: any = raw;
        if (/json|event-stream/.test(String(res.headers['content-type']))) {
          const text = raw.toString('utf8');
          try {
            body = JSON.parse(text);
          } catch {
            body = text;
          }
        }
        resolve({ status: res.statusCode!, body, headers: res.headers });
      });
    });
    r.on('error', reject);
    if (opts.body !== undefined) r.write(opts.body);
    r.end();
  });
}
const json = (token: string, extra: Record<string, string> = {}) => ({ 'content-type': 'application/json', 'x-joplo-token': token, ...extra });
const until = async (fn: () => boolean | Promise<boolean>, ms = 20000) => {
  const t = Date.now();
  while (!(await fn())) {
    if (Date.now() - t > ms) throw new Error('等待超时');
    await new Promise((r) => setTimeout(r, 50));
  }
};

describe('注册表与 server.json', () => {
  it('projects.json 原子写入、按最近打开排序；删除只改记录', () => {
    const home = tmp('joplo-home-');
    const r = new Registry(home);
    const a = minimal('甲');
    const b = minimal('乙');
    r.touch(a, '甲');
    r.touch(b, '乙');
    expect(r.list().map((x) => x.name)).toEqual(['乙', '甲']);
    r.touch(a);
    expect(r.list().map((x) => x.name)).toEqual(['甲', '乙']);
    expect(fs.readdirSync(home).filter((f) => f.endsWith('.tmp'))).toEqual([]);
    expect(r.remove(a)).toBe(true);
    expect(r.list().map((x) => x.dir)).toEqual([b]);
    expect(fs.existsSync(path.join(a, 'joplo.config.ts'))).toBe(true);
    // 损坏的文件视为空列表，不抛错
    fs.writeFileSync(r.file, '{nope');
    expect(r.list()).toEqual([]);
  });

  it('server.json 权限 0600', () => {
    const home = tmp('joplo-home-');
    writeServerInfo(home, { port: 1234, pid: process.pid, token: 't' });
    expect(fs.statSync(serverInfoFile(home)).mode & 0o777).toBe(0o600);
    expect(readServerInfo(home)).toEqual({ port: 1234, pid: process.pid, token: 't' });
  });
});

describe('explicit createHub multi-project API (legacy discovery)', () => {
  const home = tmp('joplo-home-');
  let a: string;
  let b: string;
  let first: Hub;
  let port: number;
  let token: string;
  beforeAll(async () => {
    a = copy();
    b = minimal('第二个项目');
    first = await createHub({ port: 0, home, startedIn: a, log: () => undefined });
    await first.addProject(a).slot!.ready;
    const info = readServerInfo(home)!;
    port = info.port;
    token = info.token;
  }, 60_000);
  afterAll(async () => {
    await first?.close();
    for (const d of [a, b]) fs.rmSync(d, { recursive: true, force: true });
  });

  it('explicit legacy attachment adds a project to a multi-project hub', async () => {
    expect(listLocalReviews(a).some(s => localReviewStatus(s) === 'open')).toBe(true);
    expect(readServerInfo(home)!.pid).toBe(process.pid);
    const second = (await attachToRunning(home, b, () => undefined))!;
    expect(new URL(second.url).port).toBe(String(port));
    expect(second.url).toContain(`#/${projectIdOf(b)}`);
    const list = (await req(port, { path: '/__joplo/projects' })).body.projects;
    expect(list.map((p: { dir: string }) => p.dir).sort()).toEqual([a, b].sort());
    // 注册表里两个都在，最近打开的在前
    expect(new Registry(home).list().map((r) => r.dir)).toEqual([b, a]);
    expect((await req(port, { path: '/__joplo/ping' })).body).toMatchObject({ joplo: true, pid: process.pid });
  }, 60_000);

  it('加入已运行的看板：提示写出它的 Joplo 版本和启动目录；版本不一致时多一行警告和处理办法', async () => {
    const version = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../package.json'), 'utf8')).version as string;
    expect((await req(port, { path: '/__joplo/ping' })).body).toMatchObject({ joplo: true, pid: process.pid, version });
    expect(readServerInfo(home)).toMatchObject({ version, dir: a });
    const same: string[] = [];
    await attachToRunning(home, b, (s) => same.push(s));
    expect(same.join('\n')).toContain(`Joined the running board: Joplo ${version}, started in ${a} (pid ${process.pid})`);
    expect(same.join('\n')).not.toContain('!');
    const skew: string[] = [];
    await attachToRunning(home, b, (s) => skew.push(s), '9.9.9');
    const warn = skew.find((s) => s.includes('!'));
    expect(warn).toContain(`runs Joplo ${version}, this project uses 9.9.9`);
    expect(warn).toContain(`kill ${process.pid}`);
  }, 60_000);

  it('注册接口：没有或错误令牌 403、错误 Origin 403、错误 Content-Type 415、目录不存在 404', async () => {
    const body = JSON.stringify({ dir: b });
    expect((await req(port, { method: 'POST', path: '/__joplo/projects', headers: { 'content-type': 'application/json' }, body })).status).toBe(403);
    expect((await req(port, { method: 'POST', path: '/__joplo/projects', headers: json('nope'), body })).status).toBe(403);
    expect((await req(port, { method: 'POST', path: '/__joplo/projects', headers: json(token, { origin: 'http://evil.example' }), body })).status).toBe(403);
    expect((await req(port, { method: 'POST', path: '/__joplo/projects', headers: { ...json(token), 'content-type': 'text/plain' }, body })).status).toBe(415);
    expect((await req(port, { method: 'POST', path: '/__joplo/projects', headers: json(token), body: JSON.stringify({ dir: '/nope/never' }) })).status).toBe(404);
    expect((await req(port, { method: 'POST', path: '/__joplo/projects', headers: json(token), body: JSON.stringify({ dir: 'relative' }) })).status).toBe(400);
    expect((await req(port, { path: '/__joplo/projects', headers: { host: 'evil.example' } })).status).toBe(403);
  });

  it('按项目编译与选中：第二个项目的 IR 独立；selection 写入各自的 .joplo/', async () => {
    const idA = projectIdOf(a);
    const idB = projectIdOf(b);
    const irB = (await req(port, { path: `/__joplo/p/${idB}/ir` })).body;
    expect(irB).toMatchObject({ projectId: idB, ok: true });
    expect(irB.project.name).toBe('第二个项目');
    const irA = (await req(port, { path: `/__joplo/p/${idA}/ir` })).body;
    expect(Object.keys(irA.project.scenarios)).toContain('invite.a-modal.success');
    const sel = { workId: 'invite.a-modal', scenarioId: 'invite.a-modal.success', position: 0, sceneId: 'invite.a-modal@/members', nodeId: 'btn_invite' };
    const put = await req(port, { method: 'PUT', path: `/__joplo/p/${idA}/selection`, headers: json(token), body: JSON.stringify({ selection: sel }) });
    expect(put.status).toBe(200);
    expect(JSON.parse(fs.readFileSync(path.join(a, '.joplo/selection.json'), 'utf8')).nodeId).toBe('btn_invite');
    expect(fs.existsSync(path.join(b, '.joplo/selection.json'))).toBe(false);
    expect((await req(port, { path: '/__joplo/p/nope-000000/ir' })).status).toBe(404);
  });

  it('删除记录：需要令牌；只删 projects.json 里的记录，不删项目文件', async () => {
    const idB = projectIdOf(b);
    expect((await req(port, { method: 'DELETE', path: `/__joplo/projects/${idB}` })).status).toBe(403);
    const before = fs.readdirSync(b).sort();
    const r = await req(port, { method: 'DELETE', path: `/__joplo/projects/${idB}`, headers: { 'x-joplo-token': token, origin: `http://127.0.0.1:${port}` } });
    expect(r.status).toBe(200);
    expect(new Registry(home).list().map((x) => x.dir)).toEqual([a]);
    expect(fs.readdirSync(b).sort()).toEqual(before);
    expect((await req(port, { path: `/__joplo/p/${idB}/ir` })).status).toBe(404);
  });

  it('目录被移走的项目在列表里标为 missing', async () => {
    const gone = minimal('会被删除');
    const reg = await req(port, { method: 'POST', path: '/__joplo/projects', headers: json(token), body: JSON.stringify({ dir: gone }) });
    expect(reg.status).toBe(200);
    await until(async () => (await req(port, { path: '/__joplo/projects' })).body.projects.find((p: { dir: string }) => p.dir === gone)?.status === 'ok');
    fs.rmSync(gone, { recursive: true, force: true });
    const row = (await req(port, { path: '/__joplo/projects' })).body.projects.find((p: { dir: string }) => p.dir === gone);
    expect(row.status).toBe('missing');
  });

  it('打开编辑器：只接受项目内的源文件；直接访问 /__open-in-editor 被拒绝', async () => {
    const id = projectIdOf(a);
    expect((await req(port, { path: '/__open-in-editor?file=/etc/passwd' })).status).toBe(403);
    expect((await req(port, { method: 'POST', path: `/__joplo/p/${id}/open`, headers: json(token), body: JSON.stringify({ at: '../../etc/passwd:1:1' }) })).status).toBe(400);
    expect((await req(port, { method: 'POST', path: `/__joplo/p/${id}/open`, headers: json('nope'), body: JSON.stringify({ at: 'joplo.config.ts:1:1' }) })).status).toBe(403);
  });
});

describe('启动边界', () => {
  it('stale project discovery is replaced and removed on close', async () => {
    const home = tmp('joplo-home-');
    const d = minimal('新');
    writeProjectServerInfo(d, { port: 1, pid: 2 ** 22 + 12345, token: 'stale' });
    const h = await startDev({ projectDir: d, port: 0, home, log: () => undefined });
    try {
      expect(h.attached).toBe(false);
      expect(readProjectServerInfo(d)).toMatchObject({ pid: process.pid, dir: d });
      expect(readProjectServerInfo(d)!.token).not.toBe('stale');
      expect(readServerInfo(home)).toBeNull();
    } finally {
      await h.close();
    }
    expect(readProjectServerInfo(d)).toBeNull();
  }, 60_000);

  it('two projects own independent ports and discovery, retain user settings, and survive the other closing', async () => {
    const home = tmp('joplo-home-'), a = copy(), b = minimal('B');
    writeSettings(home, { version: 1, theme: 'clean', font: 'sans' });
    const first = await startDev({ projectDir: a, home, version: '0.9.0', log: () => undefined });
    let second: Awaited<ReturnType<typeof startDev>> | undefined;
    try {
      second = await startDev({ projectDir: b, home, version: '0.9.0', log: () => undefined });
      const ai = readProjectServerInfo(a)!, bi = readProjectServerInfo(b)!;
      expect([first.attached, second.attached]).toEqual([false, false]);
      expect(ai.port).not.toBe(bi.port);
      expect(ai.token).not.toBe(bi.token);
      for (const [dir, info] of [[a, ai], [b, bi]] as const) {
        expect(fs.statSync(projectServerInfoFile(dir)).mode & 0o777).toBe(0o600);
        expect(info).toMatchObject({ pid: process.pid, version: '0.9.0', dir });
        expect((await req(info.port, { path: '/__joplo/ping' })).body.version).toBe('0.9.0');
        expect((await req(info.port, { path: '/__joplo/projects' })).body.projects.map((p: { dir: string }) => p.dir)).toEqual([dir]);
        expect((await req(info.port, { path: '/__joplo/settings' })).body.settings).toMatchObject({ theme: 'clean', font: 'sans' });
      }
      expect(readServerInfo(home)).toBeNull();
      expect(fs.existsSync(path.join(home, 'projects.json'))).toBe(false);
      const crossProject = await req(ai.port, { method: 'POST', path: '/__joplo/projects', headers: json(ai.token), body: JSON.stringify({ dir: b }) });
      expect(crossProject).toMatchObject({ status: 400, body: { error: { code: 'USAGE', message: expect.stringContaining('one project') } } });
      expect((await req(ai.port, { path: '/__joplo/projects' })).body.projects.map((p: { dir: string }) => p.dir)).toEqual([a]);
      expect(listLocalReviews(a).length).toBeGreaterThan(0);
      await first.close();
      expect(readProjectServerInfo(a)).toBeNull();
      expect(readProjectServerInfo(b)).toEqual(bi);
      expect((await req(bi.port, { path: '/__joplo/ping' })).status).toBe(200);
    } finally {
      await second?.close();
      await first.close();
    }
    expect(readProjectServerInfo(b)).toBeNull();
  }, 60_000);

  it.each([undefined, '0.8.0', '0.9.0', '9.0.0'])('ignores global board version %s without registering or stopping it', async (version) => {
    const home = tmp('joplo-home-'), dir = minimal('Independent');
    const old = await createHub({ home, port: 0, version: version ?? '0.2.6', log: () => undefined, watch: false });
    if (version === undefined) {
      const info = readServerInfo(home)!;
      delete info.version;
      writeServerInfo(home, info);
    }
    new Registry(home).touch(minimal('Legacy record'));
    const globalInfo = fs.readFileSync(serverInfoFile(home), 'utf8');
    const globalProjects = fs.readFileSync(path.join(home, 'projects.json'), 'utf8');
    let handle: Awaited<ReturnType<typeof startDev>> | undefined;
    try {
      handle = await startDev({ projectDir: dir, home, version: '0.9.0', log: () => undefined });
      expect(handle.attached).toBe(false);
      expect(readProjectServerInfo(dir)!.port).not.toBe(old.port);
      expect((await req(old.port, { path: '/__joplo/ping' })).status).toBe(200);
      expect(old.projects().map(p => p.dir)).not.toContain(dir);
      expect(fs.readFileSync(serverInfoFile(home), 'utf8')).toBe(globalInfo);
      expect(fs.readFileSync(path.join(home, 'projects.json'), 'utf8')).toBe(globalProjects);
      await handle.close();
      expect(fs.readFileSync(serverInfoFile(home), 'utf8')).toBe(globalInfo);
    } finally { await handle?.close(); await old.close(); }
  }, 60_000);

  it('skips an occupied default port without touching the listener; an explicit port stays strict', async () => {
    const blocker = http.createServer((_req, res) => res.end('still running'));
    await new Promise<void>((resolve, reject) => { blocker.once('error', reject); blocker.listen(0, '127.0.0.1', resolve); });
    const occupiedPort = (blocker.address() as { port: number }).port;
    const create = (await vi.importActual<typeof import('vite')>('vite')).createServer;
    const attempts: number[] = [];
    // Remap default candidates to isolated sockets so this test never claims a user's board port.
    const spy = vi.mocked(vite.createServer).mockImplementation(async config => {
      if (config?.server?.port !== undefined) {
        attempts.push(config.server.port);
        return create({ ...config, server: { ...config.server, port: config.server.port === 4790 ? occupiedPort : 0 } });
      }
      return create(config);
    });
    const home = tmp('joplo-home-'), dir = minimal('Fallback'), logs: string[] = [];
    let handle: Awaited<ReturnType<typeof startDev>> | undefined;
    try {
      handle = await startDev({ projectDir: dir, home, log: s => logs.push(s) });
      expect(attempts).toEqual([4790, 4791]);
      expect(handle.attached).toBe(false);
      expect(logs.join('\n')).toContain(`http://127.0.0.1:${readProjectServerInfo(dir)!.port}/`);
      expect((await req(occupiedPort, { path: '/' })).status).toBe(200);
      spy.mockImplementation(create);
      await expect(startDev({ projectDir: minimal('Explicit'), port: occupiedPort, home, log: () => undefined })).rejects.toMatchObject({ code: 'USAGE', details: { code: 'EADDRINUSE' }, message: expect.stringContaining(String(occupiedPort)) });
      expect((await req(occupiedPort, { path: '/' })).status).toBe(200);
    } finally {
      spy.mockImplementation(create);
      await handle?.close();
      await new Promise<void>(resolve => blocker.close(() => resolve()));
    }
  }, 60_000);

  it('falls back to a system-assigned port after 4790 through 4820 are occupied', async () => {
    const create = (await vi.importActual<typeof import('vite')>('vite')).createServer, attempts: number[] = [];
    const spy = vi.mocked(vite.createServer).mockImplementation(async config => {
      if (config?.server?.port) {
        attempts.push(config.server.port);
        return { listen: async () => { throw Object.assign(new Error('occupied'), { code: 'EADDRINUSE' }); }, close: async () => undefined } as unknown as vite.ViteDevServer;
      }
      if (config?.server?.port === 0) attempts.push(0);
      return create(config);
    });
    let handle: Awaited<ReturnType<typeof startDev>> | undefined;
    try {
      const dir = minimal('System port');
      handle = await startDev({ projectDir: dir, home: tmp('joplo-home-'), log: () => undefined });
      expect(attempts).toEqual([...Array.from({ length: 31 }, (_, i) => 4790 + i), 0]);
      expect((await req(readProjectServerInfo(dir)!.port, { path: '/__joplo/ping' })).status).toBe(200);
    } finally { spy.mockImplementation(create); await handle?.close(); }
  }, 60_000);

  it('project cleanup preserves discovery owned by another pid', () => {
    const dir = minimal('Successor');
    const info = { port: 1234, pid: process.ppid, token: 'successor' };
    writeProjectServerInfo(dir, info);
    clearProjectServerInfo(dir, process.pid);
    expect(readProjectServerInfo(dir)).toEqual(info);
    clearProjectServerInfo(dir, process.ppid);
    expect(readProjectServerInfo(dir)).toBeNull();
    expect(fs.readdirSync(path.join(dir, '.joplo'))).toEqual([]);
  });
});

describe('导出', () => {
  let hub: Hub;
  let dir: string;
  let id: string;
  let release: () => void = () => undefined;
  const calls: { url: string; out: string }[] = [];
  const missingPw = async () => {
    throw missingError();
  };
  beforeAll(async () => {
    dir = copy();
    hub = await createHub({
      port: 0,
      log: () => undefined,
      watch: false,
      exportDeps: {
        loadPlaywright: missingPw,
        recordVideo: async ({ url, out, total, progress }) => {
          calls.push({ url, out });
          if (url.includes('fail')) throw new JoploError('RENDER_FAILED', 'x');
          for (let i = 1; i <= total; i++) progress(i);
          await new Promise<void>((r) => (release = r));
          fs.writeFileSync(out, 'webm');
        },
      },
    });
    const r = hub.addProject(dir);
    id = r.id;
    await r.slot!.ready;
  }, 60_000);
  afterAll(async () => {
    release();
    await hub?.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('图片：没有导出组件时 503 EXPORT_COMPONENT_MISSING，错误里带安装命令；参数不对 400；没令牌 403', async () => {
    const body = JSON.stringify({ scenarioId: 'invite.a-modal.success', position: 1 });
    expect((await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/image`, headers: { 'content-type': 'application/json' }, body })).status).toBe(403);
    expect((await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/image`, headers: json(hub.token), body: JSON.stringify({ scenarioId: 'nope' }) })).status).toBe(400);
    expect((await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/image`, headers: json(hub.token), body: JSON.stringify({ scenarioId: 'invite.a-modal.success', position: 99 }) })).status).toBe(400);
    const r = await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/image`, headers: json(hub.token), body });
    expect(r.status).toBe(503);
    expect(r.body.error.code).toBe('EXPORT_COMPONENT_MISSING');
    expect(r.body.error.message).toContain('npx joplo setup export');
  });

  it('视频：202 → SSE 进度 → 写入 <项目>/exports/*.webm；同一项目同时只有一个任务（409）', async () => {
    const body = JSON.stringify({ scenarioId: 'invite.a-modal.success' });
    const r = await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/video`, headers: json(hub.token), body });
    expect(r.status).toBe(202);
    expect(calls[0]!.url).toContain(`project=${id}`);
    expect(calls[0]!.url).toContain('record=1');
    expect((await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/video`, headers: json(hub.token), body })).status).toBe(409);
    await until(async () => (await req(hub.port, { path: `/__joplo/p/${id}/export/video` })).body.job?.step === 5);
    // SSE：没令牌 403；有令牌时先收到当前状态，完成后收到 done 并关闭
    expect((await req(hub.port, { path: `/__joplo/p/${id}/export/video/events` })).status).toBe(403);
    const sse = req(hub.port, { path: `/__joplo/p/${id}/export/video/events`, headers: { 'x-joplo-token': hub.token } });
    await new Promise((r) => setTimeout(r, 100));
    release();
    const events = String((await sse).body)
      .split('\n\n')
      .filter((x) => x.startsWith('data: '))
      .map((x) => JSON.parse(x.slice(6)));
    expect(events[0].status).toBe('running');
    const last = events.at(-1);
    expect(last).toMatchObject({ status: 'done', percent: 100 });
    expect(last.file).toMatch(/^exports\/invite\.a-modal\.success-\d{8}-\d{6}\.webm$/);
    expect(fs.readFileSync(path.join(dir, last.file), 'utf8')).toBe('webm');
    // 完成后可以再导出
    expect((await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/video`, headers: json(hub.token), body })).status).toBe(202);
    release();
  });

  it('外观（D55）：导出视频的请求体带 font / stroke 时透传到渲染路由；非法值不透传', async () => {
    release();
    await until(async () => (await req(hub.port, { path: `/__joplo/p/${id}/export/video` })).body.job?.status !== 'running');
    const n = calls.length;
    const r = await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/video`, headers: json(hub.token), body: JSON.stringify({ scenarioId: 'invite.a-modal.success', theme: 'nord', font: 'serif', stroke: 'clean' }) });
    expect(r.status).toBe(202);
    const url = new URL(calls[n]!.url);
    expect(url.searchParams.get('theme')).toBe('nord');
    expect(url.searchParams.get('font')).toBe('serif');
    expect(url.searchParams.get('stroke')).toBe('clean');
    release();
    await until(async () => (await req(hub.port, { path: `/__joplo/p/${id}/export/video` })).body.job?.status !== 'running');
    await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/video`, headers: json(hub.token), body: JSON.stringify({ scenarioId: 'invite.a-modal.success', font: 'wingdings', stroke: 7 }) });
    const bad = new URL(calls[n + 1]!.url);
    expect(bad.searchParams.has('font')).toBe(false);
    expect(bad.searchParams.has('stroke')).toBe(false);
    release();
  });

  it('视频：DELETE 取消正在进行的任务（要令牌）；任务变成“已取消”，之后可以再导出；没有任务时 404', async () => {
    release();
    await until(async () => (await req(hub.port, { path: `/__joplo/p/${id}/export/video` })).body.job?.status !== 'running');
    const r = await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/video`, headers: json(hub.token), body: JSON.stringify({ scenarioId: 'invite.a-modal.success' }) });
    expect(r.status).toBe(202);
    expect((await req(hub.port, { method: 'DELETE', path: `/__joplo/p/${id}/export/video` })).status).toBe(403);
    const sse = req(hub.port, { path: `/__joplo/p/${id}/export/video/events`, headers: { 'x-joplo-token': hub.token } });
    await new Promise((r) => setTimeout(r, 100));
    const del = await req(hub.port, { method: 'DELETE', path: `/__joplo/p/${id}/export/video`, headers: { 'x-joplo-token': hub.token } });
    expect(del.status).toBe(200);
    expect(del.body.job).toMatchObject({ status: 'cancelled', phase: 'cancelled', error: 'Cancelled' });
    const events = String((await sse).body).split('\n\n').filter(x => x.startsWith('data: ')).map(x => JSON.parse(x.slice(6)));
    expect(events[0].status).toBe('running');
    expect(events.at(-1)).toMatchObject({ status: 'cancelled', phase: 'cancelled', error: 'Cancelled' });
    // 录制器之后才返回：不会把已取消的任务改回完成
    release();
    await new Promise((x) => setTimeout(x, 100));
    expect((await req(hub.port, { path: `/__joplo/p/${id}/export/video` })).body.job).toMatchObject({ status: 'cancelled', error: 'Cancelled' });
    expect((await req(hub.port, { method: 'DELETE', path: `/__joplo/p/${id}/export/video`, headers: { 'x-joplo-token': hub.token } })).status).toBe(404);
    expect((await req(hub.port, { method: 'POST', path: `/__joplo/p/${id}/export/video`, headers: json(hub.token), body: JSON.stringify({ scenarioId: 'invite.a-modal.success' }) })).status).toBe(202);
    release();
  });

  it('a recorder error named Cancelled is still a failure, not user cancellation', async () => {
    const h2 = await createHub({ port: 0, log: () => undefined, watch: false, exportDeps: { recordVideo: async () => { throw new Error('Cancelled'); } } });
    try {
      const r = h2.addProject(dir);
      await r.slot!.ready;
      await req(h2.port, { method: 'POST', path: `/__joplo/p/${r.id}/export/video`, headers: json(h2.token), body: JSON.stringify({ scenarioId: 'invite.a-modal.success' }) });
      await until(async () => (await req(h2.port, { path: `/__joplo/p/${r.id}/export/video` })).body.job?.status !== 'running');
      const job = (await req(h2.port, { path: `/__joplo/p/${r.id}/export/video` })).body.job;
      expect(job).toMatchObject({ status: 'error', phase: 'error', error: 'Cancelled' });
    } finally { await h2.close(); }
  });

  it('视频：没有导出组件时任务失败，错误里带 npx joplo setup export', async () => {
    const h2 = await createHub({ port: 0, log: () => undefined, watch: false, exportDeps: { loadPlaywright: missingPw } });
    try {
      const r = h2.addProject(dir);
      await r.slot!.ready;
      const res = await req(h2.port, { method: 'POST', path: `/__joplo/p/${r.id}/export/video`, headers: json(h2.token), body: JSON.stringify({ scenarioId: 'invite.a-modal.success' }) });
      expect(res.status).toBe(202);
      await until(async () => (await req(h2.port, { path: `/__joplo/p/${r.id}/export/video` })).body.job?.status === 'error');
      const job = (await req(h2.port, { path: `/__joplo/p/${r.id}/export/video` })).body.job;
      expect(job.error).toContain('npx joplo setup export');
    } finally {
      await h2.close();
    }
  }, 60_000);
});
