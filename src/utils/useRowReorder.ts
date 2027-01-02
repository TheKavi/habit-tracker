import { CSSProperties, RefObject, useEffect, useRef, useState } from 'react';

const EDGE_TOP = 110;
/** Measured from the bottom of the screen, so it includes the navigation bar. */
const EDGE_BOTTOM = 170;
const MAX_SPEED = 14;

interface DragState {
  id: string;
  from: number;
  to: number;
  offset: number;
  /** Distance the other rows shift to open a gap. */
  step: number;
}

/**
 * Vertical drag to reorder for rows marked with data-reorder-id inside containerRef.
 * Rows only slide visually while dragging and the list is reordered once, on release:
 * moving the held element in the DOM makes the browser drop the touch and lose the drop.
 */
export function useRowReorder(
  containerRef: RefObject<HTMLElement | null>,
  onMove: (id: string, toIndex: number) => void
) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  const begin = (id: string, pointerId: number, clientY: number) => {
    stopRef.current?.();
    const rows = [
      ...(containerRef.current?.querySelectorAll<HTMLElement>('[data-reorder-id]') ?? []),
    ];
    const from = rows.findIndex((r) => r.dataset.reorderId === id);
    if (from < 0) return;

    const boxes = rows.map((r) => {
      const b = r.getBoundingClientRect();
      return { top: b.top + window.scrollY, bottom: b.bottom + window.scrollY };
    });
    const held = boxes[from];
    const last = boxes[boxes.length - 1];
    const gap = boxes.length > 1 ? boxes[1].top - boxes[0].bottom : 0;
    const startY = clientY + window.scrollY;
    let y = clientY;
    let frame = 0;
    let state: DragState = { id, from, to: from, offset: 0, step: held.bottom - held.top + gap };

    const update = () => {
      const offset = Math.max(
        boxes[0].top - held.top,
        Math.min(last.bottom - held.bottom, y + window.scrollY - startY)
      );
      // A row makes way once the held row covers half of it.
      let to = from;
      boxes.forEach((b, i) => {
        const middle = (b.top + b.bottom) / 2;
        if (i > from && held.bottom + offset > middle) to = Math.max(to, i);
        if (i < from && held.top + offset < middle) to = Math.min(to, i);
      });
      if (offset === state.offset && to === state.to) return;
      state = { ...state, offset, to };
      setDrag(state);
    };

    const tick = () => {
      const over = y - (window.innerHeight - EDGE_BOTTOM);
      const under = EDGE_TOP - y;
      const moved = Math.abs(y + window.scrollY - startY) > 8;
      if (moved && over > 0) window.scrollBy(0, Math.min(MAX_SPEED, 3 + over / 6));
      else if (moved && under > 0) window.scrollBy(0, -Math.min(MAX_SPEED, 3 + under / 6));
      update();
      frame = requestAnimationFrame(tick);
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerId === pointerId) y = e.clientY;
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
      stopRef.current = null;
      setDrag(null);
    };
    // On window, so letting go anywhere on the screen counts.
    const handleUp = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      y = e.clientY;
      update();
      const { to } = state;
      stop();
      if (to !== from) onMoveRef.current(id, to);
    };
    const handleCancel = (e: PointerEvent) => {
      if (e.pointerId === pointerId) stop();
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
    stopRef.current = stop;
    setDrag(state);
    frame = requestAnimationFrame(tick);
  };

  const rowStyle = (id: string, index: number): CSSProperties => {
    if (!drag) return {};
    if (drag.id === id) {
      return { transform: `translateY(${drag.offset}px)`, position: 'relative', zIndex: 5 };
    }
    const shift =
      index > drag.from && index <= drag.to
        ? -drag.step
        : index < drag.from && index >= drag.to
        ? drag.step
        : 0;
    return { transform: `translateY(${shift}px)`, transition: 'transform 0.16s ease' };
  };

  return { draggingId: drag?.id ?? null, begin, rowStyle };
}

export function moveItem<T extends { id: string }>(items: T[], id: string, toIndex: number): T[] {
  const from = items.findIndex((item) => item.id === id);
  if (from < 0) return items;
  const next = [...items];
  next.splice(toIndex, 0, ...next.splice(from, 1));
  return next;
}
