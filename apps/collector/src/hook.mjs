import { readFile } from 'node:fs/promises';
import { connectionFile } from './connection.mjs';

// 관찰용 hook의 장애가 Claude 작업을 중단하거나 모델 context를 오염시키지 않도록 stdout을 비웁니다.
try {
  const chunks = []; let bytes = 0;
  for await (const chunk of process.stdin) {
    bytes += chunk.length;
    if (bytes > 4 * 1024 * 1024) throw new Error('hook 입력이 너무 큽니다.');
    chunks.push(chunk);
  }
  const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  const { url, token } = JSON.parse(await readFile(connectionFile(), 'utf8'));
  const endpoint = new URL(url);
  if (endpoint.protocol !== 'http:' || endpoint.hostname !== '127.0.0.1' || endpoint.username || endpoint.password) throw new Error('로컬 수집기 주소가 아닙니다.');
  const response = await fetch(new URL('/hooks/claude-code', endpoint), {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: payload.session_id, hook_event_name: payload.hook_event_name, cwd: payload.cwd }),
    signal: AbortSignal.timeout(1000), redirect: 'error',
  });
  if (!response.ok) throw new Error(`수집기 응답 ${response.status}`);
} catch { process.stderr.write('pixel-office: 상태 전달 실패 (에이전트 작업은 계속됩니다).\n'); }
