import { useEffect, useRef, useState } from 'react';
import * as Phaser from 'phaser';
import { useViewSettingsStore } from '@pixel-office/engine/view-settings';
import { GameCanvasToolbar } from '@pixel-office/engine/react';
import { GeneratedOfficeScene, OFFICE_SCALE_KEY } from './GeneratedOfficeScene.js';
import { loadFurnitureCatalog } from '@pixel-office/engine/pixel-assets';

export function AgentOffice() {
  const host = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const zoom = useViewSettingsStore(state => state.zoom);
  const setZoom = useViewSettingsStore(state => state.setZoom);
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [error, setError] = useState('');
  const scale = zoom === 'fit' ? (viewport.width >= 384 && viewport.height >= 384 ? 2 : 1) : zoom;
  const canvasSize = { width: Math.max(12 * 16 * scale, viewport.width), height: Math.max(12 * 16 * scale, viewport.height) };
  const current = useRef({ ...canvasSize, scale });
  current.current = { ...canvasSize, scale };

  useEffect(() => {
    let disposed = false;
    loadFurnitureCatalog().then(catalog => {
      if (disposed || !host.current) return;
      const initial = current.current;
      gameRef.current = new Phaser.Game({
        type: Phaser.AUTO, parent: host.current, backgroundColor: '#18221f',
        scale: { mode: Phaser.Scale.NONE, width: initial.width, height: initial.height },
        render: { antialias: false, pixelArt: true, roundPixels: true },
        scene: [new GeneratedOfficeScene(catalog)],
        callbacks: { preBoot: game => game.registry.set(OFFICE_SCALE_KEY, initial.scale) },
      });
    }).catch(() => { if (!disposed) setError('오피스 에셋을 불러오지 못했습니다. 새로고침해 다시 시도해주세요.'); });
    const resize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', resize);
    return () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;
    game.registry.set(OFFICE_SCALE_KEY, scale);
    game.scale.resize(canvasSize.width, canvasSize.height);
  }, [canvasSize.width, canvasSize.height, scale]);

  return (
    <div className="app-shell" aria-label="자동 생성 오피스 캔버스">
      <div className="pixel-office-host" ref={host} style={{ ...canvasSize, flexShrink: 0 }} />
      {(viewport.width < 192 || viewport.height < 192) && <p style={{ position: 'absolute', bottom: 140 }}>오피스 표시에는 최소 192 × 192px 공간이 필요합니다.</p>}
      {error && <p role="alert" style={{ position: 'absolute' }}>{error}</p>}
      <GameCanvasToolbar zoom={zoom} canvasSize={canvasSize} setZoom={setZoom} />
    </div>
  );
}
