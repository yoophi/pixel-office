/// <reference types="vite/client" />
declare module 'virtual:asset-gallery' {
  export interface Asset {
    id: string; name: string; category: string; source: string;
    image: boolean; bytes: number; width: number | null; height: number | null;
  }
  const assets: Asset[];
  export default assets;
}
