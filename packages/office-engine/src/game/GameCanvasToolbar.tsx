import { VIEW_ZOOM_OPTIONS, type ViewZoom } from '@pixel-office/core';

interface GameCanvasToolbarProps {
  zoom: ViewZoom;
  canvasSize: { width: number; height: number };
  setZoom(zoom: ViewZoom): void;
}

export function GameCanvasToolbar({ zoom, canvasSize, setZoom }: GameCanvasToolbarProps) {
  return (
    <div className="game-canvas-toolbar" aria-label="게임 캔버스 줌">
      <p>Pixel Zoom</p>
      <div className="game-canvas-toolbar__group" aria-label="줌 배율">
        {VIEW_ZOOM_OPTIONS.map((option) => (
          <button
            aria-pressed={zoom === option}
            key={String(option)}
            onClick={() => setZoom(option)}
            type="button"
          >
            {formatZoomLabel(option)}
          </button>
        ))}
      </div>
      <p className="game-canvas-toolbar__readout">
        {canvasSize.width} × {canvasSize.height} px
      </p>
    </div>
  );
}

function formatZoomLabel(zoom: ViewZoom) {
  return zoom === 'fit' ? 'Fit' : `1:${zoom}`;
}

