import { useCallback, useSyncExternalStore } from 'react';

const CC_KEY = 'joplo.viewer.cc';
let memoryCc = true;
const listeners = new Set<() => void>();

function readCc(): boolean {
  if (typeof window === 'undefined') return memoryCc;
  try {
    const v = window.localStorage.getItem(CC_KEY);
    if (v === '0' || v === 'false') return false;
    if (v === '1' || v === 'true') return true;
  } catch {
    /* private mode / blocked storage falls back to session memory */
  }
  return memoryCc;
}

function writeCc(next: boolean): void {
  memoryCc = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CC_KEY, next ? '1' : '0');
    } catch {
      /* ignore */
    }
  }
  for (const fn of listeners) fn();
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

/** Viewer-only subtitle display preference; never enters IR, URL, or export renderers. */
export function useSubtitlesEnabled(): [boolean, () => void] {
  const on = useSyncExternalStore(subscribe, readCc, () => true);
  const toggle = useCallback(() => writeCc(!readCc()), []);
  return [on, toggle];
}
