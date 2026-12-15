"use client";

import React, { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface LightboxPhoto {
  /** The largest copy there is: what is studied full screen. */
  src: string;
  alt?: string;
}

const MAX_ZOOM = 4;
const STEP = 1.6;

/**
 * Photos full screen, as every phone's gallery (bloodykheeng, 15 Dec 2026: "photos on lists lack maximisable, be wise
 * everywhere you see a photo"): black whatever the theme, swipe or arrows between them, zoom by double-click or
 * double-tap, the wheel, a pinch or the + and − buttons, drag a zoomed photo, Esc or X to close. Our own Tailwind with
 * plain img (no PrimeReact, no next/image resizing), so the storefront and the dashboards share it.
 */
export function PhotoLightbox({ photos, start = 0, onClose }: { photos: LightboxPhoto[]; start?: number; onClose: () => void }) {
  const [index, setIndex] = useState(Math.min(Math.max(start, 0), photos.length - 1));
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startX: number; startY: number; panX: number; panY: number; pinch: number; zoom: number; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const closeButton = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDialogElement>(null);
  const photo = photos[index];

  const reset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };
  const go = useCallback((by: number) => {
    setIndex((i) => (i + by + photos.length) % photos.length);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [photos.length]);
  const zoomTo = (next: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(1, next));
    setZoom(z);
    if (z === 1) setPan({ x: 0, y: 0 });
  };

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // A native modal dialog sits in the browser's top layer: above every header, sidebar and PrimeReact overlay with no
    // z-index to guess, the page behind made inert, and Esc closing it (the cancel event below).
    const dialog = box.current;
    if (dialog && !dialog.open) dialog.showModal();
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && photos.length > 1) go(1);
      else if (e.key === "ArrowLeft" && photos.length > 1) go(-1);
      else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(MAX_ZOOM, z * STEP));
      else if (e.key === "-") setZoom((z) => (z / STEP <= 1.05 ? 1 : z / STEP));
    };
    window.addEventListener("keydown", onKey);
    return () => {
      if (dialog?.open) dialog.close();
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [go, onClose, photos.length]);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a, b] = [...pointers.current.values()];
    gesture.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y, pinch: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0, zoom, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const points = [...pointers.current.values()];
    if (points.length >= 2 && g.pinch > 0) {
      const now = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      zoomTo(g.zoom * (now / g.pinch));
      g.moved = true;
      return;
    }
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) g.moved = true;
    if (zoom > 1) setPan({ x: g.panX + dx, y: g.panY + dy });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (!g || pointers.current.size > 0) return;
    const dx = e.clientX - g.startX;
    // A swipe between photos when not zoomed.
    if (zoom === 1 && photos.length > 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - g.startY)) go(dx < 0 ? 1 : -1);
    // A double tap (touch and pen; a mouse has onDoubleClick) zooms in or back out.
    else if (!g.moved && e.pointerType !== "mouse") {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        if (zoom > 1) reset();
        else zoomTo(2.5);
        lastTap.current = 0;
      } else lastTap.current = now;
    }
    gesture.current = null;
  };

  if (!photo) return null;
  const round = "inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40";

  return createPortal(
    <dialog
      ref={box}
      aria-label={photo.alt ? `Photo: ${photo.alt}` : "Photo"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-0 h-dvh max-h-none w-dvw max-w-none select-none border-0 bg-black p-0 text-white backdrop:bg-black open:flex open:flex-col"
    >
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3">
        <span className="rounded-full bg-black/55 px-3 py-1 text-sm font-semibold" aria-live="polite">{photos.length > 1 ? `${index + 1} of ${photos.length}` : ""}</span>
        <div className="flex gap-2">
          <button type="button" className={round} onClick={() => setZoom((z) => (z / STEP <= 1.05 ? 1 : z / STEP))} disabled={zoom <= 1} aria-label="Zoom out"><span className="pi pi-search-minus" aria-hidden /></button>
          <button type="button" className={round} onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z * STEP))} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in"><span className="pi pi-search-plus" aria-hidden /></button>
          <button ref={closeButton} type="button" className={round} onClick={onClose} aria-label="Close the photo"><span className="pi pi-times" aria-hidden /></button>
        </div>
      </div>

      <div
        className={`relative flex flex-1 touch-none items-center justify-center overflow-hidden ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => (zoom > 1 ? reset() : (zoomTo(2.5), setPan({ x: (window.innerWidth / 2 - e.clientX) * 1.5, y: (window.innerHeight / 2 - e.clientY) * 1.5 })))}
        onWheel={(e) => zoomTo(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15))}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- full size, any host, zoomed by transform */}
        <img
          src={photo.src}
          alt={photo.alt ?? ""}
          draggable={false}
          className="max-h-full max-w-full object-contain transition-transform duration-100 ease-out"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        />
      </div>

      {photos.length > 1 && (
        <>
          <button type="button" className={`${round} absolute left-3 top-1/2 -translate-y-1/2`} onClick={() => go(-1)} aria-label="Previous photo"><span className="pi pi-chevron-left" aria-hidden /></button>
          <button type="button" className={`${round} absolute right-3 top-1/2 -translate-y-1/2`} onClick={() => go(1)} aria-label="Next photo"><span className="pi pi-chevron-right" aria-hidden /></button>
        </>
      )}
      {zoom === 1 && <p className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-xs text-white/75">Double-click, pinch or scroll to zoom</p>}
    </dialog>,
    document.body,
  );
}

/**
 * A photo that opens full screen when clicked: wrap any thumbnail with it. Stops the click reaching a row or link
 * under it, so a list row still opens its record from everywhere else.
 */
export function ZoomablePhoto({ photos, start = 0, label, className, children }: { photos: LightboxPhoto[]; start?: number; label: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (photos.length === 0) return <>{children}</>;
  return (
    <>
      <button
        type="button"
        aria-label={label}
        className={`cursor-zoom-in ${className ?? ""}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {children}
      </button>
      {open && <PhotoLightbox photos={photos} start={start} onClose={() => setOpen(false)} />}
    </>
  );
}
