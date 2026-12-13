/** An exposed choice is a better pointer target than the center of its group.
 * Collapsed menus and older plugins still use their normal control anchor. */
export function controlTarget(stage: HTMLElement, id: string, choice?: string): HTMLElement | null {
  const key = CSS.escape(id);
  const control = stage.querySelector<HTMLElement>(`[data-jcontrol="${key}"]`);
  if (control && choice != null) {
    for (const option of control.querySelectorAll<HTMLElement>(`[data-jchoice="${CSS.escape(choice)}"]`)) {
      // Nested controls can reuse a value. A hidden tab/panel can also retain a
      // measured layout box while another copy of the choice is on screen.
      if (option.closest('[data-jcontrol]') !== control || !option.getClientRects().length) continue;
      const hidden = option.closest('[hidden], [inert], [aria-hidden="true"]');
      if (hidden && stage.contains(hidden)) continue;
      if (getComputedStyle(option).visibility === 'visible') return option;
    }
  }
  return control ?? stage.querySelector<HTMLElement>(`[data-jid="${key}"]`);
}

/** A plugin can reveal a clipped row in its own scroller before we measure
 * the cursor. Passive measurements (e.g. overlays) must never move the view. */
export function revealControlChoice(target: HTMLElement) {
  if (target.hasAttribute('data-jchoice')) {
    target.dispatchEvent(new Event('joplo:reveal-choice', { bubbles: true }));
  }
}
