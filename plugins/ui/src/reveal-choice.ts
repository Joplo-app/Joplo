import { useLayoutEffect, type RefObject } from 'react';
import { rectOf } from '@joplo-app/kit/renderer';

// Use stage coordinates (including rotated mobile playback), then convert back
// to CSS pixels for scrollTop. Never scroll the page or an outer stage.
export function revealChoice(section: HTMLElement, choice: HTMLElement) {
  if (section.scrollHeight <= section.clientHeight || !section.offsetHeight) return;
  const box = rectOf(section);
  const row = rectOf(choice);
  if (!box.height || !row.height) return;
  const scale = box.height / section.offsetHeight;
  const top = (row.top - box.top) / scale - section.clientTop;
  const height = row.height / scale;
  const room = section.clientHeight - height;
  const style = getComputedStyle(section);
  // Respect padding reserved for playback controls where the row fits. A
  // taller-than-viewport choice starts at its label instead of hiding it.
  const before = Math.min(parseFloat(style.paddingTop) || 0, Math.max(0, room / 2));
  const after = Math.min(parseFloat(style.paddingBottom) || 0, Math.max(0, room / 2));
  const delta = top < before || room < 0 ? top - before : Math.max(0, top - room + after);
  if (Math.abs(delta) > 0.5) section.scrollTop += delta;
}

/** Playback requests the next row before moving its cursor. Seeking, exported
 * frames and local selections instead enter via the current input value. */
export function useRevealChoice(sectionRef: RefObject<HTMLElement | null>, activeValue: string | undefined) {
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const owned = (el: HTMLElement) => el.closest<HTMLElement>('[data-jcontrol]')?.dataset.jcontrol === section.dataset.jid;
    // Long timelines have an inner list so the result stays in view.
    const reveal = (choice: HTMLElement) => {
      const list = choice.closest<HTMLElement>('[data-jcontrol]');
      if (list && list !== section) revealChoice(list, choice);
      revealChoice(section, choice);
    };
    const prepare = (event: Event) => {
      if (event.target instanceof HTMLElement && owned(event.target)) reveal(event.target);
    };
    section.addEventListener('joplo:reveal-choice', prepare);
    const choice = activeValue === undefined ? undefined :
      Array.from(section.querySelectorAll<HTMLElement>('[data-jchoice]')).find(el => el.dataset.jchoice === activeValue && owned(el));
    const observer = new ResizeObserver(() => { if (choice) reveal(choice); });
    if (choice) {
      reveal(choice);
      observer.observe(section);
      observer.observe(choice);
      for (const child of section.children) observer.observe(child);
    } else if (activeValue === undefined) {
      section.scrollTop = 0;
      for (const list of section.querySelectorAll<HTMLElement>('[data-jcontrol]')) {
        if (list.dataset.jcontrol === section.dataset.jid) list.scrollTop = 0;
      }
    }
    return () => {
      observer.disconnect();
      section.removeEventListener('joplo:reveal-choice', prepare);
    };
  }, [sectionRef, activeValue]);
}
