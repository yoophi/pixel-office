import { useState } from 'react';

import { gameBus } from '@pixel-office/engine/events';
import { TILESET_VARIANT_PRESETS } from '@pixel-office/core/office';

export function TilesetSwitcher() {
  const [activeVariantId, setActiveVariantId] = useState<string>(TILESET_VARIANT_PRESETS[0].id);

  return (
    <div className="tileset-switcher" aria-label="Tileset variant">
      {TILESET_VARIANT_PRESETS.map((variant) => (
        <button
          key={variant.id}
          type="button"
          aria-pressed={variant.id === activeVariantId}
          onClick={() => {
            setActiveVariantId(variant.id);
            gameBus.emit('ui:tileset-selected', { variantId: variant.id });
          }}
        >
          {variant.name}
        </button>
      ))}
    </div>
  );
}
