import sharedModules from '@joplo-app/web/shared-modules.json' with { type: 'json' };
import { PluginKeyStore } from './plugin-keys.ts';
import { binaryAssets } from './binary-assets.ts';
import { inlineResources, referencedResources } from './local-resources.ts';
/**
 * `joplo dev` starts an independent service for one project.
 *
 * - 界面：一个 Vite 开发服务（packages/web 源码或 @joplo-app/web 的 dist），HMR。
 * - 项目：每个项目一个不监听端口的 Vite 加载器（middlewareMode），ssrLoadModule 载入作者 TSX →
 *   core.loadAuthoring → core.compile(…, 'dev')。项目按需编译：首页选中、打开演示页或注册时才启动。
 * - 热更新：界面服务的文件监听覆盖所有已启动的项目目录；某个项目的文件变化 → 只重新编译这个项目 →
 *   HMR 自定义事件 `joplo:ir`（带 projectId）推送，看板只接收当前项目的事件。
 * - 记住项目：`<JOPLO_HOME>/projects.json`；运行中的看板：`<JOPLO_HOME>/server.json`（见 home.ts）。
 *   createDev does not persist by default; startDev writes discovery to <project>/.joplo/server.json.
 *
 * 安全（沿用 M0）：只监听 127.0.0.1；每个请求校验 Host；写接口校验 Origin、Content-Type 与本地令牌。
 * Explicit ports are strict; startDev automatically finds a free port when none was specified.
 */
import { spawn } from 'node:child_process';
import { bundlePluginRuntimes } from './build.ts';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type http from 'node:http';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { createLogger, createServer, type Logger, type Plugin, type PluginOption, type ViteDevServer } from 'vite';
import { JoploError, LocalReviewWrite, type Diagnostic, type Project } from '@joplo-app/core';
import { LocalReviewHub } from './local-review.ts';
import type { DevHandle, DevOptions } from './contract.ts';
import { ExportHub, type ExportDeps } from './export.ts';
import { VoiceHub } from './voice-http.ts';
import { CLOUD_EVENT, CloudHub, type CloudBridge } from './cloud.ts';
import { Registry, clearProjectServerInfo, clearServerInfo, joploHome, normalizeSettings, pidAlive, projectIdOf, readProjectServerInfo, readServerInfo, readSettings, writeServerInfo, writeSettings, type BoardSettings, type ProjectRecord } from './home.ts';
import { compileProject, invalidateProjectModules } from './project.ts';
import { SelectionBody, readSelection, resolveSelection, writeSelection } from './selection.ts';
import { cssSourcePlugin, isProjectSource, joploProjectPlugin, kitAliases, locateWebAssets, realProjectDir } from './vite-shared.ts';
import { cssEntry, type DistWeb, type WebAssets } from './web-assets.ts';

/** 文件绝对路径 → Vite 的 /@fs/ 地址。 */
const fsUrl = (abs: string) => `/@fs${abs.split(path.sep).join('/').replace(/^(?!\/)/, '/')}`;
/** 离文件最近的 package.json 所在目录（插件包根目录）；没有时用文件所在目录。 */
function packageRootOf(file: string): string {
  for (let d = path.dirname(file); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'package.json'))) return d;
    if (path.dirname(d) === d) return path.dirname(file);
  }
}

/** 推给看板的编译结果。`project` 始终是最近一次成功的 IR；`ok=false` 时看板显示错误列表、保留画面。 */
export type DevPayload = {
  version: number;
  ok: boolean;
  project: Project | null;
  diagnostics: Diagnostic[];
  home: string | null;
  /** 插件（D86）：插件 id → 运行时地址（本服务以 /@fs/<绝对路径> 提供，Vite 负责转译与依赖解析）。 */
  plugins?: Record<string, string>;
};

/** 首页项目列表的一行。status：idle 未编译、compiling 首次编译中、ok、error（编译出错）、missing（目录不存在）。 */
export type ProjectSummary = {
  id: string;
  dir: string;
  name: string;
  lastOpened: string;
  status: 'idle' | 'compiling' | 'ok' | 'error' | 'missing';
  errors: number;
  version: number;
};

export const IR_EVENT = 'joplo:ir';
export const PROJECTS_EVENT = 'joplo:projects';
export const REVIEW_EVENT = 'joplo:review';
export const PLUGINS_EVENT = 'joplo:plugins';
/** 朗读状态变化（D74）：{ projectId, state }。 */
export const VOICE_EVENT = 'joplo:voice';
export { CLOUD_EVENT };
const MAX_BODY = 64 * 1024;

const VITE_DISCONNECT_RELOAD_RE = /(if\s*\(\s*payload\.event\s*===\s*["']vite:ws:disconnect["']\s*\)\s*\{\s*if\s*\(\s*hasDocument\s*&&\s*!willUnload\s*\)\s*\{)([\s\S]*?await\s+waitForSuccessfulPing\(url\.href\);\s*)location\.reload\(\);(\s*\}\s*\})/;
const VITE_WS_TOKEN_RE = /\bconst\s+wsToken\s*=/;

/**
 * Patch Vite's client disconnect handler to reconnect the WebSocket in place instead of
 * forcing a white-screen `location.reload()` on tab sleep/wake, transient socket drops,
 * or same-version `joplo dev` restarts. Only reloads if `/__joplo/ping` reports a new boardBuild.
 */
export function patchViteClientReconnect(code: string): string {
  const match = VITE_DISCONNECT_RELOAD_RE.exec(code);
  if (!match) return code;
  const [, head, body, tail] = match;
  const soft = `${head}
        if (globalThis.__JOPLO_RECONNECTING__) return;
        globalThis.__JOPLO_RECONNECTING__ = true;
        void (async () => {
          try {
            ${body}
            const boardBuild = document.querySelector('meta[name="joplo-board-build"]')?.content || '';
            while (!willUnload) {
              try {
                const ping = await fetch('/__joplo/ping', { cache: 'no-store' });
                if (ping.ok) {
                  const info = await ping.json();
                  if (boardBuild && typeof info?.boardBuild === 'string' && info.boardBuild !== boardBuild) {
                    location.reload();
                    return;
                  }
                  if (typeof info?.wsToken === 'string' && info.wsToken) wsToken = info.wsToken;
                }
                try { transport.disconnect(); } catch {}
                await transport.connect(createHMRHandler(handleMessage));
                return;
              } catch {
                await new Promise((r) => setTimeout(r, 400));
                await waitForSuccessfulPing(url.href);
              }
            }
          } finally {
            globalThis.__JOPLO_RECONNECTING__ = false;
          }
        })();
      ${tail}`;
  const replaced = code.slice(0, match.index) + soft + code.slice(match.index + match[0].length);
  return replaced.replace(VITE_WS_TOKEN_RE, 'let wsToken =');
}

export type FullReloadContext = {
  mode: 'dist' | 'source';
  webDir: string;
  projectDirs: readonly string[];
  pluginRoots: readonly string[];
  lastWatcherFile: string | null;
};

const withinDir = (dir: string, file: string) => file === dir || file.startsWith(dir + path.sep);

/** Decide whether a Vite `full-reload` WS payload should be dropped to avoid white-screen refreshes. */
export function shouldSuppressFullReload(payload: unknown, ctx: FullReloadContext): boolean {
  if (!payload || typeof payload !== 'object' || (payload as { type?: unknown }).type !== 'full-reload') return false;
  // Prebuilt dist board is static JS/CSS; IR, reviews, plugin bundles, and Tailwind CSS all hot-update without page reload.
  if (ctx.mode === 'dist') return true;
  const p = payload as { path?: unknown; triggeredBy?: unknown };
  const triggeredBy = typeof p.triggeredBy === 'string' ? path.resolve(p.triggeredBy) : null;
  if (triggeredBy) {
    if (ctx.projectDirs.some((d) => withinDir(d, triggeredBy))) return true;
    if (ctx.pluginRoots.some((d) => withinDir(d, triggeredBy)) && !withinDir(ctx.webDir, triggeredBy)) return true;
  }
  const reloadPath = typeof p.path === 'string' ? p.path : '';
  if (reloadPath.endsWith('.html')) {
    const resolved = path.resolve(ctx.webDir, reloadPath.replace(/^\/+/, ''));
    if (resolved !== path.join(ctx.webDir, 'index.html')) return true;
  }
  if (ctx.lastWatcherFile) {
    const f = path.resolve(ctx.lastWatcherFile);
    if (ctx.projectDirs.some((d) => withinDir(d, f))) return true;
    if (ctx.pluginRoots.some((d) => withinDir(d, f)) && !withinDir(ctx.webDir, f)) return true;
    if (f.endsWith(`${path.sep}tsconfig.json`) && !withinDir(ctx.webDir, f)) return true;
  }
  return false;
}

const SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
};

export function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Content-Type 必须是 application/json，只允许附带 charset=utf-8 参数。 */
export function isJsonContentType(ct: string | undefined): boolean {
  if (!ct) return false;
  const [type, ...params] = ct.split(';').map((x) => x.trim().toLowerCase());
  return type === 'application/json' && params.every((p) => p === '' || /^charset="?utf-8"?$/.test(p));
}

function readBody(req: http.IncomingMessage): Promise<{ tooLarge: true } | { tooLarge: false; text: string }> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY * 16) {
        req.destroy();
        reject(new Error('Request body is too large'));
      } else if (size <= MAX_BODY) chunks.push(c);
    });
    req.on('end', () => resolve(size > MAX_BODY ? { tooLarge: true } : { tooLarge: false, text: Buffer.concat(chunks).toString('utf8') }));
    req.on('error', reject);
  });
}

function makeLogger(log: (line: string) => void): Logger {
  const base = createLogger('warn', { allowClearScreen: false });
  return {
    ...base,
    info: () => undefined,
    warn: (msg) => log(`[joplo] ${msg}`),
    warnOnce: (msg) => log(`[joplo] ${msg}`),
    error: (msg) => log(`[joplo] ${msg}`),
    clearScreen: () => undefined,
  };
}

const MIME: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

/** dist 形态：/assets/* 原样返回预构建文件（不经过 Vite 的模块转换）。返回 true 表示已处理。 */
function serveDistAsset(web: DistWeb, pathname: string, res: http.ServerResponse): boolean {
  if (!pathname.startsWith('/assets/')) return false;
  const assets = path.join(web.appDir, 'assets');
  let rel: string;
  try {
    rel = decodeURIComponent(pathname.slice('/assets/'.length));
  } catch {
    return false;
  }
  const file = path.resolve(assets, rel);
  if (!file.startsWith(assets + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable' });
  fs.createReadStream(file).pipe(res);
  return true;
}

/** dist 形态：在看板入口脚本之前创建 HMR 句柄、导入作者 className 的 CSS。 */
export function injectDistBoot(html: string, web: DistWeb): string {
  const css = '/@fs/' + web.projectCss.split(path.sep).join('/').replace(/^\/+/, '');
  const boot = `<script type="module">import { createHotContext } from '/@vite/client';\nimport ${JSON.stringify(css)};\nglobalThis.__JOPLO_HOT__ = createHotContext('/@joplo-app/board');</script>`;
  const at = html.search(/<script\b/i);
  return at < 0 ? html.replace('</head>', `${boot}\n</head>`) : html.slice(0, at) + boot + '\n    ' + html.slice(at);
}

async function webPlugins(web: WebAssets): Promise<PluginOption[]> {
  if (web.mode === 'dist') return [tailwindcss()];
  // 只有在仓库里编译看板源码时才需要 React 插件（devDependency）
  const { default: react } = await import('@vitejs/plugin-react');
  return [react(), tailwindcss()];
}

/** 不持久化时的项目记录（只在内存里，进程结束即消失）。 */
class MemoryRegistry {
  private items: ProjectRecord[] = [];
  list() {
    return [...this.items].sort((a, b) => b.lastOpened.localeCompare(a.lastOpened));
  }
  touch(dir: string, name?: string) {
    const prev = this.items.find((p) => p.dir === dir);
    const rec = { dir, name: name ?? prev?.name ?? path.basename(dir), lastOpened: new Date().toISOString() };
    this.items = [rec, ...this.items.filter((p) => p.dir !== dir)];
    return rec;
  }
  rename(dir: string, name: string) {
    const rec = this.items.find((p) => p.dir === dir);
    if (rec) rec.name = name;
  }
  remove(dir: string) {
    const n = this.items.length;
    this.items = this.items.filter((p) => p.dir !== dir);
    return this.items.length !== n;
  }
}
type RegistryLike = Pick<Registry, 'list' | 'touch' | 'rename' | 'remove'>;

/** 一个已启动的项目：加载器、编译结果、串行化的重新编译。 */
export type ProjectSlot = {
  id: string;
  dir: string;
  loader: ViteDevServer | null;
  ready: Promise<void>;
  payload: DevPayload;
  runtimeModules: Map<string,string>;
  watchIgnore: string[] | null;
  compiling: boolean;
  closed: boolean;
  running: Promise<void> | null;
  dirty: boolean;
  timer: ReturnType<typeof setTimeout> | null;
};

export type HubOptions = {
  /** 缺省 4790；被占用时报错，不静默换端口。0 = 随机端口。 */
  port?: number;
  log?: (line: string) => void;
  /** false：只编译一次、不监听文件（renderStep 用它保证截图与元素索引来自同一份 IR）。 */
  watch?: boolean;
  /** 持久化目录（projects.json、server.json）；缺省 null：只在内存里记项目，不写 server.json。 */
  home?: string | null;
  /** Keep the project registry in memory, independently of user-level settings. */
  isolateProjects?: boolean;
  /** Discovery directory; defaults to home. null disables discovery persistence. */
  serverInfoDir?: string | null;
  /** 测试注入：导出用的 Playwright 载入、视频录制。 */
  exportDeps?: Partial<ExportDeps>;
  /** 启动这个看板的项目目录（写进 server.json，后来加入的 joplo dev 会说明）。 */
  startedIn?: string;
  /** Override the board version consistently in ping and server.json (tests). */
  version?: string;
  /** 直接发布到云端（D76）：由 CLI 注入；没有时看板禁用「发布到 Joplo Cloud」。 */
  cloud?: CloudBridge;
};

/** 本包（与 CLI 同一版本）的版本号：看板 ping 与 server.json 都带上，加入时比较。 */
let cachedVersion: string | null = null;
export function serverVersion(): string {
  if (cachedVersion !== null) return cachedVersion;
  try {
    const v = (JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version?: unknown }).version;
    cachedVersion = typeof v === 'string' ? v : '0.0.0';
  } catch {
    cachedVersion = '0.0.0';
  }
  return cachedVersion;
}

export type Hub = {
  url: string;
  port: number;
  token: string;
  server: ViteDevServer;
  /** 登记并（可选）开始编译一个项目；返回它的 id 与看板链接。 */
  addProject(dir: string, opts?: { compile?: boolean }): { id: string; url: string; slot: ProjectSlot | null };
  /** 已启动的项目；未启动时启动它（目录不存在时抛 NOT_FOUND）。 */
  ensure(id: string): Promise<ProjectSlot>;
  projects(): ProjectSummary[];
  close(): Promise<void>;
};

const projectUrl = (base: string, id: string) => `${base}#/${encodeURIComponent(id)}`;

const activeSourceCacheSlots = new Set<number>();

function acquireBoardCacheDir(web: { mode: 'dist' | 'source'; webDir: string }, serverInfoDir: string | null, home: string | null): { dir: string; release: () => void } {
  if (web.mode === 'dist') {
    const base = serverInfoDir ?? home ?? path.join(process.cwd(), '.joplo');
    return { dir: path.join(base, 'vite-board'), release: () => undefined };
  }
  if (!process.env.VITEST && serverInfoDir) {
    return { dir: path.join(serverInfoDir, 'vite-board'), release: () => undefined };
  }
  let slot = 0;
  while (activeSourceCacheSlots.has(slot)) slot++;
  activeSourceCacheSlots.add(slot);
  const worker = process.env.VITEST_WORKER_ID ?? process.env.VITEST_POOL_ID ?? `p${process.pid}`;
  return {
    dir: path.join(web.webDir, 'node_modules/.vite-joplo', `${worker}-${slot}`),
    release: () => { activeSourceCacheSlots.delete(slot); },
  };
}

export async function createHub(opts: HubOptions = {}): Promise<Hub> {
  const log = opts.log ?? ((m: string) => process.stderr.write(m + '\n'));
  const watch = opts.watch !== false;
  const port = opts.port ?? 4790;
  const effectiveVersion = opts.version ?? serverVersion();
  const serverInfoDir = opts.serverInfoDir === undefined ? opts.home : opts.serverInfoDir;
  const token = crypto.randomBytes(24).toString('hex');
  const web = locateWebAssets();
  const registry: RegistryLike = opts.home && !opts.isolateProjects ? new Registry(opts.home) : new MemoryRegistry();
  let memSettings: BoardSettings = { version: 1 };
  const slots = new Map<string, ProjectSlot>();
  let isolatedProjectDir: string | null = null;
  let actualPort = port;
  let closed = false;
  let server: ViteDevServer;

  const allowedHosts = () => new Set([`127.0.0.1:${actualPort}`, `localhost:${actualPort}`]);
  const allowedOrigins = () => new Set([`http://127.0.0.1:${actualPort}`, `http://localhost:${actualPort}`]);
  const baseUrl = () => `http://127.0.0.1:${actualPort}/`;
  const reviewHub = new LocalReviewHub(baseUrl);

  const activeDirs = () => [...slots.values()].filter((s) => !s.closed).map((s) => s.dir);
  const slotDirOf = (file: string) => {
    const abs = path.resolve(file);
    return [...slots.values()].find((s) => !s.closed && withinDir(s.dir, abs)) ?? null;
  };
  const slotOfFile = (file: string) => [...slots.values()].find((s) => !s.closed && isProjectSource(s.dir, file, s.watchIgnore ?? [])) ?? null;
  const recordOf = (id: string) => registry.list().find((r) => projectIdOf(r.dir) === id) ?? null;
  /** Stable identifier of the board frontend bundle; only changes on actual board upgrades. */
  const boardBuild = (() => {
    if (web.mode === 'dist') {
      const html = fs.readFileSync(path.join(web.appDir, 'index.html'), 'utf8');
      return `dist:${web.version}:${crypto.createHash('sha256').update(html).digest('hex').slice(0, 12)}`;
    }
    return `source:${effectiveVersion}`;
  })();
  /** Active source-mode plugin runtime files & package roots (for zero-reload plugin HMR). */
  const pluginEntries = new Map<string, { file: string; root: string }>();
  const pluginRevisions = new Map<string, number>();
  const pluginUrlFor = (id: string, file: string) => {
    const rev = pluginRevisions.get(id) ?? 0;
    return rev > 0 ? `${fsUrl(file)}?t=${rev}` : fsUrl(file);
  };
  let lastWatcherChange: { file: string; at: number } | null = null;
  const recentWatcherFile = () => (lastWatcherChange && Date.now() - lastWatcherChange.at < 500 ? lastWatcherChange.file : null);

  const summaries = (): ProjectSummary[] =>
    registry.list().map((r) => {
      const id = projectIdOf(r.dir);
      const s = slots.get(id);
      const exists = fs.existsSync(r.dir);
      const errors = s ? s.payload.diagnostics.filter((d) => d.severity === 'error').length : 0;
      const status: ProjectSummary['status'] = !exists ? 'missing' : !s ? 'idle' : s.compiling && s.payload.version === 0 ? 'compiling' : errors > 0 || !s.payload.ok ? 'error' : 'ok';
      return { id, dir: r.dir, name: r.name, lastOpened: r.lastOpened, status, errors: status === 'error' ? Math.max(errors, 1) : errors, version: s?.payload.version ?? 0 };
    });
  const broadcastProjects = () => {
    if (!closed) server?.ws.send({ type: 'custom', event: PROJECTS_EVENT, data: { projects: summaries() } });
  };

  // ---------- 项目：加载器与编译 ----------
  async function startLoader(slot: ProjectSlot) {
    slot.loader = await createServer({
      configFile: false,
      envDir: false,
      root: slot.dir,
      appType: 'custom',
      customLogger: makeLogger(log),
      resolve: { dedupe: ['react', 'react-dom'], alias: kitAliases(web, slot.dir) },
      plugins: [joploProjectPlugin(slot.dir, web)],
      // 只在服务端载入模块：不开 HMR、不开 WebSocket（多个项目同时运行时不能争用端口）、不监听
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      optimizeDeps: { noDiscovery: true, include: [] },
      cacheDir: path.join(slot.dir, '.joplo/vite'),
    });
  }

  /**
   * 插件运行时由看板的 Vite 服务以 /@fs/ 提供（D86）。dist 形态的 fs.allow 只有 @joplo-app/web：
   * 把项目目录（npm 安装的插件与它的依赖在 node_modules 里）和插件包目录加进去。source 形态也可能打开工作区外的项目，同样补齐其显式启用的插件目录。
   */
  function allowPluginFiles(projectDir: string, runtimes: string[]) {
    if (!server) return;
    const allow = server.config.server.fs.allow as string[];
    for (const dir of [projectDir, ...runtimes.map(packageRootOf)]) if (!allow.some((a) => dir === a || dir.startsWith(a + path.sep))) allow.push(dir);
  }

  const localResources = new Map<string, NonNullable<Awaited<ReturnType<typeof compileProject>>['resources']>>();

  const resourceWarnings = new Map<string, Map<string, Diagnostic>>();

  async function recompile(slot: ProjectSlot) {
    const loader = slot.loader!;
    invalidateProjectModules(loader, slot.dir);
    const out = await compileProject(loader, slot.dir, 'dev');
    if (out.project && slot.watchIgnore === null) slot.watchIgnore = out.watchIgnore ?? [];
    if (out.resources) localResources.set(slot.id, out.resources);
    else localResources.delete(slot.id);
    resourceWarnings.set(slot.id, new Map());
    if (out.project && out.resources?.requests.length) out.project.mediaAssets = { ...out.project.mediaAssets, ...Object.fromEntries(out.resources.requests.map(r => [r.id, `/__joplo/p/${encodeURIComponent(slot.id)}/resources/${encodeURIComponent(r.id)}`])) };
    if (out.project) {
      if (out.resources) {
        const resources = await inlineResources(out.project, out.resources.requests.filter(r => referencedResources(out.project).has(r.id)), out.resources.host);
        out.project.mediaAssets = {...out.project.mediaAssets, ...resources.assets};
        out.project.mediaInfo = resources.audioInfo;
        out.diagnostics.push(...resources.diagnostics);
      }
      out.project = binaryAssets(out.project, {directory:path.join(slot.dir,'.joplo','binary'),prefix:`/__joplo/p/${encodeURIComponent(slot.id)}/binary/`,diagnostics:out.diagnostics});
    }
    const prev = slot.payload;
    const plugins=out.pluginRuntimes;
    let runtimeUrls:Record<string,string>={};
    if(web.mode==='dist'&&out.project){
      // A prebuilt board owns React. Bundle npm/CommonJS dependencies and bridge
      // React to that exact host instance, just as the file:// publish path does.
      const ids=Object.keys(plugins).sort();
      const modules=await bundlePluginRuntimes(plugins,slot.dir,web,'module');
      const next=new Map<string,string>();
      ids.forEach((id,i)=>{
        const code=modules[i]!;
        const key=`${id}-${crypto.createHash('sha256').update(code).digest('hex').slice(0,20)}.js`;
        next.set(key,code);runtimeUrls[id]=`/__joplo/p/${encodeURIComponent(slot.id)}/runtime/${key}`;
      });
      slot.runtimeModules=next;
    }else if(web.mode==='source'){
      allowPluginFiles(slot.dir,Object.values(plugins));
      for (const [id, f] of Object.entries(plugins)) pluginEntries.set(id, { file: f, root: packageRootOf(f) });
      runtimeUrls=Object.fromEntries(Object.entries(plugins).map(([id,f])=>[id,pluginUrlFor(id, f)]));
    }
    slot.payload = { version: prev.version + 1, ok: out.project !== null, project: out.project ?? prev.project, diagnostics: out.diagnostics, home: out.home ?? prev.home, plugins: out.project ? runtimeUrls : prev.plugins ?? runtimeUrls };
    const errors = out.diagnostics.filter((d) => d.severity === 'error');
    if (errors.length) log(`[joplo] ${path.basename(slot.dir)} compilation failed (${errors.length}): ${errors.map((d) => `${d.at ?? ''} ${d.message}`).join('; ').slice(0, 400)}`);
    if (out.project && out.project.name) registry.rename(slot.dir, out.project.name);
    if (out.project && !errors.length) reviewHub.sync(slot.dir, slot.id, out.project);
    else reviewHub.invalidate(slot.dir, 'compile_error');
    if (!slot.dirty) slot.compiling = false;
    if (!closed) {
      server?.ws.send({ type: 'custom', event: IR_EVENT, data: { projectId: slot.id, instanceId: reviewHub.instanceId, ...slot.payload } });
      if (out.project && !errors.length)
        server?.ws.send({ type: 'custom', event: REVIEW_EVENT, data: { projectId: slot.id, version: slot.payload.version } });
    }
    broadcastProjects();
  }

  /** 串行化：编译进行中又有变化时，结束后再编一次。 */
  function run(slot: ProjectSlot): Promise<void> {
    if (slot.closed || closed) return Promise.resolve();
    if (slot.running) {
      slot.dirty = true;
      return slot.running;
    }
    slot.compiling = true;
    slot.running = (async () => {
      do {
        slot.dirty = false;
        slot.compiling = true;
        try {
          await recompile(slot);
        } catch (e) {
          reviewHub.invalidate(slot.dir, 'compile_error');
          log(`[joplo] Compilation exception: ${e instanceof Error ? e.message : String(e)}`);
        }
      } while (slot.dirty && !slot.closed);
    })().finally(() => {
      slot.running = null;
      slot.compiling = false;
    });
    return slot.running;
  }

  function activate(dir: string): ProjectSlot {
    const id = projectIdOf(dir);
    const existing = slots.get(id);
    if (existing && !existing.closed) return existing;
    const slot: ProjectSlot = {
      id,
      dir,
      loader: null,
      ready: Promise.resolve(),
      payload: { version: 0, ok: false, project: null, diagnostics: [], home: null },
      runtimeModules: new Map(),
      watchIgnore: null,
      compiling: true,
      closed: false,
      running: null,
      dirty: false,
      timer: null,
    };
    slots.set(id, slot);
    slot.ready = (async () => {
      await startLoader(slot);
      await run(slot);
      if (watch && server) server.watcher.add(dir);
    })().catch((e) => log(`[joplo] Project startup failed: ${e instanceof Error ? e.message : String(e)}`));
    invalidateCss();
    return slot;
  }

  async function deactivate(slot: ProjectSlot) {
    slot.closed = true;
    if (slot.timer) clearTimeout(slot.timer);
    await slot.running?.catch(() => undefined);
    reviewHub.invalidate(slot.dir, 'server_stopped');
    await slot.loader?.close().catch(() => undefined);
    if (watch && server) server.watcher.unwatch(slot.dir);
    slots.delete(slot.id);
  }

  /** 新项目的目录加入 Tailwind @source：让 CSS 入口重新转换。 */
  function invalidateCss() {
    if (!server) return;
    const entry = web.mode === 'source' ? web.indexCss : web.projectCss;
    const env = server.environments.client;
    const mods = env.moduleGraph.getModulesByFile(entry);
    if (!mods) return;
    for (const m of mods) void env.reloadModule(m).catch(() => undefined);
  }

  async function ensure(id: string): Promise<ProjectSlot> {
    let slot = slots.get(id);
    if (!slot) {
      const rec = recordOf(id);
      if (!rec) throw new JoploError('NOT_FOUND', `Unknown project: ${id}`);
      if (!fs.existsSync(rec.dir)) throw new JoploError('NOT_FOUND', `Project directory not found: ${rec.dir}`);
      slot = activate(rec.dir);
    }
    await slot.ready;
    return slot;
  }

  function addProject(dirIn: string, o: { compile?: boolean } = {}) {
    const dir = realProjectDir(dirIn);
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new JoploError('NOT_FOUND', `Project directory does not exist: ${dir}`);
    if (opts.isolateProjects) {
      if (isolatedProjectDir !== null && dir !== isolatedProjectDir) throw new JoploError('USAGE', 'This board serves one project. Run joplo dev in the other project to start its own service');
      isolatedProjectDir = dir;
    }
    const id = projectIdOf(dir);
    const prev = registry.list().find((r) => r.dir === dir);
    registry.touch(dir, prev?.name);
    const slot = o.compile === false ? (slots.get(id) ?? null) : activate(dir);
    broadcastProjects();
    return { id, url: projectUrl(baseUrl(), id), slot };
  }

  const exportsHub = new ExportHub({
    baseUrl,
    log,
    home: opts.home ?? joploHome(),
    deps: opts.exportDeps,
    onEvent: () => undefined,
  });

  // 朗读（D74）：声音供应商 profile（本机）与项目音频缓存；状态变化推 joplo:voice
  const pluginKeys = new PluginKeyStore(opts.home ?? joploHome());
  const voiceHub = new VoiceHub(opts.home ?? joploHome(), {
    // 托管朗读（D85）：CLI 注入的登录与合成；旧 CLI 没有时只用浏览器朗读与自带 Key 的供应商
    cloud: opts.cloud?.voice,
    emit: (projectId, state) => {
      if (!closed) server?.ws.send({ type: 'custom', event: VOICE_EVENT, data: { projectId, state } });
    },
    // profile 是本机共用的：改了就通知所有看板，各自重新取自己项目的声音状态
    profilesChanged: () => {
      if (!closed) server?.ws.send({ type: 'custom', event: VOICE_EVENT, data: { profilesChanged: true } });
    },
  });

  // 直接发布到云端（D76）：发布任务变化推 joplo:cloud
  const cloudHub = new CloudHub(opts.cloud, (projectId, job) => {
    if (!closed) server?.ws.send({ type: 'custom', event: CLOUD_EVENT, data: { projectId, job } });
  });

  // ---------- HTTP ----------
  const deny = (res: http.ServerResponse, status: number, message: string) => sendJson(res, status, { error: { code: 'PERMISSION_DENIED', message } });
  /** 写接口：Origin（有则必须是看板自己）、令牌、Content-Type。返回 false 表示已拒绝。 */
  const guardWrite = (req: http.IncomingMessage, res: http.ServerResponse, tokenStatus = 403, needJson = true): boolean => {
    const origin = req.headers.origin;
    if (origin !== undefined && !allowedOrigins().has(origin)) return deny(res, 403, `Origin is not allowed: ${origin}`), false;
    const t = req.headers['x-joplo-token'];
    if (typeof t !== 'string' || !safeEqual(t, token)) return deny(res, tokenStatus, 'Missing or invalid local token (x-joplo-token)'), false;
    if (needJson && !isJsonContentType(req.headers['content-type'])) return sendJson(res, 415, { error: { code: 'USAGE', message: 'Content-Type must be application/json' } }), false;
    return true;
  };
  const jsonBody = async (req: http.IncomingMessage, res: http.ServerResponse): Promise<{ ok: true; body: unknown } | { ok: false }> => {
    const raw = await readBody(req);
    if (raw.tooLarge) return sendJson(res, 413, { error: { code: 'USAGE', message: `Request body is too large (limit: ${MAX_BODY} bytes)` } }), { ok: false };
    try {
      return { ok: true, body: JSON.parse(raw.text) };
    } catch {
      // SyntaxError messages can include request fragments, including unsaved credentials.
      // Keep the shared parser safe for every caller; never return or log the original error.
      return sendJson(res, 400, { error: { code: 'USAGE', message: 'Request body is not valid JSON' } }), { ok: false };
    }
  };
  const fail = (res: http.ServerResponse, e: unknown) => {
    const code = e instanceof JoploError ? e.code : 'INTERNAL';
    const status = code === 'NOT_FOUND' ? 404 : code === 'USAGE' || code === 'INVALID_REFERENCE' ? 400 : code === 'REVISION_CONFLICT' || code === 'IDEMPOTENCY_MISMATCH' ? 409 : code === 'RENDER_FAILED' || code === 'EXPORT_COMPONENT_MISSING' ? 503 : 500;
    sendJson(res, status, { error: { code, message: e instanceof Error ? e.message : String(e) } });
  };

  async function handleProject(id: string, rest: string, req: http.IncomingMessage, res: http.ServerResponse) {
    const method = req.method ?? 'GET';
    if (rest === 'plugin-keys' || rest.startsWith('plugin-keys/')) {
      if (!guardWrite(req, res, 403, method === 'PUT')) return;
      await ensure(id);
      const declarations = localResources.get(id)?.host.keys ?? {};
      if (rest === 'plugin-keys' && method === 'GET') return sendJson(res, 200, Object.entries(declarations).flatMap(([plugin, keys]) => keys.map(key => pluginKeys.status(plugin,key))));
      const match = /^plugin-keys\/([a-z][a-z0-9-]*)\/([a-z][a-z0-9-]*)$/.exec(rest);
      const declaration = match && Object.hasOwn(declarations, match[1]!) ? declarations[match[1]!]!.find(key => key.id === match[2]) : undefined;
      if (!match || !declaration) return sendJson(res,404,{error:{code:'NOT_FOUND',message:'Plugin key is not declared by this project'}});
      if (method === 'PUT') {
        const parsed = await jsonBody(req,res); if (!parsed.ok) return;
        try { return sendJson(res,200,pluginKeys.save(match[1]!,declaration,(parsed.body as {key?:unknown})?.key)); }
        catch { return sendJson(res,400,{error:{code:'INVALID_KEY',message:'Invalid plugin API key'}}); }
      }
      return sendJson(res,405,{error:{code:'METHOD_NOT_ALLOWED',message:'Method not allowed'}});
    }
    if (rest === 'review' && (method === 'GET' || method === 'POST')) {
      if (!guardWrite(req, res, 403, method === 'POST')) return;
      const slot = await ensure(id);
      if (slot.compiling || slot.dirty || slot.timer || !slot.payload.ok || !slot.payload.project || slot.payload.diagnostics.some(d => d.severity === 'error'))
        throw new JoploError('REVISION_CONFLICT', 'Wait for the project to compile successfully before reviewing');
      if (method === 'GET') {
        const workId = new URL(req.url!, baseUrl()).searchParams.get('workId');
        if (!workId) throw new JoploError('USAGE', 'workId is required');
        return sendJson(res, 200, reviewHub.state(slot.dir, workId));
      }
      const body = await jsonBody(req, res);
      if (!body.ok) return;
      const input = LocalReviewWrite.safeParse(body.body);
      if (!input.success) throw new JoploError('USAGE', 'Invalid review request: include a sessionId, requestId, type, and page context for feedback (1–10000 characters)');
      const next = reviewHub.write(slot.dir, slot.payload.project, input.data);
      if (!closed) server?.ws.send({ type: 'custom', event: REVIEW_EVENT, data: { projectId: id, workId: next.session.workId, version: slot.payload.version } });
      return sendJson(res, 200, next);
    }
    if(rest.startsWith('runtime/')&&method==='GET'){
      const slot=await ensure(id),code=slot.runtimeModules.get(rest.slice('runtime/'.length));
      if(code===undefined)throw new JoploError('NOT_FOUND','Plugin runtime is not available for this project revision');
      res.writeHead(200,{'content-type':'text/javascript; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff'});res.end(code);return;
    }
    if (rest === 'ir' && method === 'GET') {
      const slot = await ensure(id);
      return sendJson(res, 200, { projectId: id, instanceId: reviewHub.instanceId, ...slot.payload });
    }
    if (rest === 'selection' && method === 'GET') {
      const slot = await ensure(id);
      return sendJson(res, 200, { selection: readSelection(slot.dir) });
    }
    if (rest === 'selection' && method === 'PUT') {
      if (!guardWrite(req, res, 401)) return;
      const b = await jsonBody(req, res);
      if (!b.ok) return;
      const parsed = SelectionBody.safeParse(b.body);
      if (!parsed.success) return sendJson(res, 400, { error: { code: 'USAGE', message: 'Invalid selection format', issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) } });
      const slot = await ensure(id);
      if (parsed.data.selection === null) {
        writeSelection(slot.dir, null);
        return sendJson(res, 200, { ok: true, selection: null });
      }
      const project = slot.payload.project;
      const r = project ? resolveSelection(project, parsed.data.selection) : { ok: false as const, problem: 'The project has not compiled successfully yet' };
      if (!r.ok) {
        // 不变量：被拒绝时文件写为 null（不能保留旧选中而界面显示新选中）
        writeSelection(slot.dir, null);
        return sendJson(res, 409, { error: { code: 'INVALID_REFERENCE', message: `Selection does not match the current project: ${r.problem}` }, current: null });
      }
      writeSelection(slot.dir, r.selection);
      return sendJson(res, 200, { ok: true, selection: r.selection });
    }
    if (rest === 'open' && method === 'POST') {
      if (!guardWrite(req, res)) return;
      const b = await jsonBody(req, res);
      if (!b.ok) return;
      const slot = await ensure(id);
      const at = (b.body as { at?: unknown })?.at;
      const m = typeof at === 'string' ? /^(.+?):(\d+)(?::(\d+))?$/.exec(at) : null;
      if (!m) return sendJson(res, 400, { error: { code: 'USAGE', message: 'at must be file:line[:column]' } });
      const file = path.resolve(slot.dir, m[1]!);
      if (!isProjectSource(slot.dir, file) || !fs.existsSync(file)) return sendJson(res, 400, { error: { code: 'USAGE', message: `Not a project source file: ${m[1]}` } });
      // 交给 Vite 自带的 launch-editor（按 LAUNCH_EDITOR / EDITOR 或正在运行的编辑器打开）
      (req as { __joploOpen?: boolean }).__joploOpen = true;
      req.url = `/__open-in-editor?file=${encodeURIComponent(`${file}:${m[2]}:${m[3] ?? 1}`)}`;
      req.method = 'GET';
      return 'next' as const;
    }
    if (rest.startsWith('binary/') && method === 'GET') {
      const slot = await ensure(id), match = /^binary\/([a-f0-9]{64})\.(glb|audio|mp4|webm|json)$/.exec(rest);
      if (!match) return sendJson(res,404,{error:'Unknown binary asset'});
      const file = path.join(slot.dir,'.joplo','binary',match[1]!);
      if (!fs.existsSync(file)) return sendJson(res,404,{error:'Missing binary asset'});
      const type = ({ glb: 'model/gltf-binary', mp4: 'video/mp4', webm: 'video/webm', json: 'application/json' } as Record<string, string>)[match[2]!] ?? 'application/octet-stream';
      res.setHeader('Content-Type', type);
      res.setHeader('Accept-Ranges', 'bytes');
      const bytes = fs.readFileSync(file);
      // 视频拖动（D96 媒体插件）：单段 Range
      const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
      if (range && (range[1] || range[2])) {
        const start = range[1] ? Number(range[1]) : Math.max(0, bytes.length - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(bytes.length - 1, Number(range[2])) : bytes.length - 1;
        if (start > end || start >= bytes.length) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${bytes.length}`); res.end(); return; }
        res.statusCode = 206; res.setHeader('Content-Range', `bytes ${start}-${end}/${bytes.length}`);
        res.end(bytes.subarray(start, end + 1)); return;
      }
      res.end(bytes); return;
    }
    if (rest.startsWith('resources/') && method === 'POST') {
      if (!guardWrite(req, res)) return;
      const slot = await ensure(id), local = localResources.get(id);
      const request = local?.requests.find(r => r.id === rest.slice('resources/'.length));
      if (!request || !local) return sendJson(res, 404, { error: 'Unknown resource' });
      const version = slot.payload.version;
      const result = await local.host.ensure(request);
      if (slot.payload.version === version) {
        const warnings = resourceWarnings.get(id)!;
        if (result.diagnostic) warnings.set(request.id, result.diagnostic); else warnings.delete(request.id);
        const diagnostics = [...slot.payload.diagnostics.filter(d => !d.code.startsWith('LOCAL_RESOURCE_')), ...warnings.values()];
        if (JSON.stringify(diagnostics) !== JSON.stringify(slot.payload.diagnostics)) {
          slot.payload = { ...slot.payload, diagnostics };
          server?.ws.send({ type: 'custom', event: 'joplo:diagnostics', data: { projectId: id, version, diagnostics } });
        }
      }
      return sendJson(res, 200, result);
    }
    if (rest === 'voice' || rest.startsWith('voice/')) {
      const slot = await ensure(id);
      const ctx = { guardWrite: (needJson = true) => guardWrite(req, res, 403, needJson), jsonBody: () => jsonBody(req, res), send: (status: number, body: unknown) => sendJson(res, status, body) };
      if (await voiceHub.handleProject(id, slot.dir, slot.payload.project, rest === 'voice' ? '' : rest.slice('voice/'.length), req, res, ctx)) return;
    }
    if (rest.startsWith('cloud/')) {
      const slot = await ensure(id);
      const ctx = { guardWrite: (needJson = true) => guardWrite(req, res, 403, needJson), jsonBody: () => jsonBody(req, res), send: (status: number, body: unknown) => sendJson(res, status, body) };
      if (await cloudHub.handleProject(id, slot.dir, rest.slice('cloud/'.length), req, ctx)) return;
    }
    if (rest.startsWith('export/')) {
      const slot = await ensure(id);
      return exportsHub.handle(rest.slice('export/'.length), req, res, { projectId: id, dir: slot.dir, project: slot.payload.project, guardWrite: (needJson = true) => guardWrite(req, res, 403, needJson), jsonBody: () => jsonBody(req, res), fail: (e) => fail(res, e) });
    }
    return sendJson(res, 404, { error: { code: 'NOT_FOUND', message: `Unknown endpoint: ${method} /__joplo/p/${id}/${rest}` } });
  }

  const boardPlugin: Plugin = {
    name: 'joplo:board',
    configureServer(srv) {
      // Track watcher file before Vite's built-in listeners (e.g. reloadOnTsconfigChange) fire full-reload.
      const recordWatcherFile = (file: string) => {
        if (typeof file === 'string') lastWatcherChange = { file: path.resolve(file), at: Date.now() };
      };
      for (const ev of ['change', 'add', 'unlink'] as const) srv.watcher.prependListener(ev, recordWatcherFile);

      // Guard client HMR channel against spurious full-page white-screen reloads.
      const guardHot = (hot: { send: (...args: any[]) => unknown }) => {
        const orig = hot.send.bind(hot);
        hot.send = ((...args: any[]) => {
          if (shouldSuppressFullReload(args[0], {
            mode: web.mode,
            webDir: web.webDir,
            projectDirs: activeDirs(),
            pluginRoots: [...new Set([...pluginEntries.values()].map((e) => e.root))],
            lastWatcherFile: recentWatcherFile(),
          })) return;
          return orig(...args);
        }) as typeof hot.send;
      };
      const clientHot = srv.environments.client?.hot;
      if (clientHot) guardHot(clientHot);
      if (srv.ws && srv.ws !== clientHot) guardHot(srv.ws);

      srv.middlewares.use(async (req, res, next) => {
        try {
          const host = req.headers.host ?? '';
          if (!allowedHosts().has(host)) return deny(res, 403, `Host header is not allowed: ${host || '(empty)'}`);
          const url = new URL(req.url ?? '/', `http://127.0.0.1:${actualPort}`);
          if (web.mode === 'dist' && (req.method === 'GET' || req.method === 'HEAD') && serveDistAsset(web, url.pathname, res)) return;
          // Vite 的打开编辑器中间件只能经由 /__joplo/p/<id>/open（校验令牌与路径）进入
          if (url.pathname === '/__open-in-editor') return (req as { __joploOpen?: boolean }).__joploOpen ? next() : deny(res, 403, 'Use Open in editor in the board');
          if (!url.pathname.startsWith('/__joplo/')) return next();
          const method = req.method ?? 'GET';
          if (url.pathname === '/__joplo/ping' && method === 'GET') return sendJson(res, 200, { joplo: true, pid: process.pid, version: effectiveVersion, boardBuild, wsToken: srv.config.webSocketToken });
          if (url.pathname === '/__joplo/projects' && method === 'GET') return sendJson(res, 200, { projects: summaries() });
          // 看板设置（D51）：主题选择，存于 <JOPLO_HOME>/settings.json（没有 home 时只在内存里）
          if (url.pathname === '/__joplo/settings' && method === 'GET') return sendJson(res, 200, { settings: opts.home ? readSettings(opts.home) : memSettings });
          if (url.pathname === '/__joplo/settings' && method === 'PUT') {
            if (!guardWrite(req, res)) return;
            const b = await jsonBody(req, res);
            if (!b.ok) return;
            const next = (b.body as { settings?: unknown })?.settings;
            memSettings = opts.home ? writeSettings(opts.home, next) : normalizeSettings(next);
            return sendJson(res, 200, { settings: memSettings });
          }
          if (url.pathname === '/__joplo/projects' && method === 'POST') {
            if (!guardWrite(req, res)) return;
            const b = await jsonBody(req, res);
            if (!b.ok) return;
            const dir = (b.body as { dir?: unknown })?.dir;
            if (typeof dir !== 'string' || !path.isAbsolute(dir)) return sendJson(res, 400, { error: { code: 'USAGE', message: 'dir must be an absolute path to the project directory' } });
            const r = addProject(dir);
            await r.slot?.ready;
            return sendJson(res, 200, { id: r.id, url: r.url });
          }
          const del = /^\/__joplo\/projects\/([^/]+)$/.exec(url.pathname);
          if (del && method === 'DELETE') {
            if (!guardWrite(req, res, 403, false)) return;
            const id = decodeURIComponent(del[1]!);
            const rec = recordOf(id);
            if (!rec) return sendJson(res, 404, { error: { code: 'NOT_FOUND', message: `Unknown project: ${id}` } });
            const slot = slots.get(id);
            if (slot) await deactivate(slot);
            registry.remove(rec.dir); // 只删记录，不碰项目目录
            broadcastProjects();
            return sendJson(res, 200, { ok: true });
          }
          // 导出组件的安装（D66）：只接受本机看板带令牌的请求（handleRuntime 内校验）
          if (url.pathname.startsWith('/__joplo/voice/')) {
            const ctx = { guardWrite: (needJson = true) => guardWrite(req, res, 403, needJson), jsonBody: () => jsonBody(req, res), send: (status: number, body: unknown) => sendJson(res, status, body) };
            if (await voiceHub.handleGlobal(url.pathname.slice('/__joplo/voice/'.length), req, ctx)) return;
          }
          if (url.pathname.startsWith('/__joplo/cloud/')) {
            const ctx = { guardWrite: (needJson = true) => guardWrite(req, res, 403, needJson), jsonBody: () => jsonBody(req, res), send: (status: number, body: unknown) => sendJson(res, status, body) };
            if (await cloudHub.handleGlobal(url.pathname.slice('/__joplo/cloud/'.length), req, ctx)) return;
          }
          if (url.pathname.startsWith('/__joplo/export-runtime/')) return exportsHub.handleRuntime(url.pathname.slice('/__joplo/export-runtime/'.length), req, res, { guardWrite: (needJson = true) => guardWrite(req, res, 403, needJson), jsonBody: () => jsonBody(req, res), fail: (e) => fail(res, e) });
          const pm = /^\/__joplo\/p\/([^/]+)\/(.+)$/.exec(url.pathname);
          if (pm) {
            const r = await handleProject(decodeURIComponent(pm[1]!), pm[2]!, req, res);
            if (r === 'next') return next();
            return;
          }
          return sendJson(res, 404, { error: { code: 'NOT_FOUND', message: `Unknown endpoint: ${method} ${url.pathname}` } });
        } catch (e) {
          if (!res.headersSent) fail(res, e);
          else res.end();
        }
      });
    },
    transform(code, id) {
      const clean = id.split('?')[0] ?? '';
      if (clean.endsWith('/vite/dist/client/client.mjs') || clean.endsWith('\\vite\\dist\\client\\client.mjs')) {
        const patched = patchViteClientReconnect(code);
        if (patched !== code) return { code: patched, map: null };
      }
      return undefined;
    },
    transformIndexHtml(html) {
      const meta = `<meta name="joplo-board-build" content="${boardBuild}" />`;
      const withBuild = html.includes('</head>') ? html.replace('</head>', `    ${meta}\n  </head>`) : `${meta}\n${html}`;
      const out = withBuild.replace('__JOPLO_TOKEN__', token);
      return web.mode === 'dist' ? injectDistBoot(out, web) : out;
    },
    // 项目源文件只在项目加载器里使用：它们的变化由下面的重新编译处理，不交给 Vite 的默认 HMR。
    // client 环境里把受影响的项目监听节点映射到 Tailwind CSS 入口（index.css / project.css），
    // 让新增 className 走 CSS 自接受热更新而绝不触发整页 full-reload。
    // 源码模式下编辑插件运行时代码也走 joplo:plugins 无闪烁热替换，不整页白屏刷新。
    hotUpdate(ctx) {
      const file = path.resolve(ctx.file);
      const ownerSlot = slotDirOf(file);
      if (ownerSlot) {
        if (this.environment.name !== 'client') return [];
        if (!isProjectSource(ownerSlot.dir, file, ownerSlot.watchIgnore ?? [])) return [];
        const entry = cssEntry(web);
        const cssMods = new Set(ctx.modules.filter((m) => m.file === entry));
        for (const m of ctx.modules) {
          for (const imp of m.importers) if (imp.file === entry) cssMods.add(imp);
        }
        if (cssMods.size === 0 && /\.(?:tsx|ts|jsx|js|mts|css|html)$/i.test(file)) {
          const entryMods = this.environment.moduleGraph.getModulesByFile(entry);
          if (entryMods) for (const m of entryMods) cssMods.add(m);
        }
        return [...cssMods];
      }
      if (web.mode === 'source' && !withinDir(web.webDir, file)) {
        const hitIds = [...pluginEntries.entries()].filter(([, info]) => withinDir(info.root, file)).map(([id]) => id);
        if (hitIds.length > 0) {
          if (this.environment.name !== 'client') return [];
          for (const m of ctx.modules) this.environment.moduleGraph.invalidateModule(m);
          const updated: Record<string, string> = {};
          for (const id of hitIds) {
            const info = pluginEntries.get(id)!;
            const entryMods = this.environment.moduleGraph.getModulesByFile(info.file);
            if (entryMods) for (const m of entryMods) this.environment.moduleGraph.invalidateModule(m);
            pluginRevisions.set(id, (pluginRevisions.get(id) ?? 0) + 1);
            updated[id] = pluginUrlFor(id, info.file);
          }
          for (const s of slots.values()) {
            if (s.closed || !s.payload.plugins) continue;
            let touched = false;
            const nextPlugins = { ...s.payload.plugins };
            for (const [id, url] of Object.entries(updated)) {
              if (id in nextPlugins) { nextPlugins[id] = url; touched = true; }
            }
            if (touched) s.payload = { ...s.payload, plugins: nextPlugins };
          }
          if (!closed) server?.ws.send({ type: 'custom', event: PLUGINS_EVENT, data: { plugins: updated } });
          return [];
        }
      }
      return undefined;
    },
  };

  const boardCache = acquireBoardCacheDir(web, serverInfoDir ?? null, opts.home ?? null);
  try {
    server = await createServer({
      configFile: false,
      envDir: false,
      root: web.mode === 'dist' ? web.appDir : web.webDir,
      mode: 'development',
      appType: 'spa',
      clearScreen: false,
      customLogger: makeLogger(log),
      resolve: { dedupe: ['react', 'react-dom'], alias: web.mode === 'source' ? kitAliases(web, web.webDir) : [] },
      plugins: [cssSourcePlugin(activeDirs, web), boardPlugin, ...(await webPlugins(web))],
      // Isolate board Vite cache per project/worker slot to prevent concurrent optimizeDeps races.
      cacheDir: boardCache.dir,
      optimizeDeps:
        web.mode === 'dist'
          ? { noDiscovery: true, include: [] }
          : {
              // A lazy plugin import must not trigger a second optimize pass and reload a live board.
              include: [...Object.keys(sharedModules), 'motion', 'motion/react', 'roughjs', 'lucide-react', 'clsx', 'tailwind-merge', 'modern-screenshot', '@tokenroll/juice/primitives', '@tokenroll/juice/core', '@joplo-app/core > zod'],
            },
      server: {
        host: '127.0.0.1',
        port,
        strictPort: true,
        open: false,
        ...(web.mode === 'dist' ? { fs: { allow: [web.webDir] } } : {}),
        ...(watch ? { watch: { ignored: (p: string) => { const s = slotOfFile(p) ?? [...slots.values()].find((x) => p.startsWith(x.dir + path.sep)); return !!s && p !== s.dir && !isProjectSource(s.dir, p, s.watchIgnore ?? []); } } } : { watch: null, hmr: false }),
      },
    });
  } catch (e) {
    boardCache.release();
    throw e;
  }

  try {
    await server.listen();
  } catch (e) {
    await server.close().catch(() => undefined);
    boardCache.release();
    const err = e as NodeJS.ErrnoException;
    if (err.code === 'EADDRINUSE' || /already in use/i.test(err.message ?? '')) throw new JoploError('USAGE', `Port ${port} is already in use; choose another port (--port), or stop the process using it`, { details: { code: 'EADDRINUSE' } });
    throw e;
  }
  const addr = server.httpServer?.address();
  actualPort = typeof addr === 'object' && addr ? addr.port : port;
  if (serverInfoDir) writeServerInfo(serverInfoDir, { port: actualPort, pid: process.pid, token, version: effectiveVersion, dir: opts.startedIn ?? process.cwd() });

  if (watch) {
    server.watcher.on('all', (_ev, file) => {
      const slot = slotOfFile(path.resolve(file));
      if (!slot) return;
      reviewHub.invalidate(slot.dir, 'source_changed');
      if (slot.timer) clearTimeout(slot.timer);
      slot.timer = setTimeout(() => { slot.timer = null; void run(slot); }, 60);
    });
  }

  return {
    get url() {
      return baseUrl();
    },
    get port() {
      return actualPort;
    },
    token,
    server,
    addProject,
    ensure,
    projects: summaries,
    close: async () => {
      closed = true;
      voiceHub.close();
      await exportsHub.close();
      for (const s of [...slots.values()]) await deactivate(s);
      await server.close();
      boardCache.release();
      if (serverInfoDir && readServerInfo(serverInfoDir)?.token === token) clearServerInfo(serverInfoDir, process.pid);
    },
  };
}

// ---------- 单项目句柄（renderStep、测试、文档截图） ----------

export type InternalDevOptions = DevOptions & Pick<HubOptions, 'watch' | 'home' | 'exportDeps' | 'cloud'>;

export type InternalDevHandle = DevHandle & {
  token: string;
  port: number;
  /** 首个项目的 id 与看板链接（演示页）。 */
  projectId: string;
  projectUrl: string;
  payload(): DevPayload;
  server: ViteDevServer;
  hub: Hub;
};

/** 启动一个看板进程并打开一个项目（等首次编译完成）。缺省不持久化。 */
export async function createDev(opts: InternalDevOptions): Promise<InternalDevHandle> {
  const hub = await createHub({ port: opts.port, log: opts.log, watch: opts.watch, home: opts.home ?? null, exportDeps: opts.exportDeps, cloud: opts.cloud });
  try {
    const { id, url, slot } = hub.addProject(opts.projectDir);
    await slot!.ready;
    return { url: hub.url, projectUrl: url, projectId: id, token: hub.token, port: hub.port, server: hub.server, hub, payload: () => slot!.payload, close: () => hub.close() };
  } catch (e) {
    await hub.close();
    throw e;
  }
}

/**
 * 已有存活的看板：用令牌注册项目，返回项目链接；没有或不可用时返回 null。
 * 提示里写出那个看板的 Joplo 版本与启动目录；和 ownVersion（当前项目用的 Joplo）不一致时再给一行警告和处理办法（D65）。
 */
export async function attachToRunning(home: string, projectDir: string, log: (s: string) => void, ownVersion = serverVersion()): Promise<{ url: string; port: number; pid: number; version: string | null; dir: string | null } | null> {
  const info = readServerInfo(home);
  if (!info) return null;
  if (!pidAlive(info.pid)) {
    clearServerInfo(home, info.pid);
    return null;
  }
  const base = `http://127.0.0.1:${info.port}`;
  let boardVersion: string | null = null;
  try {
    const ping = await fetch(`${base}/__joplo/ping`, { signal: AbortSignal.timeout(1500) });
    const body = (await ping.json()) as { joplo?: boolean; pid?: number; version?: unknown };
    if (!ping.ok || body.joplo !== true || body.pid !== info.pid) return null;
    boardVersion = typeof body.version === 'string' ? body.version : typeof info.version === 'string' ? info.version : null;
  } catch {
    return null;
  }
  const res = await fetch(`${base}/__joplo/projects`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-joplo-token': info.token },
    body: JSON.stringify({ dir: realProjectDir(projectDir) }),
    // Registration acknowledges the initial compilation, which can take longer than a ping.
    signal: AbortSignal.timeout(120000),
  });
  const body = (await res.json().catch(() => null)) as { url?: string; error?: { message?: string } } | null;
  if (!res.ok || !body?.url) throw new JoploError('UNSUPPORTED_ACTION', `Cannot add the project to the running board (${base}, pid ${info.pid}): ${body?.error?.message ?? `HTTP ${res.status}`}`);
  const dir = typeof info.dir === 'string' ? info.dir : null;
  log(`[joplo] Joined the running board: Joplo ${boardVersion ?? 'version unknown (0.2.6 or earlier)'}, started in ${dir ?? 'an unknown directory'} (pid ${info.pid})`);
  if (boardVersion !== ownVersion)
    log(`[joplo] ! That board runs Joplo ${boardVersion ?? '0.2.6 or earlier'}, this project uses ${ownVersion}; the board may behave differently. To use ${ownVersion}, stop it (Ctrl+C in its terminal, or kill ${info.pid}), then run joplo dev here again.`);
  return { url: body.url, port: info.port, pid: info.pid, version: boardVersion, dir };
}

function openBrowser(url: string, log: (s: string) => void) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).unref();
  } catch {
    log(`[joplo] Cannot open the browser automatically; visit ${url}`);
  }
}

/**
 * Every CLI invocation owns an independent, single-project service and project-local discovery.
 * User-level home remains available for settings, credentials and voice profiles only.
 */
export async function startDev(opts: DevOptions & { home?: string; exportDeps?: Partial<ExportDeps>; /** 测试注入：当前项目的 Joplo 版本。 */ version?: string }): Promise<DevHandle> {
  const log = opts.log ?? ((m: string) => process.stderr.write(m + '\n'));
  const home = opts.home ?? joploHome();
  const projectDir = realProjectDir(opts.projectDir);
  if (!fs.existsSync(projectDir)) throw new JoploError('NOT_FOUND', `Project directory does not exist: ${projectDir}`);
  const previous = readProjectServerInfo(projectDir);
  if (previous && !pidAlive(previous.pid)) clearProjectServerInfo(projectDir, previous.pid);
  let hub: Hub;
  for (let port = opts.port ?? 4790; ; port = port < 4820 ? port + 1 : 0) {
    try {
      hub = await createHub({ port, log, home, isolateProjects: true, serverInfoDir: path.join(projectDir, '.joplo'), version: opts.version, exportDeps: opts.exportDeps, startedIn: projectDir, cloud: opts.cloud });
      break;
    } catch (e) {
      const occupied = e instanceof JoploError && (e.details as { code?: string } | undefined)?.code === 'EADDRINUSE';
      if (!occupied || opts.port !== undefined || port === 0) throw e;
    }
  }
  let url: string;
  try {
    const project = hub.addProject(projectDir);
    await project.slot?.ready;
    url = project.url;
  } catch (e) {
    await hub.close();
    throw e;
  }
  log(`[joplo] Project board listening at ${hub.url}`);
  const cleanup = () => {
    if (readProjectServerInfo(projectDir)?.token === hub.token) clearProjectServerInfo(projectDir, process.pid);
  };
  process.once('exit', cleanup);
  if (opts.open) openBrowser(url, log);
  return {
    url,
    attached: false,
    close: async () => {
      process.off('exit', cleanup);
      await hub.close();
    },
  };
}
