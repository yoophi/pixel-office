import type { TilesetVariant } from '@pixel-office/core';
import { TILESET_VARIANT_PRESETS } from '@pixel-office/core/office';

export const DEFAULT_TILESET_VARIANTS: readonly TilesetVariant[] = TILESET_VARIANT_PRESETS.map(
  ({ id, name, imagePath }) => ({ id, name, imageUrl: `${import.meta.env.BASE_URL}${imagePath}` }),
);

export function getTilesetImageKey(variantId: string) {
  return `tileset:${variantId}`;
}

export function findTilesetVariant(
  variants: readonly TilesetVariant[],
  variantId: string,
): TilesetVariant | undefined {
  return variants.find((variant) => variant.id === variantId);
}
