import { sharedControls } from '../lib/juice-shared';
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import * as ReactDOMClient from 'react-dom/client';
import * as JSX from 'react/jsx-runtime';
import * as JSXDev from 'react/jsx-dev-runtime';
/**
 * 插件运行时注册表（D86）：看板、截图路由与发布站共用。
 *
 * 载入方式：
 * - 看板（joplo dev）：IR 推送里带每个插件运行时的地址（Vite 提供的 /@fs/…），loadPluginRuntimes 动态 import；
 * - 发布站（joplo build）：每个插件运行时打成一个文件，以 <script type="module"> 内联在入口脚本之前，
 *   执行时 push 到 globalThis.__JOPLO_PLUGINS__；本模块载入时取走已有的，之后的 push 直接注册。
 *
 * 不变量：同一个插件 id 只注册一次（热更新换地址时重新载入并替换）；接口版本不一致时不注册，记录原因，
 * 舞台把它的组件画成带说明的占位框，演示其余部分照常播放。
 */
import { useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import { PLUGIN_API_VERSION, type PluginRuntime, type PluginObservation, type PluginObserver, type PluginObserve } from '@joplo-app/kit/plugin';

// 接口版本只有 kit 里那一份：宿主与插件对同一个数字
export { PLUGIN_API_VERSION };

export type PluginStatus = { state: 'loading' } | { state: 'ready'; runtime: PluginRuntime } | { state: 'error'; message: string };

const status = new Map<string, PluginStatus>();
const loadedUrl = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;
const notify = () => {
  version++;
  for (const l of listeners) l();
};

function isRuntime(v: unknown): v is PluginRuntime {
  return typeof v === 'object' && v !== null && typeof (v as PluginRuntime).id === 'string' && typeof (v as PluginRuntime).components === 'object';
}

/** 注册一个插件运行时（发布站的内联脚本、看板的动态 import 都走这里）。 */
export function registerPluginRuntime(v: unknown, expectedId?: string): void {
  const r = (v && typeof v === 'object' && 'default' in v ? (v as { default: unknown }).default : v) as unknown;
  if (!isRuntime(r)) {
    if (expectedId) status.set(expectedId, { state: 'error', message: 'runtime module has no default export made with defineRuntime' });
    notify();
    return;
  }
  if (expectedId && r.id !== expectedId) status.set(expectedId, { state: 'error', message: `runtime id is ${r.id}, expected ${expectedId}` });
  else if (r.apiVersion !== PLUGIN_API_VERSION) status.set(r.id, { state: 'error', message: `plugin API ${String(r.apiVersion)}; this Joplo supports ${PLUGIN_API_VERSION}` });
  else status.set(r.id, { state: 'ready', runtime: r });
  notify();
}

// 发布站：内联的插件脚本可能先于本模块执行
type Factory = { id: string; load(): void };
type Queue = { push: (v: unknown) => unknown };
const g = globalThis as {
  __JOPLO_PLUGINS__?: unknown[] | Queue;
  __JOPLO_SHARED__?: Record<string, unknown>;
  __JOPLO_PLUGIN_FACTORIES__?: Factory[] | { push(factory: Factory): void };
};
g.__JOPLO_SHARED__ = { ...sharedControls, react: React, 'react/jsx-runtime': JSX, 'react/jsx-dev-runtime': JSXDev, 'react-dom': ReactDOM, 'react-dom/client': ReactDOMClient };
const early = Array.isArray(g.__JOPLO_PLUGINS__) ? g.__JOPLO_PLUGINS__ : [];
g.__JOPLO_PLUGINS__ = { push: (v: unknown) => registerPluginRuntime(v) };
for (const v of early) registerPluginRuntime(v);
const factories = Array.isArray(g.__JOPLO_PLUGIN_FACTORIES__) ? g.__JOPLO_PLUGIN_FACTORIES__ : [];
const loadFactory = (factory: Factory) => {
  try { factory.load(); }
  catch (e) { status.set(factory.id, { state: 'error', message: e instanceof Error ? e.message : String(e) }); notify(); }
};
g.__JOPLO_PLUGIN_FACTORIES__ = { push: loadFactory };
for (const factory of factories) loadFactory(factory);

/** 看板：按 IR 推送的地址载入（地址没变就不重复载入）。 */
const loading = new Map<string, Promise<void>>();
export async function loadPluginRuntimes(urls: Readonly<Record<string, string>> | null | undefined): Promise<void> {
  const work:Promise<void>[]=[];
  for (const [id,url] of Object.entries(urls??{})) {
    if(loadedUrl.get(id)===url){const pending=loading.get(id);if(pending)work.push(pending);continue;}
    const prev=status.get(id);
    loadedUrl.set(id,url);
    // Keep an already-ready runtime mounted while fetching an updated bundle so hot reload never flashes placeholders.
    if(prev?.state!=='ready'){status.set(id,{state:'loading'});notify();}
    const pending=import(/* @vite-ignore */ url).then(
      m=>{if(loadedUrl.get(id)===url)registerPluginRuntime(m,id);},
      e=>{if(loadedUrl.get(id)===url){status.set(id,{state:'error',message:e instanceof Error?e.message:String(e)});notify();}},
    );
    loading.set(id,pending);work.push(pending);
  }
  await Promise.all(work);
}

/** 某个插件此刻的状态；从未请求过的插件视为 loading（发布站的脚本还没执行，或看板还没收到地址）。 */
export function pluginStatus(id: string): PluginStatus {
  return status.get(id) ?? { state: 'loading' };
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** React：插件状态变化时重新渲染。 */
export function usePluginStatus(id: string): PluginStatus {
  useSyncExternalStore(subscribe, () => version, () => version);
  return pluginStatus(id);
}

/** Observers see committed stage DOM, including all host-owned anchors. Failures are isolated to one observer. */
export function usePluginObservers(root: RefObject<HTMLElement | null>, ids: readonly string[], context: PluginObservation): void {
  useSyncExternalStore(subscribe, () => version, () => version);
  const active = useRef(new Map<string, { factory: PluginObserve; root: HTMLElement; key: string; instance?: PluginObserver }>());
  const destroy = (record: { instance?: PluginObserver }) => {
    try { record.instance?.destroy(); } catch (error) { console.warn('Joplo plugin observer cleanup failed', error); }
  };
  useLayoutEffect(() => () => { for (const record of active.current.values()) destroy(record); active.current.clear(); }, []);
  useLayoutEffect(() => {
    const el = root.current;
    // 只按画面重建（D92）：接力的下一章与同一画面上的换章继续用同一个观察器，进退场、变形与镜头不断开；
    // 跳转与重置由 frame.resetKey 告诉观察器丢弃本地状态
    const key = context.frame.sceneId;
    for (const [id, record] of active.current) {
      const state = pluginStatus(id);
      if (!ids.includes(id) || state.state !== 'ready' || state.runtime.observe !== record.factory || record.root !== el || record.key !== key) {
        destroy(record); active.current.delete(id);
      }
    }
    if (!el) return;
    for (const id of ids) {
      const state = pluginStatus(id);
      const factory = state.state === 'ready' ? state.runtime.observe : undefined;
      if (!factory) continue;
      let record = active.current.get(id);
      try {
        if (!record) {
          record = { factory, root: el, key };
          active.current.set(id, record);
          record.instance = factory(el, context);
        }
        record.instance?.update(context);
      } catch (error) {
        // A failed instance stays disabled until scene/runtime changes; no repeated update crash loop.
        destroy(record ?? {});
        if (record) record.instance = undefined;
        console.warn(`Joplo plugin ${id} observer failed`, error);
      }
    }
  });
}

/**
 * 某种视口（例如 mobile）的外框装饰，由启用的插件运行时提供。
 * 两个插件都给同一种视口提供装饰时，取插件 id 排在前面的那个（与载入先后无关，结果稳定），并在控制台说明一次。
 */
const viewportConflicts = new Set<string>();
export function viewportDecoration(name: string) {
  const owners = [...status.entries()].filter(([, entry]) => entry.state === 'ready' && entry.runtime.viewports?.[name]).map(([id]) => id).sort();
  if (!owners.length) return undefined;
  if (owners.length > 1 && !viewportConflicts.has(`${name}|${owners.join(',')}`)) {
    viewportConflicts.add(`${name}|${owners.join(',')}`);
    console.warn(`Joplo: plugins ${owners.join(', ')} all decorate the ${name} viewport; using ${owners[0]}`);
  }
  const entry = status.get(owners[0]!)!;
  return entry.state === 'ready' ? entry.runtime.viewports![name] : undefined;
}
