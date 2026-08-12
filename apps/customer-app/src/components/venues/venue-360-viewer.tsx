import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  Maximize2,
  Minimize2,
  Move3D,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { cn } from '@venue-manager/ui';
import { getVenuePanoramaScenes, type PanoramaScene } from '@/lib/panorama-scenes';

interface Venue360ViewerProps {
  venueName: string;
  className?: string;
  scenes?: PanoramaScene[];
}

const BASE_H_FOV = 72;
const MIN_ZOOM = 1;
const MAX_ZOOM = 2.75;
const FRICTION = 0.92;
const AUTO_ROTATE_SPEED = 0.04;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function yawToHeading(yaw: number): string {
  const deg = ((yaw % 360) + 360) % 360;
  if (deg < 22.5 || deg >= 337.5) return 'N';
  if (deg < 67.5) return 'NE';
  if (deg < 112.5) return 'E';
  if (deg < 157.5) return 'SE';
  if (deg < 202.5) return 'S';
  if (deg < 247.5) return 'SW';
  if (deg < 292.5) return 'W';
  return 'NW';
}

export function Venue360Viewer({ venueName, className, scenes }: Venue360ViewerProps) {
  const panoramaScenes = scenes?.length ? scenes : getVenuePanoramaScenes(venueName);
  const [activeSceneId, setActiveSceneId] = useState(panoramaScenes[0]!.id);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [loadedScenes, setLoadedScenes] = useState<Set<string>>(new Set());
  const [heading, setHeading] = useState('N');
  const [dragging, setDragging] = useState(false);
  const [zoomDisplay, setZoomDisplay] = useState(100);

  const viewportRef = useRef<HTMLDivElement>(null);
  const panoramaRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null);
  const stateRef = useRef({
    yaw: 20,
    pitch: 0,
    zoom: 1,
    velocity: 0,
    dragging: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
  });

  const scene = panoramaScenes.find((s) => s.id === activeSceneId) ?? panoramaScenes[0]!;
  const sceneReady = loadedScenes.has(scene.id);

  const applyTransform = useCallback(() => {
    const el = panoramaRef.current;
    const container = viewportRef.current;
    if (!el || !container) return;

    const { yaw, pitch, zoom } = stateRef.current;
    const w = container.offsetWidth;
    const h = container.offsetHeight;

    const effectiveFov = BASE_H_FOV / zoom;
    const panoramaWidth = w * (360 / effectiveFov);
    const panoramaHeight = h * 1.2 * zoom;

    const maxShiftX = Math.max(0, panoramaWidth - w);
    const maxShiftY = Math.max(0, panoramaHeight - h);

    const x = -(yaw / 360) * maxShiftX;
    const pitchNorm = clamp(pitch, -18, 18);
    const y = -(pitchNorm / 18) * maxShiftY * 0.5 - h * 0.1 * (zoom - 1);

    el.style.width = `${(360 / effectiveFov) * 100}%`;
    el.style.height = `${120 * zoom}%`;
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    setHeading(yawToHeading(yaw));
    setZoomDisplay(Math.round(zoom * 100));
  }, []);

  const setZoom = useCallback(
    (next: number) => {
      stateRef.current.zoom = clamp(next, MIN_ZOOM, MAX_ZOOM);
      applyTransform();
    },
    [applyTransform],
  );

  const resetViewState = useCallback(() => {
    stateRef.current.yaw = 20;
    stateRef.current.pitch = 0;
    stateRef.current.zoom = 1;
    stateRef.current.velocity = 0;
    setZoomDisplay(100);
    applyTransform();
  }, [applyTransform]);

  const selectScene = useCallback(
    (id: string) => {
      if (id === activeSceneId) return;
      setActiveSceneId(id);
      resetViewState();
      setAutoRotate(false);
    },
    [activeSceneId, resetViewState],
  );

  const markSceneLoaded = useCallback((id: string) => {
    setLoadedScenes((prev) => new Set(prev).add(id));
  }, []);

  // Preload all panorama images
  useEffect(() => {
    panoramaScenes.forEach((s) => {
      const img = new Image();
      img.onload = () => markSceneLoaded(s.id);
      img.onerror = () => markSceneLoaded(s.id);
      img.src = s.url;
    });
  }, [panoramaScenes, markSceneLoaded]);

  const tick = useCallback(() => {
    const s = stateRef.current;
    if (!s.dragging && pointersRef.current.size < 2) {
      if (Math.abs(s.velocity) > 0.002) {
        s.yaw += s.velocity;
        s.velocity *= FRICTION;
      } else if (autoRotate && s.zoom <= 1.05) {
        s.yaw += AUTO_ROTATE_SPEED;
      }
    }
    s.yaw = ((s.yaw % 360) + 360) % 360;
    applyTransform();
    rafRef.current = requestAnimationFrame(tick);
  }, [applyTransform, autoRotate]);

  useEffect(() => {
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [tick]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom(stateRef.current.zoom + (e.deltaY > 0 ? -0.12 : 0.12));
      setAutoRotate(false);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setZoom]);

  const getPinchDistance = () => {
    const pts = [...pointersRef.current.values()];
    if (pts.length < 2) return 0;
    const [a, b] = pts;
    return Math.hypot(a!.x - b!.x, a!.y - b!.y);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-360-control]')) return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    viewportRef.current?.setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 2) {
      stateRef.current.dragging = false;
      setDragging(false);
      pinchRef.current = { distance: getPinchDistance(), zoom: stateRef.current.zoom };
      setAutoRotate(false);
      return;
    }

    const s = stateRef.current;
    s.dragging = true;
    setDragging(true);
    s.pointerId = e.pointerId;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.lastTime = performance.now();
    s.velocity = 0;
    setAutoRotate(false);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const dist = getPinchDistance();
      if (dist > 0 && pinchRef.current.distance > 0) {
        setZoom(pinchRef.current.zoom * (dist / pinchRef.current.distance));
      }
      return;
    }

    const s = stateRef.current;
    if (!s.dragging || s.pointerId !== e.pointerId || !viewportRef.current) return;

    const now = performance.now();
    const dt = Math.max(now - s.lastTime, 1);
    const dx = e.clientX - s.lastX;
    const dy = e.clientY - s.lastY;

    const yawDelta = -(dx / viewportRef.current.offsetWidth) * (BASE_H_FOV / s.zoom);
    const pitchDelta = -(dy / viewportRef.current.offsetHeight) * (24 / s.zoom);

    s.yaw += yawDelta;
    s.pitch += pitchDelta;
    s.velocity = (yawDelta / dt) * 16;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.lastTime = now;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    viewportRef.current?.releasePointerCapture(e.pointerId);

    if (pointersRef.current.size < 2) pinchRef.current = null;

    const s = stateRef.current;
    if (s.pointerId !== e.pointerId) return;
    s.dragging = false;
    setDragging(false);
    s.pointerId = -1;
  };

  return (
    <div className={cn('relative', className)}>
      {/* Viewport — drag/zoom only here */}
      <div
        ref={viewportRef}
        className={cn(
          'relative aspect-[2/1] overflow-hidden border border-border bg-[#1a1814] select-none md:aspect-[21/9]',
          isFullscreen && 'fixed inset-0 z-50 aspect-auto h-screen w-screen border-0',
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' }}
      >
        <div
          ref={panoramaRef}
          key={scene.id}
          className={cn(
            'absolute left-0 top-0 will-change-transform transition-opacity duration-500',
            sceneReady ? 'opacity-100' : 'opacity-0',
          )}
          style={{
            backgroundImage: sceneReady ? `url(${scene.url})` : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center center',
            backgroundRepeat: 'no-repeat',
          }}
        />

        {!sceneReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1a1814]">
            <div className="h-8 w-8 animate-spin border-2 border-primary border-t-transparent" />
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(10,9,8,0.55)_100%)]" />

        {/* HUD controls — inside viewport but marked as controls */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 border border-border/40 bg-background/90 px-3 py-1.5 backdrop-blur-sm">
              <Move3D className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              <span className="text-[10px] font-medium uppercase tracking-wider text-foreground">360° walkthrough</span>
            </div>
            <span className="w-fit border border-border/30 bg-background/80 px-2 py-0.5 text-[9px] uppercase tracking-wider text-subtle backdrop-blur-sm">
              Demo · {scene.label}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2" data-360-control>
            <div className="flex items-center gap-1.5 border border-border/40 bg-background/90 px-2.5 py-1.5 backdrop-blur-sm">
              <Compass className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              <span className="font-body text-[11px] font-medium tabular-nums">{heading}</span>
            </div>
            <div className="hidden items-center gap-0.5 border border-border/40 bg-background/90 backdrop-blur-sm sm:flex">
              <button
                type="button"
                onClick={() => setZoom(stateRef.current.zoom - 0.2)}
                disabled={zoomDisplay <= 100}
                className="flex h-8 w-8 items-center justify-center disabled:opacity-40"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[2.5rem] text-center text-[10px] tabular-nums text-muted-foreground">{zoomDisplay}%</span>
              <button
                type="button"
                onClick={() => setZoom(stateRef.current.zoom + 0.2)}
                disabled={zoomDisplay >= Math.round(MAX_ZOOM * 100)}
                className="flex h-8 w-8 items-center justify-center disabled:opacity-40"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className="flex h-8 w-8 items-center justify-center border border-border/40 bg-background/90 backdrop-blur-sm"
              aria-label={autoRotate ? 'Pause auto-rotate' : 'Resume auto-rotate'}
            >
              {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={resetViewState}
              className="flex h-8 w-8 items-center justify-center border border-border/40 bg-background/90 backdrop-blur-sm"
              aria-label="Reset view"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              className="flex h-8 w-8 items-center justify-center border border-border/40 bg-background/90 backdrop-blur-sm"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground/50 to-transparent px-4 pb-4 pt-10">
          <p className="text-center text-[11px] text-background/90">
            Drag to look around · Scroll or pinch to zoom
          </p>
        </div>
      </div>

      {/* Scene picker — outside viewport so clicks always work */}
      <div className="mt-3 flex flex-wrap gap-2" data-360-control>
        {panoramaScenes.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => selectScene(s.id)}
            className={cn(
              'border px-3 py-2 text-[10px] font-medium uppercase tracking-wider transition-colors',
              s.id === activeSceneId
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground',
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
