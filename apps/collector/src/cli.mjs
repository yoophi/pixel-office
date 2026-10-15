import { mkdir, open, unlink, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createCollector } from './server.mjs';
import { connectionFile } from './connection.mjs';

const port = Number(process.env.PIXEL_OFFICE_PORT || 5198);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('유효한 수집기 포트가 필요합니다.');
const token = randomBytes(32).toString('hex');
const collector = createCollector({ token, ...(process.env.PIXEL_OFFICE_WEB_ORIGIN ? { allowedOrigins: [process.env.PIXEL_OFFICE_WEB_ORIGIN] } : {}) });
await new Promise((resolve, reject) => { collector.server.once('error', reject); collector.server.listen(port, '127.0.0.1', resolve); });
const file = connectionFile();
await mkdir(dirname(file), { recursive: true, mode: 0o700 });
const connection = await open(file, 'w', 0o600);
try {
  await connection.chmod(0o600);
  await connection.writeFile(JSON.stringify({ url: `http://127.0.0.1:${port}`, token }));
} finally { await connection.close(); }
console.log(`Pixel Office 수집기: http://127.0.0.1:${port}`);
let closing = false;
async function close() {
  if (closing) return; closing = true;
  await collector.close();
  try { if (JSON.parse(await readFile(file, 'utf8')).token === token) await unlink(file); } catch { /* 이미 정리된 연결 파일은 무시합니다. */ }
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
