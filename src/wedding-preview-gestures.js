import { useLayoutEffect, useRef, useState } from 'react';

export const defaultPreviewZoom = 100;
export const minPreviewZoom = 50;
export const maxPreviewZoom = 300;

function getPinch(points) {
  const [a, b] = points.values();
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
  };
}

function getAnchor(surface, point) {
  const rect = surface.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return { u: (point.x - rect.left) / rect.width, v: (point.y - rect.top) / rect.height };
}

export function useWeddingPreviewGestures(stage, surface) {
  const [zoom, setZoom] = useState(defaultPreviewZoom);
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map());
  const pinch = useRef(null);
  const pending = useRef(null);

  useLayoutEffect(() => {
    // Reposition after the new CSS dimensions have taken effect.
    const anchor = pending.current;
    pending.current = null;
    if (anchor && stage.current && surface.current) alignPoint(stage.current, surface.current, anchor);
  }, [stage, surface, zoom]);

  function changeZoom(next, origin) {
    if (next === zoom) {
      pending.current = null;
      if (origin) alignPoint(stage.current, surface.current, origin);
    } else {
      pending.current = origin;
    }
    setZoom(next);
  }

  function zoomTo(next) {
    const rect = stage.current.getBoundingClientRect();
    const point = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const anchor = surface.current && getAnchor(surface.current, point);
    changeZoom(next, anchor && { ...anchor, ...point });
  }

  function fit() {
    pending.current = null;
    setZoom(defaultPreviewZoom);
    stage.current.scrollTo(0, 0);
  }

  function start(event) {
    const element = event.currentTarget;
    const points = pointers.current;
    const touch = event.pointerType === 'touch';
    if (!surface.current?.getBoundingClientRect().width || points.size >= 2) return;
    if (points.size && (!touch || !points.values().next().value.touch)) return;
    if (!touch && (event.button !== 0 ||
        (element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight))) return;

    points.set(event.pointerId, { x: event.clientX, y: event.clientY, touch });
    element.setPointerCapture(event.pointerId);
    if (!touch) {
      event.preventDefault();
      setDragging(true);
    } else if (points.size === 2) {
      const center = getPinch(points);
      const anchor = getAnchor(surface.current, center);
      if (anchor) pinch.current = { ...anchor, distance: center.distance, startZoom: zoom };
    }
  }

  function move(event) {
    const points = pointers.current;
    const previous = points.get(event.pointerId);
    if (!previous) return;
    const point = { x: event.clientX, y: event.clientY, touch: previous.touch };
    points.set(event.pointerId, point);

    if (pinch.current) {
      const { x, y, distance } = getPinch(points);
      const { u, v, startZoom, distance: startDistance } = pinch.current;
      const next = Math.max(minPreviewZoom, Math.min(maxPreviewZoom, Math.round(startZoom * distance / startDistance)));
      changeZoom(next, { x, y, u, v });
    } else {
      event.currentTarget.scrollLeft += previous.x - point.x;
      event.currentTarget.scrollTop += previous.y - point.y;
    }
  }

  function end(event) {
    if (!pointers.current.delete(event.pointerId)) return;
    pinch.current = null;
    setDragging(false);
  }

  return {
    zoom, zoomTo, fit,
    gestureProps: {
      'data-zoomed': zoom > defaultPreviewZoom,
      'data-dragging': dragging,
      onPointerDown: start,
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
    },
  };
}

function alignPoint(stage, surface, { x, y, u, v }) {
  const rect = surface.getBoundingClientRect();
  stage.scrollLeft += rect.left + rect.width * u - x;
  stage.scrollTop += rect.top + rect.height * v - y;
}
