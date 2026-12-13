import type { FrameReadiness } from '../runtime/frame-readiness';
import { useScrollState } from './scroll-state';
import { useEngineAnimations } from './engine-animations';
import { EngineClockContext } from './engine-motion';
import { playgroundState, type Playground, type Action } from '@joplo-app/core/runtime';
import { editableTarget, inputOwner, hoverAction, HoverIntent, resolveDropTarget, dropTarget } from '../runtime/input';
import { coarseFrame, type ClockSource, type ClockFrame } from '../runtime/clock';
import type { ActionPresentation } from '@joplo-app/kit/plugin';
import { projectThemes } from '@joplo-app/core/runtime';
import { useI18n } from '../i18n/context';
/**
 * 舞台：在固定尺寸的画框里渲染当前画面。弹窗、Toast、演示覆盖层都在画框内部分层，
 * 不 portal 到 document.body，因此截图、元素索引与遮挡检查都只看舞台本身。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { Marks } from './Marks';
import { Cues } from './Cues';
import { keyboardAt } from './story-data';
import { CameraLayer, contentBounds, useCamera, type CameraSpec } from './camera';
import { clampPan, wheelFactor, zoomAt, type View } from './camera-math';
import { AnimatePresence } from 'motion/react';
import { motion } from './engine-motion';
import { VIEWPORT_SIZE, changedAt, marksAt, cardAt, focusAt, type StreamPlan, type PlayState, type Project, type Toast } from '@joplo-app/core/runtime';
import { RenderContext, RenderNode, type RenderMode, type StreamingCtx } from './components';
import { Rough, ThemeContext, type RoughRegistry, type StageTheme } from './rough';
import { resolveLook, type AppearanceFont, type AppearanceStroke } from './appearance';
import { rectOf } from './rect';
import { usePluginObservers } from './plugins';

export const VIEWPORTS = VIEWPORT_SIZE;
export type Viewport = keyof typeof VIEWPORTS;

export function viewportOf(project: Project, state: PlayState): Viewport {
  return project.scenes[state.sceneId]?.viewport === 'mobile' ? 'mobile' : 'desktop';
}

/**
 * 点击命中的元素：文本节点（#text）不单独响应；操作时优先取最近的可操作祖先
 * （点到按钮里的文字或图标也算点按钮），检查（⌥+单击）时取最内层的元素，便于精确选中。
 */
export function pickTarget(el: HTMLElement, mode: RenderMode, inspect = false): HTMLElement | null {
  // 架构图连线的标签画在单独一层：点标签等于点这条连线
  const edgeLabel = el.closest<HTMLElement>('[data-jedge-for]');
  if (edgeLabel) {
    const stage = el.closest('[data-joplo-stage]');
    const edge = stage?.querySelector<HTMLElement>(`[data-jid="${CSS.escape(edgeLabel.dataset.jedgeFor ?? '')}"]`);
    if (edge) return edge;
  }
  if (mode === 'demo' && !inspect) {
    const inter = el.closest<HTMLElement>('[data-jinteractive]');
    if (inter) return inter;
  }
  return el.closest<HTMLElement>('[data-jid]:not([data-jtype="#text"])');
}

const STILL_CLOCK: ClockFrame = { timeMs: 0, elapsedMs: 0, rawMs: 0, running: false, speed: 1 };
const noClock: ClockSource = { subscribe: () => () => {}, getSnapshot: () => STILL_CLOCK };
export type StageProps = {
  sampling?:boolean;
  frameReadiness?:FrameReadiness;
  visibleSubtitle?: string;
  playground?: Playground | null;
  freeMode?: boolean;
  clock?: ClockSource;
  gesture?: ActionPresentation | null;
  onStageInput?: (explore?: boolean) => void;
  onAction?: (action: Action, native?: Action) => void;
  project: Project;
  state: PlayState;
  theme: StageTheme;
  mode: RenderMode;
  selectedId?: string | null;
  preview?: { nodeId: string; text: string } | null;
  animate?: boolean;
  /** 控制器正在预演的步骤（尚未提交），按键记录与输入预览使用。 */
  activeStep?: number | null;
  registry?: RoughRegistry | null;
  /** 下一步操作的目标：Toast 会避开它（PRD 8.8）。 */
  nextTargetId?: string | null;
  /** 跳转（重置、上一步、切换场景）时递增：旧 Toast 直接移除，不播放退出动画。 */
  epoch?: number;
  /** inspect = 按住 ⌥（Alt）单击：检查元素，不操作原型。 */
  onNodeClick?: (nodeId: string, point: { x: number; y: number }, opts: { inspect: boolean }) => void;
  stageRef?: (el: HTMLDivElement | null) => void;
  overlay?: ReactNode;
  /** 预览宽度：覆盖页面自身的 viewport（目录画廊等测试用；D44 起看板不再切换设备）。 */
  viewportOverride?: Viewport | { width: number; height: number } | null;
  /** 镜头（D43）：对准这个画面里的某些元素；null = 不用镜头（整页按舞台显示）。 */
  camera?: CameraSpec | null;
  /** 要显示的画面（有层级的方案是某一层自己的画面）；缺省为状态里的路径画面。各层共享同一份状态。 */
  sceneId?: string | null;
  /** 自由缩放与平移（T-director2）：滚轮 / 触控板捏合缩放、拖动平移；null = 不允许（静态截图、视频）。 */
  zoom?: ZoomProps | null;
  /** 检查模式（看板的「检查」开关，D55）：单击 = 检查元素（与按住 ⌥ 单击相同），不执行步骤。 */
  inspect?: boolean;
  /** 字体（D55）：null / 缺省 = 跟随主题；否则用 --jp-font 覆盖主题的字体。 */
  font?: AppearanceFont | null;
  /** 线条（D55）：null / 缺省 = 跟随主题的 --jp-stroke。 */
  stroke?: AppearanceStroke | null;
  /** 观众在舞台上的输入次数（D92 R6，控制器的 snap.inputs）：传给插件 frame.inputs。 */
  inputs?: number;
  /** 流式输出（D56，演示控制器的 streamAt + 暂停）：position 等于当前位置时，这一步 stream 的文字逐字出现。 */
  stream?: { position: number; speed: number; paused: boolean; plan: readonly StreamPlan[]; voice?: () => number | null } | null;
};

export type ZoomApi = { zoomBy: (factor: number) => void; fit: () => void };
export type ZoomProps = {
  /** 变化时丢弃用户的缩放，镜头重新接管（导演跟随：每一步；手动：换层）。 */
  resetKey: string;
  onApi?: (api: ZoomApi | null) => void;
  /** 用户视图变化：null = 跟随镜头。 */
  onChange?: (user: View | null) => void;
};

/** 滚轮落在还能继续滚动的区域（聊天记录、滚动区）里时，让它自己滚动，不缩放。 */
function scrollsItself(target: EventTarget | null, root: HTMLElement, dy: number): boolean {
  for (let el = target instanceof HTMLElement ? target : null; el && el !== root; el = el.parentElement) {
    const oy = getComputedStyle(el).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
      if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    }
  }
  return false;
}

export function Stage({ visibleSubtitle, sampling=false,frameReadiness, project, state, theme, mode, selectedId = null, preview = null, activeStep = null, animate = true, registry = null, nextTargetId = null, epoch = 0, onNodeClick, stageRef, overlay, viewportOverride = null, camera = null, sceneId = null, zoom = null, inspect: inspectMode = false, font = null, stroke: strokeOverride = null, stream = null, playground = null, freeMode = false, clock, gesture = null, onStageInput, onAction, inputs = 0 }: StageProps) {
  const { t: i18n } = useI18n();
  // 只在运行 / 暂停 / 倍速变化时重渲染整个舞台；逐帧的呈现器自己订阅 useEngineFrame()
  const frame = useSyncExternalStore((clock ?? noClock).subscribe, () => coarseFrame(clock ?? noClock), noClock.getSnapshot);
  const viewState = useMemo(() => mode === 'demo' ? playgroundState(state, playground) : state, [state, playground, mode]);
  // A viewer edit owns that input while exploring. Keep the frozen script preview
  // intact in the controller so reset/resume can restore it without losing progress.
  const shownPreview = preview && mode === 'demo' && playground?.effects.some(e => e.type === 'set' && e.path === `inputs.${preview.nodeId}`) ? null : preview;
  // 舞台输入计数（D92 R6）：宿主传入的控制器计数 + 舞台自己看到的输入 + 进入自由体验，变化即让插件先落定展示
  const [touches, setTouches] = useState(0);
  const touch = (explore = true) => { setTouches((n) => n + 1); onStageInput?.(explore); };
  const inputCount = inputs + touches + (freeMode ? 1 : 0);
  const inputFns = useRef({ onStageInput, onAction, freeMode, frame, touch });
  inputFns.current = { onStageInput, onAction, freeMode, frame, touch };
  // 观众接管后，元素 onClick 的 go() 只在本地层换页面：报告的是时间线所在的页面时，显示本地层的页面（与 core shownSceneOf 同一规则）
  const shownId = sceneId && sceneId !== state.sceneId ? sceneId : viewState.sceneId;
  const scene = project.scenes[shownId];
  const vp = viewportOverride ? (typeof viewportOverride === 'string' ? VIEWPORTS[viewportOverride] : viewportOverride) : VIEWPORTS[scene?.viewport === 'mobile' ? 'mobile' : 'desktop'];
  const [dialogLayer, setDialogLayer] = useState<HTMLDivElement | null>(null);
  // 外观（D51 / D55）：线条缺省由主题的 --jp-stroke 决定（内置主题或项目 themes/<name>.css），可以单独覆盖；字体覆盖写成 --jp-font
  const look = useMemo(() => resolveLook({ theme, font, stroke: strokeOverride }, projectThemes(project), i18n), [theme, font, strokeOverride, project.themes, project.plugins]);
  const stroke = look.stroke;
  // 流式输出（D56）：只由 IR 与当前位置推导，截图、视频、发布站一致。
  // 过渡卡与场景封面（D61）不在舞台里画：由调用方用幕布（Curtain）盖在整个舞台区域上，不进设备外框；
  // 舞台只在停在过渡卡上时收起按键记录。角色名牌已删除（会遮挡内容），说话人改在字幕里。
  const scenario = project.scenarios[state.scenarioId];
  const card = cardAt(project, state.scenarioId, state.position);
  const streamPlans = stream && stream.position === state.position && scenario ? stream.plan : null;
  const streaming = useMemo<StreamingCtx | null>(
    () => (streamPlans?.length && stream ? { plans: new Map(streamPlans.map((x) => [x.path, { keep: x.keep, ms: x.ms, voice: x.pace === 'voice' }])), key: `${state.scenarioId}#${state.position}`, paused: stream.paused, speed: stream.speed, voice: stream.voice } : null),
    [streamPlans, stream?.paused, stream?.speed, stream?.voice, state.scenarioId, state.position],
  );
  const changed = useMemo(() => changedAt(project, state.scenarioId, state.position), [project, state.scenarioId, state.position]);
  const ext = state.position > 0 ? scenario?.steps[state.position - 1]?.ext : scenario?.ext;
  const marks = useMemo(() => marksAt(project, state.scenarioId, state.position), [project, state.scenarioId, state.position]);
  // 焦点（D70）：这一步的提示与默认的结果揭晓，只由 IR 与当前位置推导（core 的 focusAt）
  const focus = useMemo(() => focusAt(project, state.scenarioId, state.position), [project, state.scenarioId, state.position]);
  const keyboard = keyboardAt(scenario, state.position, activeStep, preview);
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEngineAnimations(rootRef, clock);
  useScrollState(rootRef, scenario, state.position, epoch, freeMode);
  // 用户的缩放平移（T-director2）：resetKey 变化时丢弃，镜头重新接管
  const [user, setUserState] = useState<View | null>(null);
  const userRef = useRef<View | null>(null);
  const onChangeRef = useRef(zoom?.onChange);
  onChangeRef.current = zoom?.onChange;
  const setUser = (v: View | null) => {
    userRef.current = v;
    setUserState(v);
    onChangeRef.current?.(v);
  };
  const resetKey = zoom ? `${zoom.resetKey}|${epoch}` : '';
  useLayoutEffect(() => {
    if (userRef.current) setUser(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);
  const cam = useCamera(camera, { width: vp.width, height: vp.height, animate, clock, deps: [state, scene], user, establish: project.autoFocus !== false });
  usePluginObservers(rootRef, Object.keys(project.plugins ?? {}), {
    frame: { sampling, clock: clock ? frame : undefined, gesture, playground: !!playground?.effects.length, resetKey: `${shownId}:${epoch}`, inputs: inputCount, mode, animate, scenarioId: state.scenarioId, sceneId: shownId, position: state.position, focus: camera?.targets ?? null, nextTarget: nextTargetId, selectedId, theme }, ext: ext ?? {},
  });
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    for (const el of root.querySelectorAll('[data-jhover]')) el.removeAttribute('data-jhover');
    const a = gesture?.action;
    if (a?.type === 'hover') root.querySelector(`[data-jid="${CSS.escape(a.target)}"]`)?.setAttribute('data-jhover', '');
  }, [gesture?.action]);
  const zoomOn = !!zoom;
  const gestureActions = useMemo(() => {
    const workId = scenario?.workId;
    const current = scenario?.steps[state.position]?.action;
    const all = Object.values(project.scenarios).filter(sc => sc.workId === workId).flatMap(sc => sc.steps.map(st => st.action));
    return [...(current ? [current] : []), ...all, ...Object.values(project.works[workId ?? '']?.free ?? {}).map(r => r.action)];
  }, [project, scenario, state.position]);
  const gestureFor = (type: 'drag' | 'hover', element: HTMLElement) => {
    for (let node: HTMLElement | null = element; node && node !== rootRef.current; node = node.parentElement) {
      const action = gestureActions.find(a => a.type === type && 'target' in a && a.target === node!.dataset.jid);
      if (action) return action;
    }
    return undefined;
  };
  const draggable = new Set(gestureActions.flatMap(a => a.type === 'drag' ? [a.target] : []));
  const scrollIntentUntil = useRef(0);
  useLayoutEffect(() => { scrollIntentUntil.current = 0; }, [epoch, shownId]);
  const hoverFns = useRef({ gestureActions, inspectMode });
  hoverFns.current = { gestureActions, inspectMode };
  const hover = useRef<HoverIntent | null>(null);
  if (!hover.current) hover.current = new HoverIntent(
    id => {
      const el = rootRef.current?.querySelector<HTMLElement>(`[data-jid="${CSS.escape(id)}"]`);
      if (!el || !el.getBoundingClientRect().width) return undefined;
      const a = hoverFns.current.gestureActions.find(a => a.type === 'hover' && a.target === id);
      return a?.type === 'hover' ? a : undefined;
    },
    () => !inputFns.current.onAction || hoverFns.current.inspectMode || (clock?.getSnapshot().running ?? inputFns.current.frame.running),
    a => inputFns.current.onAction?.(a),
  );
  const cancelHover = () => hover.current?.reset();
  useEffect(() => cancelHover, [epoch, shownId]);
  useEffect(() => { if (frame.running) cancelHover(); }, [frame.running]);

  /** 当前视图（用户的，或镜头此刻的目标视图），在它上面继续缩放平移，并把内容夹在画面里。 */
  const setClamped = (v: View) => {
    const wrap = cam.wrapRef.current;
    const b = wrap ? contentBounds(wrap, cam.contentRef.current, vp.width, vp.height) : { x: 0, y: 0, w: vp.width, h: vp.height };
    setUser(clampPan(v, vp.width, vp.height, b));
  };
  const nowView = () => userRef.current ?? cam.current.current;
  const zoomAround = (factor: number, pt: { x: number; y: number }) => setClamped(zoomAt(nowView(), factor, pt));
  const apiRef = useRef<ZoomApi>({ zoomBy: () => undefined, fit: () => undefined });
  apiRef.current.zoomBy = (f) => zoomAround(f, { x: vp.width / 2, y: vp.height / 2 });
  apiRef.current.fit = () => setUser(null);
  const onApi = zoom?.onApi;
  useEffect(() => {
    if (!onApi) return;
    onApi(apiRef.current);
    return () => onApi(null);
  }, [onApi]);
  // 滚轮 / 触控板捏合（Chrome、Firefox 以 ctrl+wheel 表示捏合；Safari 用 gesture 事件），以鼠标位置为中心
  const zoomFns = useRef({ zoomAround, setClamped, nowView });
  zoomFns.current = { zoomAround, setClamped, nowView };
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !zoomOn && !onStageInput) return;
    const pt = (cx: number, cy: number) => {
      const r = rectOf(el);
      const s = r.width / el.offsetWidth || 1;
      return { x: (cx - r.left) / s, y: (cy - r.top) / s };
    };
    const onWheel = (e: WheelEvent) => {
      if (inspectMode) return;
      inputFns.current.touch();
      // Keep the entire wheel burst in its scroll area, even after reaching its edge.
      // Native scrolling consumes the first event too; inertia must not become stage zoom.
      if (!e.ctrlKey && (scrollsItself(e.target, el, e.deltaY) || e.timeStamp < scrollIntentUntil.current)) { scrollIntentUntil.current = e.timeStamp + 500; return; }
      if (!zoomOn) return;
      e.preventDefault();
      zoomFns.current.zoomAround(wheelFactor(e.deltaY, { ctrlKey: e.ctrlKey, deltaMode: e.deltaMode }), pt(e.clientX, e.clientY));
    };
    let g: { v: View; p: { x: number; y: number } } | null = null;
    type GE = Event & { scale: number; clientX: number; clientY: number };
    const gStart = (e: Event) => {
      inputFns.current.touch();
      e.preventDefault();
      const ge = e as GE;
      g = { v: zoomFns.current.nowView(), p: pt(ge.clientX, ge.clientY) };
    };
    const gChange = (e: Event) => {
      e.preventDefault();
      if (g) zoomFns.current.setClamped(zoomAt(g.v, (e as GE).scale, g.p));
    };
    el.addEventListener('wheel', onWheel, { passive: false, capture: true });
    el.addEventListener('gesturestart', gStart);
    el.addEventListener('gesturechange', gChange);
    return () => {
      el.removeEventListener('wheel', onWheel, true);
      el.removeEventListener('gesturestart', gStart);
      el.removeEventListener('gesturechange', gChange);
    };
  }, [zoomOn, !!onStageInput, inspectMode]);
  // 拖动平移：移动超过 4px 才算拖动，之后的 click 不当作点击元素
  const drag = useRef<{ x: number; y: number; v: View; moved: boolean; id: number; target?: string; scroll?: {element:HTMLElement;x:number;y:number}; source?: { el: HTMLElement; scale: number; translate: string; pointerEvents: string } } | null>(null);
  /**
   * 拖动一个声明过的源（D92 U1）：元素按自己的本地坐标跟着指针走（含插件画面与镜头的缩放），拖动中对命中测试透明，
   * 结束（松手、Esc、pointercancel、丢失捕获、卸载）时一律回到原样：内联样式还原、data-jdragging 移除。
   */
  const releaseSource = () => {
    const src = drag.current?.source;
    if (!src) return;
    src.el.style.translate = src.translate;
    src.el.style.pointerEvents = src.pointerEvents;
    src.el.removeAttribute('data-jdragging');
    drag.current!.source = undefined;
  };
  const cancelDrag = () => {
    const d = drag.current;
    releaseSource();
    drag.current = null;
    if (d) try { rootRef.current?.releasePointerCapture?.(d.id); } catch { /* not captured */ }
  };
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape' && drag.current?.source) { e.preventDefault(); suppressClick.current = true; cancelDrag(); } };
    // 窗口失焦、页面隐藏：松手事件可能永远不会来，统一取消（D92 R3）
    const onLeave = () => { if (drag.current) { if (drag.current.moved) suppressClick.current = true; cancelDrag(); } };
    const onVisibility = () => { if (document.visibilityState === 'hidden') onLeave(); };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onLeave);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('blur', onLeave); document.removeEventListener('visibilitychange', onVisibility); cancelDrag(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const suppressClick = useRef(false);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((!zoomOn && !onAction) || e.button !== 0 || e.altKey || inspectMode) return;
    // 一次拖动只属于按下它的那根指针：别的指针（多指触摸、混合输入）不能顶掉它（D92 R3）
    if (drag.current && drag.current.id !== e.pointerId) return;
    const el = e.target as HTMLElement;
    const target = el.closest<HTMLElement>('[data-jdraggable]');
    const owner = inputOwner({ editable: editableTarget(el), draggable: !!target, plugin: !!el.closest('[data-jgesture-view]') });
    if (owner === 'edit' || owner === 'plugin') return;
    let scroll: HTMLElement | null = null;
    if (e.pointerType === 'touch' && owner !== 'drag') for (let n: HTMLElement | null = el; n && n !== rootRef.current; n = n.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1) { scroll = n; break; }
    }
    drag.current = { x: e.clientX, y: e.clientY, v: nowView(), moved: false, id: e.pointerId, ...(owner === 'drag' && target ? {target:target.dataset.jid} : {}), ...(scroll ? {scroll:{element:scroll,x:scroll.scrollLeft,y:scroll.scrollTop}} : {}) };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !(e.buttons & 1)) return;
    const el = rootRef.current!;
    const s = rectOf(el).width / el.offsetWidth || 1;
    const dx = (e.clientX - d.x) / s;
    const dy = (e.clientY - d.y) / s;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) {
      d.moved = true;
      el.setPointerCapture?.(d.id);
      const source = d.target ? el.querySelector<HTMLElement>(`[data-jid="${CSS.escape(d.target)}"]`) : null;
      if (source) {
        // 被抓起的元素不再播放自己的变形飞行；本地坐标 = 屏幕位移 ÷ 它此刻的总缩放
        for (const a of source.getAnimations?.() ?? []) if (a.id === 'jmotion') a.cancel();
        const scale = source.getBoundingClientRect().width / (source.offsetWidth || 1) || 1;
        d.source = { el: source, scale, translate: source.style.translate, pointerEvents: source.style.pointerEvents };
        source.style.pointerEvents = 'none';
        source.setAttribute('data-jdragging', '');
      }
    }
    if (d.source) d.source.el.style.translate = `${(e.clientX - d.x) / d.source.scale}px ${(e.clientY - d.y) / d.source.scale}px`;
    if (d.scroll) { scrollIntentUntil.current = e.timeStamp + 500; d.scroll.element.scrollLeft = d.scroll.x - dx; d.scroll.element.scrollTop = d.scroll.y - dy; }
    else if (!d.target) setClamped({ k: d.v.k, tx: d.v.tx + dx, ty: d.v.ty + dy });
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d && d.id !== e.pointerId) return;
    if (d?.moved) {
      suppressClick.current = true;
      if (d.target && e.type !== 'pointercancel') {
        const ids = gestureActions.flatMap(a => a.type === 'drag' && a.target === d.target && typeof a.to === 'string' ? [a.to] : []);
        const pointOnly = gestureActions.some(a => a.type === 'drag' && a.target === d.target && typeof a.to !== 'string');
        const dragged = d.source?.el.getBoundingClientRect() ?? null;
        const boxes = ids.flatMap(id => { const el = rootRef.current?.querySelector<HTMLElement>(`[data-jid="${CSS.escape(id)}"]`); return el ? [{ id, r: el.getBoundingClientRect() }] : []; });
        const stagePx = rootRef.current ? rectOf(rootRef.current).width / (rootRef.current.offsetWidth || 1) : 1;
        const to = dropTarget({ x: e.clientX, y: e.clientY }, dragged, boxes, 48 * stagePx) ?? (pointOnly ? toFramePoint(e.clientX, e.clientY) : null);
        releaseSource();
        // 没落在任何声明的目标上（也不接受坐标落点）：回到原位，不改状态
        if (to !== null) onAction?.({ type: 'drag', target: d.target, to });
      }
    }
    releaseSource();
    drag.current = null;
  };

  const toFramePoint = (clientX: number, clientY: number) => {
    const el = rootRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = rectOf(el);
    const s = r.width / el.offsetWidth || 1;
    return { x: (clientX - r.left) / s, y: (clientY - r.top) / s };
  };

  const pluginAction = (action: Action): Action => {
    if (action.type !== 'drag' || typeof action.to === 'string') return action;
    const destinations = gestureActions.flatMap(a => a.type === 'drag' && a.target === action.target && typeof a.to === 'string' ? [a.to] : []);
    const to = resolveDropTarget(action.to, destinations, id => {
      const el = rootRef.current?.querySelector<HTMLElement>(`[data-jid="${CSS.escape(id)}"]`);
      if (!el) return null;
      const b = el.getBoundingClientRect(), start = toFramePoint(b.left, b.top), end = toFramePoint(b.right, b.bottom);
      return { ...start, width: end.x - start.x, height: end.y - start.y };
    });
    return { ...action, to };
  };

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!onNodeClick && !onAction) return;
    const inspect = e.altKey || inspectMode;
    const hit = pickTarget(e.target as HTMLElement, mode, inspect);
    if (!hit || !rootRef.current?.contains(hit)) return;
    // Unmodeled layout/text is blank space, unless an author declared an action on it.
    if (!inspect && !hit.hasAttribute('data-jinteractive') && !gestureActions.some(a => 'target' in a && a.target === hit.dataset.jid)) return;
    e.preventDefault();
    if (onNodeClick) onNodeClick(hit.dataset.jid!, toFramePoint(e.clientX, e.clientY), { inspect });
    else onAction?.({ type: 'click', target: hit.dataset.jid! });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (editableTarget(e.target as HTMLElement)) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-jid]');
    const dragAction = gestureActions.find(a => a.type === 'drag' && a.target === el?.dataset.jid);
    if (dragAction && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); onAction?.(dragAction); return; }
    const next = scenario?.steps[state.position]?.action;
    if (next?.type === 'press' && !e.repeat) {
      const keys = `${e.metaKey ? '⌘' : ''}${e.ctrlKey ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}${e.shiftKey && e.key.length === 1 ? 'Shift+' : ''}${e.key}`;
      if (keys.toLowerCase() === next.keys.toLowerCase()) { e.preventDefault(); onAction?.(next); return; }
    }
    if (!onNodeClick || (e.key !== 'Enter' && e.key !== ' ')) return;
    const t = e.target as HTMLElement;
    if (t.tagName === 'BUTTON') return; // 原生按钮会自己触发 click
    const hit = pickTarget(t, mode, e.altKey || inspectMode);
    if (!hit) return;
    e.preventDefault();
    const r = rectOf(hit);
    onNodeClick(hit.dataset.jid!, toFramePoint(r.left + r.width / 2, r.top + r.height / 2), { inspect: e.altKey || inspectMode });
  };

  return (
    <EngineClockContext.Provider value={clock}><ThemeContext.Provider value={{ theme, stroke, font: look.font, registry }}>
      <div
        ref={(el) => {
          rootRef.current = el;
          stageRef?.(el);
        }}
        data-joplo-stage=""
        data-theme={theme}
        data-stroke={stroke}
        data-font={look.font ?? undefined}
        data-mode={mode}
        data-jstill={animate ? undefined : ''}
        data-jfree={freeMode ? '' : undefined}
        data-jpaused={clock && !frame.running ? '' : undefined}
        data-scene={shownId}
        data-width={vp.width}
        className="jstage relative overflow-hidden"
        onClick={onClick}
        onKeyDown={onKeyDown}
        onPointerDownCapture={e => {
          suppressClick.current = false;
          if (e.altKey || inspectMode) return;
          touch(false);
        }}
        onKeyDownCapture={e => {
          if (e.altKey || inspectMode || ['Tab', 'Shift', 'Control', 'Meta', 'Alt', 'Escape'].includes(e.key)) return;
          touch();
          if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) scrollIntentUntil.current = e.timeStamp + 500;
        }}
        onPointerOver={e => {
          if (!onAction || inspectMode || e.pointerType === 'touch' || (clock?.getSnapshot().running ?? frame.running)) return;
          const a = gestureFor('hover', e.target as HTMLElement);
          // A raycast surface reports its precise hit through ctx.hover instead.
          if ((e.target as HTMLElement).closest('[data-jgesture-view]')) return;
          hover.current?.move(a?.type === 'hover' ? a.target : null);
        }}
        onPointerOut={e => {
          const a = e.relatedTarget instanceof HTMLElement ? gestureFor('hover', e.relatedTarget) : undefined;
          hover.current?.move(a?.type === 'hover' ? a.target : null);
        }}
        onScrollCapture={e => {
          if (!onAction || (clock?.getSnapshot().running ?? frame.running) || e.timeStamp > scrollIntentUntil.current) return;
          const scroller = e.target as HTMLElement;
          const target = scroller.closest<HTMLElement>('[data-jid]')?.dataset.jid;
          if (!target) return;
          const dest = gestureActions.find(a => a.type === 'scroll' && a.target === target && typeof a.to === 'string' && (() => {
            const el = scroller.querySelector(`[data-jid="${CSS.escape(a.to)}"]`); if (!el) return false;
            const r = el.getBoundingClientRect(), box = scroller.getBoundingClientRect(); return r.top >= box.top - 2 && r.bottom <= box.bottom + 2;
          })());
          onAction({ type: 'scroll', target, to: dest?.type === 'scroll' ? dest.to : { x: scroller.scrollLeft, y: scroller.scrollTop } });
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={e => {
          onPointerUp(e);
          if (e.pointerType !== 'touch' || suppressClick.current || !onAction) return;
          const a = gestureFor('hover', e.target as HTMLElement);
          if (a?.type === 'hover') { const input = hoverAction(a.target, 0, a.ms, 'touch'); if (input) onAction(input); suppressClick.current = true; }
        }}
        onPointerCancel={onPointerUp}
        onLostPointerCapture={() => { if (drag.current?.source) { suppressClick.current = true; cancelDrag(); } }}
        onClickCapture={(e) => {
          if (!suppressClick.current) return;
          suppressClick.current = false;
          e.stopPropagation();
          e.preventDefault();
        }}
        data-zoomable={zoomOn ? '' : undefined}
        data-user-zoom={user ? String(Math.round(user.k * 100) / 100) : undefined}
        style={{ ...look.style, width: vp.width, height: vp.height, touchAction: zoomOn ? 'none' : undefined, cursor: drag.current?.moved ? 'grabbing' : undefined }}
      >
        {/* 镜头包住画面内容与弹窗层（它们一起平移缩放）；Toast 与演示覆盖层在镜头之外 */}
        <div ref={cam.wrapRef} className="absolute inset-0" style={{ transformOrigin: '0 0' }} data-jcamera={camera ? '' : undefined}>
          {scene ? (
            <RenderContext.Provider value={{ visibleSubtitle, sampling,frameReadiness, assets: project.mediaAssets, act: onAction ? (target, action, native) => onAction(pluginAction({ ...action, target }), native ? pluginAction(native) : undefined) : undefined, hover: id => hover.current?.move(id), interactive: !!onAction && mode === 'demo' && !inspectMode, draggable: onAction ? draggable : undefined, clock: clock ? frame : undefined, gesture, playground: !!playground?.effects.length, resetKey: `${shownId}:${epoch}`, inputs: inputCount, scene, stage: rootRef.current, state: viewState, mode, selectedId, preview: shownPreview, dialogLayer, animate, width: vp.width, focus: camera?.targets.length ? camera.targets : null, ext, streaming, changed, plugins: project.plugins, nextTargetId }}>
              {/* 换层（换画面）时淡入 */}
              <motion.div key={shownId} className="absolute inset-0" ref={cam.contentRef} initial={animate ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
                <RenderNode node={scene.root} />
              </motion.div>
            </RenderContext.Provider>
          ) : (
            <div className="flex h-full items-center justify-center text-[var(--jp-danger)]">{i18n.stage.stageNotFound}{shownId}</div>
          )}
          <div ref={setDialogLayer} className="pointer-events-none absolute inset-0 z-20 [&>*]:pointer-events-auto" data-jlayer="dialog" />
          <Marks key={shownId} marks={marks} wrapRef={cam.wrapRef} contentRef={cam.contentRef} width={vp.width} height={vp.height} animate={animate} pulseKey={`${state.scenarioId}:${state.position}:${shownId}`} />
          {camera ? <CameraLayer view={cam.view} animate={animate} pulseKey={camera.key} /> : null}
          {card ? null : <Cues focus={focus} wrapRef={cam.wrapRef} contentRef={cam.contentRef} width={vp.width} height={vp.height} view={cam.view} nextTargetId={nextTargetId} cameraTargets={cam.view?.mode === 'focus' ? (camera?.targets ?? []) : []} animate={animate} pulseKey={`${state.scenarioId}:${state.position}:${shownId}`} />}
        </div>
        <ToastLayer key={epoch} toasts={state.toasts} nextTargetId={nextTargetId} animate={animate} rootRef={rootRef} />
        {keyboard && !card ? <div className="pointer-events-none absolute left-1/2 z-30 flex max-w-[70%] -translate-x-1/2 items-center gap-1.5 rounded border border-[var(--jp-line)] bg-[var(--jp-surface)] px-3 py-1.5 text-[14px] text-[var(--jp-ink)]" style={{ bottom: Math.max(60, state.toasts.length ? state.toasts.length * 64 + 40 : 0) }} data-jlayer="keyboard">
          {keyboard.kind === 'type' ? <><span className="shrink-0 text-[var(--jp-muted)]">{i18n.stage.keyboardType}</span><span className="truncate">{keyboard.text || '…'}</span></> : keyboard.keys.map((key, i) => <kbd key={i} className="rounded border border-[var(--jp-line-strong)] bg-[var(--jp-subtle)] px-1.5 py-0.5 font-[var(--jp-font-mono)]">{key}</kbd>)}
        </div> : null}
        {overlay ? <div className="pointer-events-none absolute inset-0 z-40" data-jlayer="overlay">{overlay}</div> : null}
      </div>
    </ThemeContext.Provider></EngineClockContext.Provider>
  );
}

type Corner = 'br' | 'tr' | 'bl' | 'tl' | 'bc';
const CORNER_CLASS: Record<Corner, string> = {
  br: 'right-5 bottom-5 items-end',
  tr: 'right-5 top-14 items-end',
  bl: 'left-5 bottom-5 items-start',
  tl: 'left-5 top-14 items-start',
  bc: 'left-1/2 -translate-x-1/2 bottom-5 items-center',
};
const TOAST_STYLE: Record<Toast['tone'], { c: string; bg: string; icon: string }> = {
  success: { c: 'var(--jp-ok)', bg: 'color-mix(in srgb, var(--jp-ok) 8%, var(--jp-surface))', icon: '✓' },
  error: { c: 'var(--jp-danger)', bg: 'color-mix(in srgb, var(--jp-danger) 8%, var(--jp-surface))', icon: '!' },
  info: { c: 'var(--jp-ink)', bg: 'var(--jp-surface)', icon: 'i' },
};

/** Toast 放在舞台内；若与下一步操作目标重叠，换到其他角落。 */
function ToastLayer({ toasts, nextTargetId, animate, rootRef }: { toasts: Toast[]; nextTargetId: string | null; animate: boolean; rootRef: React.RefObject<HTMLDivElement | null> }) {
  const [corner, setCorner] = useState<Corner>('br');

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || toasts.length === 0) return;
    const target = nextTargetId ? root.querySelector<HTMLElement>(`[data-jid="${CSS.escape(nextTargetId)}"]`) : null;
    if (!target) {
      setCorner('br');
      return;
    }
    const s = rectOf(root).width / root.offsetWidth || 1;
    const rr = rectOf(root);
    const tr = rectOf(target);
    const t = { x: (tr.left - rr.left) / s, y: (tr.top - rr.top) / s, w: tr.width / s, h: tr.height / s };
    const W = root.offsetWidth;
    const H = root.offsetHeight;
    const tw = Math.min(380, W - 40);
    const th = 64 * toasts.length + 10;
    const boxes: Record<Corner, { x: number; y: number }> = {
      br: { x: W - 20 - tw, y: H - 20 - th },
      tr: { x: W - 20 - tw, y: 56 },
      bl: { x: 20, y: H - 20 - th },
      tl: { x: 20, y: 56 },
      bc: { x: (W - tw) / 2, y: H - 20 - th },
    };
    const overlap = (b: { x: number; y: number }) => !(b.x + tw < t.x || t.x + t.w < b.x || b.y + th < t.y || t.y + t.h < b.y);
    const pick = (['br', 'tr', 'bc', 'bl', 'tl'] as Corner[]).find((c) => !overlap(boxes[c])) ?? 'br';
    setCorner(pick);
  }, [toasts, nextTargetId, rootRef]);

  return (
    <div className={`pointer-events-none absolute z-30 flex max-w-[calc(100%-40px)] flex-col gap-2 ${CORNER_CLASS[corner]}`} data-jlayer="toast">
      <AnimatePresence>
        {toasts.map((t) => {
          const st = TOAST_STYLE[t.tone];
          return (
            <motion.div
              key={t.id}
              data-jtoast={t.id}
              role="status"
              className="jbox flex w-[380px] max-w-full items-center gap-3 px-4 py-3 shadow-[4px_4px_0_rgba(30,30,30,0.15)] [.jstage[data-theme=clean]_&]:rounded-md"
              style={{ background: st.bg, color: st.c, borderColor: st.c }}
              initial={animate ? { opacity: 0, y: 16 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animate ? { opacity: 0 } : undefined}
              transition={{ duration: 0.25 }}
            >
              <ToastRough id={t.id} stroke={st.c} />
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white" style={{ background: st.c }}>
                {st.icon}
              </span>
              <span className="text-[15px] leading-snug text-[var(--jp-ink)]">{t.text}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

function ToastRough({ id, stroke }: { id: string; stroke: string }) {
  return <Rough seedKey={`toast:${id}`} stroke={stroke} strokeWidth={1.6} />;
}
