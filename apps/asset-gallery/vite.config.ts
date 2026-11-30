import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { officeViteConfig } from '@pixel-office/assets/vite';
import type { Plugin } from 'vite';

const root = fileURLToPath(new URL('./public', import.meta.resolve('@pixel-office/assets/vite')));
const moduleId = 'virtual:asset-gallery';

function category(file: string) {
  if (/\.(md|txt)$/.test(file)) return '문서·라이선스';
  if (/\/fonts\//.test(file)) return '폰트';
  if (/\.(json|tmj)$/.test(file)) return '맵·메타데이터';
  if (file.includes('/interior/')) return file.includes('/Demo/') ? '참고 장면' : 'Interior 시트';
  if (/\/furniture\//.test(file)) return '가구';
  if (/\/walls[/.]/.test(file)) return '벽';
  if (/\/floors\//.test(file)) return '바닥';
  if (/\/characters\//.test(file)) return '캐릭터';
  if (/\/pets\//.test(file)) return '반려동물';
  if (/\/carpets\//.test(file)) return '카펫';
  if (/^tilesets\//.test(file)) return '타일셋';
  return '기타 이미지';
}

function inventory(dir = root): object[] {
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((entry) => {
    if (entry.name.startsWith('.')) return [];
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) return inventory(absolute);
    if (!entry.isFile()) return [];
    const file = path.relative(root, absolute).split(path.sep).join('/');
    const data = fs.readFileSync(absolute);
    const png = data.length >= 24 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    return [{ id: file, name: entry.name, category: category(file), source: file.includes('/pixel-agents/') ? 'Pixel Agents 원본' : file.includes('/interior/') ? 'Interior' : '공용 에셋',
      image: /\.(png|jpg|jpeg|svg|gif|webp)$/i.test(file), bytes: data.length,
      width: png ? data.readUInt32BE(16) : null, height: png ? data.readUInt32BE(20) : null }];
  });
}

const gallery: Plugin = {
  name: 'asset-gallery-inventory',
  resolveId: (id) => id === moduleId ? `\0${moduleId}` : undefined,
  load: (id) => id === `\0${moduleId}` ? `export default ${JSON.stringify(inventory())}` : undefined,
  configureServer(server) {
    server.watcher.add(root);
    const refresh = (file: string) => {
      if (!file.startsWith(root + path.sep)) return;
      const module = server.moduleGraph.getModuleById(`\0${moduleId}`);
      if (module) server.moduleGraph.invalidateModule(module);
      server.ws.send({ type: 'full-reload' });
    };
    server.watcher.on('add', refresh).on('unlink', refresh).on('change', refresh);
  },
};
const config = officeViteConfig({ port: 5210 });
export default { ...config, plugins: [...(config.plugins ?? []), gallery] };
