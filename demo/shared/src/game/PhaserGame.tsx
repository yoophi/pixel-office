import { GameCanvasToolbar } from '@pixel-office/engine/react';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import * as Phaser from 'phaser';

import { gameBus } from '@pixel-office/engine/events';
import {
  resolvePixelScale,
  VIEW_ZOOM_REGISTRY_KEY,
  type PixelSize,
  type ViewZoom,
} from '@pixel-office/core';
import { useViewSettingsStore } from '@pixel-office/engine/view-settings';
import { BootScene, SAMPLE_MAP_HEIGHT_PX, SAMPLE_MAP_WIDTH_PX } from './scenes/BootScene.js';
import { OfficeScene } from './scenes/OfficeScene.js';

const WORLD_SIZE: PixelSize = { width: SAMPLE_MAP_WIDTH_PX, height: SAMPLE_MAP_HEIGHT_PX };

export function PhaserGame({ debug = false, autoAssignSeats = true }: { debug?: boolean; autoAssignSeats?: boolean } = {}) {
  const parentRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const zoom = useViewSettingsStore((state) => state.zoom);
  const setZoom = useViewSettingsStore((state) => state.setZoom);
  const [viewportSize, setViewportSize] = useState(() => getInitialViewportSize());
  const canvasSize = useMemo(() => resolveCanvasSize(zoom, viewportSize), [zoom, viewportSize]);
  const initialCanvasSizeRef = useRef<PixelSize>(canvasSize);

  useEffect(() => {
    if (!parentRef.current || gameRef.current) return;
    const initialCanvasSize = initialCanvasSizeRef.current;

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: parentRef.current,
      backgroundColor: '#000000',
      scale: {
        mode: Phaser.Scale.NONE,
        width: initialCanvasSize.width,
        height: initialCanvasSize.height,
      },
      render: {
        antialias: false,
        pixelArt: true,
        roundPixels: true,
      },
      scene: [BootScene, OfficeScene],
      callbacks: { preBoot: (instance) => {
        instance.registry.set('office:debug', debug);
        instance.registry.set('office:autoAssignSeats', autoAssignSeats);
      } },
    });
    gameRef.current = game;

    const handleWindowResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      setViewportSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      window.removeEventListener('resize', handleWindowResize);
      game.destroy(true);
      gameRef.current = null;
    };
  }, [debug, autoAssignSeats]);

  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;
    if (game.scale.width === canvasSize.width && game.scale.height === canvasSize.height) return;
    game.scale.resize(canvasSize.width, canvasSize.height);
  }, [canvasSize.width, canvasSize.height]);

  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;
    game.registry.set(VIEW_ZOOM_REGISTRY_KEY, zoom);
    gameBus.emit('ui:zoom-changed', { scale: zoom });
  }, [zoom]);

  return (
    <>
      <div
        className="phaser-host"
        ref={parentRef}
        style={{
          '--canvas-height': `${canvasSize.height}px`,
          '--canvas-width': `${canvasSize.width}px`,
        } as CSSProperties}
      />
      <GameCanvasToolbar zoom={zoom} canvasSize={canvasSize} setZoom={setZoom} />
    </>
  );
}

function getInitialViewportSize(): PixelSize {
  if (typeof window === 'undefined') return WORLD_SIZE;
  return { width: window.innerWidth, height: window.innerHeight };
}

function resolveCanvasSize(zoom: ViewZoom, viewport: PixelSize): PixelSize {
  const scale = resolvePixelScale(zoom, viewport, WORLD_SIZE);
  return { width: WORLD_SIZE.width * scale, height: WORLD_SIZE.height * scale };
}
