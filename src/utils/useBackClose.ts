import { useEffect, useRef } from 'react';

/**
 * Makes the Android / browser Back button close the top-most open layer
 * (sheet, detail page, non-home tab). Each open layer owns one history entry.
 */
interface Layer {
  close: () => void;
}

const layers: Layer[] = [];
let pushed = 0;
let waitingForPop = false;
let syncQueued = false;

function sync() {
  syncQueued = false;
  if (waitingForPop) return;
  while (pushed < layers.length) {
    pushed++;
    window.history.pushState({ habitLoopDepth: pushed }, '');
  }
  if (pushed > layers.length) {
    waitingForPop = true;
    window.history.go(layers.length - pushed);
  }
}

function queueSync() {
  if (syncQueued) return;
  syncQueued = true;
  window.setTimeout(sync, 0);
}

if (typeof window !== 'undefined') {
  // After a reload the browser keeps our old entries; start from where it really is.
  pushed = window.history.state?.habitLoopDepth ?? 0;
  window.addEventListener('popstate', (e) => {
    pushed = e.state?.habitLoopDepth ?? 0;
    if (waitingForPop) {
      waitingForPop = false;
    } else {
      while (layers.length > pushed) layers.pop()?.close();
    }
    queueSync();
  });
}

export function useBackClose(open: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const layer: Layer = { close: () => closeRef.current() };
    layers.push(layer);
    queueSync();
    return () => {
      const idx = layers.indexOf(layer);
      if (idx >= 0) layers.splice(idx, 1);
      queueSync();
    };
  }, [open]);
}
