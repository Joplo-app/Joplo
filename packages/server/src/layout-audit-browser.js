/* Browser-only read-only geometry audit; source-injected to avoid transpiler helpers. */
(options) => {
  const root = document.querySelector('[data-jexport],[data-jshot],[data-jrender]') || document.querySelector('[data-joplo-stage]');
  if (!root) throw new Error('Layout audit has no render surface');
  const box = r => ({ x: r.left ?? r.x, y: r.top ?? r.y, width: r.width, height: r.height });
  const right = r => r.x + r.width, bottom = r => r.y + r.height;
  const outside = (a, b) => a.x < b.x - 1 || a.y < b.y - 1 || right(a) > right(b) + 1 || bottom(a) > bottom(b) + 1;
  const intersection = (a, b) => Math.max(0, Math.min(right(a), right(b)) - Math.max(a.x, b.x)) * Math.max(0, Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y));
  const unknowns = [], rootBox = box(root.getBoundingClientRect());
  const matches = selector => Array.from(root.querySelectorAll(selector)).concat(root.matches(selector) ? [root] : []);
  const area = value => {
    if (typeof value !== 'string') return { ...value, x: rootBox.x + value.x, y: rootBox.y + value.y };
    const elements = matches(value);
    if (elements.length !== 1) throw new Error(`Layout area ${value} must match exactly one element inside the render surface`);
    return box(elements[0].getBoundingClientRect());
  };
  const content = options.content ? area(options.content) : options.crop ? area(options.crop) : rootBox;
  if (content.width <= 0 || content.height <= 0 || outside(content, rootBox)) throw new Error('Layout content area must be inside the render surface');
  const safeAreas = (options.safeAreas ?? []).map(area);
  const exclude = (options.exclude ?? []).flatMap(matches);
  const ignored = el => exclude.some(x => x === el || x.contains(el));
  const styledVisible = el => {
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || Number(s.opacity) === 0 || e.hasAttribute('hidden')) return false;
      if (e === root) break;
    }
    return true;
  };
  const identity = el => {
    const owner = el.closest('[data-jid]:not([data-jtype="#text"])');
    return { elementId: owner?.getAttribute('data-jid') ?? null, source: owner?.getAttribute('data-jat') ?? null, tag: el.tagName.toLowerCase() };
  };
  const unsupportedClip = el => {
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e), matrix = s.transform === 'none' ? null : new DOMMatrixReadOnly(s.transform);
      if (s.clipPath !== 'none' || s.maskImage !== 'none' || (matrix && (Math.abs(matrix.b) > .0001 || Math.abs(matrix.c) > .0001))) return true;
      if (e === root) break;
    }
    return false;
  };
  const important = [...new Set((options.important ?? []).flatMap(selector => {
    const found = matches(selector);
    if (!found.length) unknowns.push({ elementId: null, source: null, reason: `Important selector ${selector} matched no rendered elements; visibility is unknown` });
    return found;
  }))].filter(el => !ignored(el));
  const importantSet = important.filter(styledVisible);
  for (const el of important.filter(el => !styledVisible(el))) unknowns.push({ ...identity(el), reason: 'Important element is hidden or transparent at this sample; no visible geometry claim is made' });
  const isImportant = el => importantSet.some(x => x === el || x.contains(el));
  const findings = [], textBoxes = [], renderedTexts = [], seen = new Set(), unknownOwners = new Set();
  const MAX_TEXT_AUDIT = 600, MAX_LINE_AUDIT = 400;
  let totalVisibleTextRects = 0;
  const add = (code, el, rect, detail, other) => {
    const id = identity(el), key = `${code}:${id.elementId}:${detail}`;
    if (seen.has(key)) return;
    seen.add(key); findings.push({ code, severity: 'warning', ...id, box: rect, detail, ...(other ? { relatedBox: other } : {}) });
  };
  const intersectBox = (a, b) => {
    const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
    const w = Math.min(right(a), right(b)) - x, h = Math.min(bottom(a), bottom(b)) - y;
    return w > 0 && h > 0 ? { x, y, width: w, height: h } : null;
  };
  const opaqueAlpha = color => {
    if (!color || color === 'none' || color === 'transparent') return 0;
    const m = color.match(/rgba?\(\s*[\d.]+\s*[, ]\s*[\d.]+\s*[, ]\s*[\d.]+(?:\s*[,/]\s*([\d.]+%?))?\s*\)/);
    if (!m) return 1;
    if (m[1] === undefined) return 1;
    return m[1].endsWith('%') ? Number.parseFloat(m[1]) / 100 : Number.parseFloat(m[1]);
  };
  const hasVisibleStrokeOrFill = s => opaqueAlpha(s.backgroundColor) > 0.05
    || ['Top', 'Right', 'Bottom', 'Left'].some(side => Number.parseFloat(s[`border${side}Width`]) >= 0.75 && s[`border${side}Style`] !== 'none' && opaqueAlpha(s[`border${side}Color`]) > 0.05);
  const hasDirectText = el => Array.from(el.childNodes).some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
  const isBrokenByOpaquePlate = (textEl, lineEl, tbRect, crossPt) => {
    // Verify real paint order at the intersection point: if the line paints ABOVE the text, never exempt it!
    if (typeof document.elementsFromPoint === 'function') {
      const stack = document.elementsFromPoint(crossPt.x, crossPt.y);
      const lineIdx = stack.findIndex(e => e === lineEl || lineEl.contains(e));
      const textIdx = stack.findIndex(e => e === textEl || textEl.contains(e));
      if (lineIdx !== -1 && textIdx !== -1 && lineIdx < textIdx) return false;
      for (let k = 0; k < stack.length; k++) {
        const el = stack[k];
        if (el === lineEl || lineEl.contains(el)) break;
        if (el === root || el.contains(lineEl)) continue;
        const s = getComputedStyle(el);
        const tag = el.tagName?.toLowerCase();
        const isOpaqueHtml = opaqueAlpha(s.backgroundColor) >= 0.9 && Number(s.opacity) >= 0.9;
        const isOpaqueSvg = tag === 'rect' && opaqueAlpha(s.fill) >= 0.9 && Number(s.fillOpacity) >= 0.9 && Number(s.opacity) >= 0.9;
        if (isOpaqueHtml || isOpaqueSvg) {
          const pb = box(el.getBoundingClientRect());
          if (pb.x <= tbRect.x + 1 && right(pb) >= right(tbRect) - 1 && pb.y <= tbRect.y + 1 && bottom(pb) >= bottom(tbRect) - 1) return true;
        }
      }
      if (lineIdx !== -1) return false;
    }
    // Fallback for pointer-events:none lines not returned by elementsFromPoint:
    // require explicit opaque plate painted AFTER lineEl in DOM with no higher z-index on lineEl.
    const lineZ = Number.parseInt(getComputedStyle(lineEl).zIndex, 10) || 0;
    for (let p = textEl; p && p !== root; p = p.parentElement) {
      if (p === lineEl || p.contains(lineEl)) break;
      const s = getComputedStyle(p);
      const pz = Number.parseInt(s.zIndex, 10) || 0;
      if (pz < lineZ) continue;
      if (pz === lineZ && !(lineEl.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      if (opaqueAlpha(s.backgroundColor) >= 0.9 && Number(s.opacity) >= 0.9) {
        const pb = box(p.getBoundingClientRect());
        if (pb.x <= tbRect.x + 1 && right(pb) >= right(tbRect) - 1 && pb.y <= tbRect.y + 1 && bottom(pb) >= bottom(tbRect) - 1) return true;
      }
    }
    if (lineEl.ownerSVGElement) {
      for (const el of lineEl.ownerSVGElement.querySelectorAll('rect')) {
        if (!(lineEl.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        if (!(el.compareDocumentPosition(textEl) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        const s = getComputedStyle(el);
        if (opaqueAlpha(s.fill) < 0.9 || Number(s.fillOpacity) < 0.9 || Number(s.opacity) < 0.9) continue;
        const cb = box(el.getBoundingClientRect());
        if (cb.x <= tbRect.x + 1 && right(cb) >= right(tbRect) - 1 && cb.y <= tbRect.y + 1 && bottom(cb) >= bottom(tbRect) - 1) return true;
      }
    }
    return false;
  };
  const visibleClipFor = (el, baseRect) => {
    let vis = intersectBox(baseRect, content);
    if (!vis) return null;
    for (let parent = el; parent && parent !== root.parentElement; parent = parent.parentElement) {
      const style = getComputedStyle(parent), clipX = /hidden|clip|auto|scroll/.test(style.overflowX), clipY = /hidden|clip|auto|scroll/.test(style.overflowY);
      if (!clipX && !clipY) continue;
      const r = parent.getBoundingClientRect(), sx = parent.offsetWidth ? r.width / parent.offsetWidth : 1, sy = parent.offsetHeight ? r.height / parent.offsetHeight : 1;
      const boundary = {
        x: clipX ? r.left + parent.clientLeft * sx : -1e9,
        y: clipY ? r.top + parent.clientTop * sy : -1e9,
        width: clipX ? parent.clientWidth * sx : 2e9,
        height: clipY ? parent.clientHeight * sy : 2e9,
      };
      vis = intersectBox(vis, boundary);
      if (!vis) return null;
    }
    return vis;
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node, count = 0;
  while ((node = walker.nextNode())) {
    if (++count > 5000) break;
    const raw = node.textContent ?? '';
    if (!raw.trim()) continue;
    const el = node.parentElement;
    if (!el || ignored(el) || !styledVisible(el) || /^(script|style|noscript)$/.test(el.tagName.toLowerCase())) continue;
    if (unsupportedClip(el)) {
      const owner = identity(el);
      if (!unknownOwners.has(owner.elementId)) { unknownOwners.add(owner.elementId); unknowns.push({ ...owner, reason: 'Rotation, mask or nonrectangular clipping makes exact text visibility unknown; inspect the evidence' }); }
      continue;
    }
    const id = identity(el);
    const range = document.createRange(); range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.width < .1 || r.height < .1) continue;
      const rect = box(r), text = raw.trim().slice(0, 100);
      textBoxes.push({ ...id, box: rect, text });
      if (outside(rect, content)) add('TEXT_OUTSIDE_CONTENT', el, rect, 'Rendered text line exceeds the declared content frame', content);
      for (let parent = el; parent && parent !== root.parentElement; parent = parent.parentElement) {
        const style = getComputedStyle(parent), clipX = /hidden|clip|auto|scroll/.test(style.overflowX), clipY = /hidden|clip|auto|scroll/.test(style.overflowY);
        if (!clipX && !clipY) continue;
        const r = parent.getBoundingClientRect(), sx = parent.offsetWidth ? r.width / parent.offsetWidth : 1, sy = parent.offsetHeight ? r.height / parent.offsetHeight : 1;
        const boundary = { x: r.left + parent.clientLeft * sx, y: r.top + parent.clientTop * sy, width: parent.clientWidth * sx, height: parent.clientHeight * sy };
        if ((clipX && (rect.x < boundary.x - 1 || right(rect) > right(boundary) + 1)) || (clipY && (rect.y < boundary.y - 1 || bottom(rect) > bottom(boundary) + 1))) {
          add('TEXT_CLIPPED', el, rect, 'Rendered text line crosses an ancestor padding-box clipping boundary', boundary); break;
        }
      }
      if (isImportant(el)) for (const region of safeAreas) if (intersection(rect, region) > 1) add('IMPORTANT_IN_SAFE_AREA', el, rect, 'Declared important text intersects a reserved safe area', region);
    }
    // Measure contiguous non-multi-space glyph runs clipped to visible ancestor bounds so wide monospace gaps ("A        B")
    // do not false-positive and completely overflow-clipped text does not trigger phantom TEXT_OVERLAP.
    const runRe = /\S+(?: \S+)*/g;
    let m;
    while ((m = runRe.exec(raw))) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue;
        const vis = visibleClipFor(el, box(r));
        if (!vis || vis.width < 1 || vis.height < 1) continue;
        totalVisibleTextRects++;
        if (renderedTexts.length < MAX_TEXT_AUDIT) renderedTexts.push({ el, node, id, box: vis, text: m[0].slice(0, 100) });
      }
    }
    range.detach();
  }
  // Optical typography checks (ref-to-pptx inspired): distinct visible text-node glyph collisions & hairlines crossing text.
  // Note: do NOT unconditionally skip parent/child elements — an absolutely positioned child can still overlap its parent's direct text node.
  for (let i = 0; i < renderedTexts.length; i++) {
    const a = renderedTexts[i];
    for (let j = i + 1; j < renderedTexts.length; j++) {
      const b = renderedTexts[j];
      if (a.node === b.node) continue;
      const depthX = Math.min(right(a.box), right(b.box)) - Math.max(a.box.x, b.box.x);
      const depthY = Math.min(bottom(a.box), bottom(b.box)) - Math.max(a.box.y, b.box.y);
      const area = depthX > 0 && depthY > 0 ? depthX * depthY : 0;
      const minArea = Math.min(a.box.width * a.box.height, b.box.width * b.box.height);
      if (depthX > 2 && depthY > 2 && area > 4 && minArea > 0 && area > 0.03 * minArea) {
        add('TEXT_OVERLAP', a.el, a.box, `Rendered text "${a.text.slice(0, 24)}" overlaps "${b.text.slice(0, 24)}" (${b.id.elementId ?? b.id.tag})`, b.box);
      }
    }
  }
  const lines = [];
  const pushSvgSegment = (el, p, q) => {
    const lbox = { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), width: Math.max(1, Math.abs(p.x - q.x)), height: Math.max(1, Math.abs(p.y - q.y)) };
    if (intersection(lbox, content) <= 0) return;
    if (Math.abs(p.y - q.y) <= 1.5 && Math.abs(p.x - q.x) >= 10) lines.push({ el, axis: 'h', pos: (p.y + q.y) / 2, start: Math.min(p.x, q.x), end: Math.max(p.x, q.x), box: lbox });
    else if (Math.abs(p.x - q.x) <= 1.5 && Math.abs(p.y - q.y) >= 10) lines.push({ el, axis: 'v', pos: (p.x + q.x) / 2, start: Math.min(p.y, q.y), end: Math.max(p.y, q.y), box: lbox });
  };
  for (const el of root.querySelectorAll('line')) {
    if (ignored(el) || !styledVisible(el)) continue;
    const s = getComputedStyle(el);
    if (opaqueAlpha(s.stroke) <= 0.05 || Number(s.strokeOpacity) <= 0.05 || Number.parseFloat(s.strokeWidth) <= 0) continue;
    const ctm = el.getScreenCTM?.();
    if (!ctm) continue;
    pushSvgSegment(el, new DOMPoint(el.x1.baseVal.value, el.y1.baseVal.value).matrixTransform(ctm), new DOMPoint(el.x2.baseVal.value, el.y2.baseVal.value).matrixTransform(ctm));
  }
  for (const el of root.querySelectorAll('path')) {
    if (ignored(el) || !styledVisible(el)) continue;
    const s = getComputedStyle(el);
    if (opaqueAlpha(s.stroke) <= 0.05 || Number(s.strokeOpacity) <= 0.05 || Number.parseFloat(s.strokeWidth) <= 0) continue;
    const d = el.getAttribute('d')?.trim() ?? '';
    const m = d.match(/^M\s*(-?[\d.]+)[,\s]+(-?[\d.]+)\s*(H|h|V|v|L|l)\s*(-?[\d.]+)(?:[,\s]+(-?[\d.]+))?$/);
    if (!m) continue;
    const ctm = el.getScreenCTM?.();
    if (!ctm) continue;
    const x1 = Number(m[1]), y1 = Number(m[2]), cmd = m[3], a1 = Number(m[4]), a2 = m[5] !== undefined ? Number(m[5]) : 0;
    const x2 = cmd === 'H' ? a1 : cmd === 'h' ? x1 + a1 : cmd === 'L' ? a1 : cmd === 'l' ? x1 + a1 : x1;
    const y2 = cmd === 'V' ? a1 : cmd === 'v' ? y1 + a1 : cmd === 'L' ? a2 : cmd === 'l' ? y1 + a2 : y1;
    pushSvgSegment(el, new DOMPoint(x1, y1).matrixTransform(ctm), new DOMPoint(x2, y2).matrixTransform(ctm));
  }
  for (const el of root.querySelectorAll('div,span,hr')) {
    if (hasDirectText(el) || ignored(el) || !styledVisible(el)) continue;
    const r = box(el.getBoundingClientRect());
    if (r.width <= 0 || r.height <= 0 || intersection(r, content) <= 0) continue;
    const isH = r.height <= 4.5 && r.width >= 16, isV = r.width <= 4.5 && r.height >= 16;
    if (!isH && !isV) continue;
    if (!hasVisibleStrokeOrFill(getComputedStyle(el))) continue;
    if (isH) lines.push({ el, axis: 'h', pos: r.y + r.height / 2, start: r.x, end: right(r), box: r });
    else lines.push({ el, axis: 'v', pos: r.x + r.width / 2, start: r.y, end: bottom(r), box: r });
  }
  const checkedLines = lines.slice(0, MAX_LINE_AUDIT);
  for (const ln of checkedLines) {
    const lnId = identity(ln.el).elementId ?? ln.el.tagName.toLowerCase();
    for (const tb of renderedTexts) {
      if (ln.el === tb.el || tb.el.contains(ln.el)) continue;
      const crosses = ln.axis === 'h'
        ? (ln.pos > tb.box.y + 2 && ln.pos < bottom(tb.box) - 2 && ln.start < right(tb.box) - 2 && ln.end > tb.box.x + 2)
        : (ln.pos > tb.box.x + 2 && ln.pos < right(tb.box) - 2 && ln.start < bottom(tb.box) - 2 && ln.end > tb.box.y + 2);
      if (!crosses) continue;
      const crossPt = ln.axis === 'h'
        ? { x: Math.max(ln.start, tb.box.x) + (Math.min(ln.end, right(tb.box)) - Math.max(ln.start, tb.box.x)) / 2, y: ln.pos }
        : { x: ln.pos, y: Math.max(ln.start, tb.box.y) + (Math.min(ln.end, bottom(tb.box)) - Math.max(ln.start, tb.box.y)) / 2 };
      if (!isBrokenByOpaquePlate(tb.el, ln.el, tb.box, crossPt)) {
        add('LINE_CROSSES_TEXT', tb.el, tb.box, `Rule/line (${lnId}) crosses rendered text "${tb.text.slice(0, 24)}"`, ln.box);
      }
    }
  }
  const elements = importantSet.slice(0, 500).map(el => ({ el, ...identity(el), box: box(el.getBoundingClientRect()) }));
  for (let i = 0; i < elements.length; i++) {
    const a = elements[i];
    if (a.box.width <= 0 || a.box.height <= 0) continue;
    if (unsupportedClip(a.el)) { unknowns.push({ ...identity(a.el), reason: 'Declared important geometry has rotation/masking; visibility is unknown' }); continue; }
    if (outside(a.box, content)) add('IMPORTANT_OUTSIDE_CONTENT', a.el, a.box, 'Declared important element exceeds the content frame', content);
    for (const region of safeAreas) if (intersection(a.box, region) > 1) add('IMPORTANT_IN_SAFE_AREA', a.el, a.box, 'Declared important element intersects a reserved safe area', region);
    for (let j = i + 1; j < elements.length; j++) {
      const b = elements[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const overlap = intersection(a.box, b.box), smaller = Math.min(a.box.width * a.box.height, b.box.width * b.box.height);
      if (smaller > 0 && overlap / smaller > .1) add('POSSIBLE_OCCLUSION', a.el, a.box, `Geometry-only heuristic overlaps ${b.elementId ?? b.tag}; paint order and actual occlusion are not proven`, b.box);
    }
  }
  const phases = [];
  for (const animation of root.getAnimations({ subtree: true })) {
    if (animation.id !== 'jenter') continue;
    const current = animation.currentTime, end = animation.effect?.getComputedTiming().endTime;
    if (typeof current === 'number' && typeof end === 'number' && Number.isFinite(end) && end >= current) phases.push({ phase: 'enter-end', afterMs: end - current });
  }
  for (const el of [...root.querySelectorAll('[data-joplo-audit-phases]'), ...(root.hasAttribute('data-joplo-audit-phases') ? [root] : [])]) {
    try {
      const hints = JSON.parse(el.getAttribute('data-joplo-audit-phases'));
      if (!Number.isFinite(hints.clockMs) || !Array.isArray(hints.phases)) throw new Error();
      for (const hint of hints.phases) if (['camera-end', 'camera-waypoint', 'drift-mid', 'drift-end'].includes(hint.phase) && Number.isFinite(hint.atMs) && hint.atMs >= hints.clockMs) phases.push({ phase: hint.phase, afterMs: hint.atMs - hints.clockMs });
    } catch { unknowns.push({ ...identity(el), reason: 'Invalid plugin audit phase hints were ignored' }); }
  }
  if (totalVisibleTextRects > MAX_TEXT_AUDIT) unknowns.push({ elementId: null, source: null, reason: `Text overlap audit checked ${renderedTexts.length} of ${totalVisibleTextRects} visible text runs; truncated` });
  if (lines.length > MAX_LINE_AUDIT) unknowns.push({ elementId: null, source: null, reason: `Line-crossing audit checked ${checkedLines.length} of ${lines.length} candidate lines; truncated` });
  const truncated = count > 5000 || important.length > 500 || totalVisibleTextRects > MAX_TEXT_AUDIT || lines.length > MAX_LINE_AUDIT;
  return { root: rootBox, content, safeAreas, elements: elements.map(({ el, ...rest }) => rest), textBoxes, findings, unknowns, phases, truncated, coverage: { textChecked: renderedTexts.length, textTotal: totalVisibleTextRects, lineChecked: checkedLines.length, lineTotal: lines.length }, coordinates: 'page-css-pixels', fonts: { status: document.fonts.status, families: [...new Set(textBoxes.map(t => t.elementId).filter(Boolean).map(id => { const el = root.querySelector(`[data-jid="${CSS.escape(id)}"]`); return el ? getComputedStyle(el).fontFamily : ''; }))] } };
}
