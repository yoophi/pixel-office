import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import type { AgentEventInbox } from '../host/agentEvents.js';
import type { HostConnection } from '../host/local.js';
import './app.css';

const AgentOffice = lazy(() => import('../office/AgentOffice.js').then(module => ({ default: module.AgentOffice })));

const statusLabels = { idle: '대기', walking: '이동', typing: '작업 중', sitting: '착석', thinking: '생각 중', offline: '오프라인' };

function ConnectionStatus({ connection }: { connection: HostConnection }) {
  const state = useSyncExternalStore(connection.subscribe, connection.getSnapshot);
  return <p role="status">{{ connecting: '로컬 수집기에 연결 중입니다.', connected: '로컬 수집기 연결됨', disconnected: '수집기 연결 끊김 · 재연결 중 (마지막 수신 상태)' }[state]}</p>;
}

export function App({ inbox, connection }: { inbox: AgentEventInbox; connection?: HostConnection }) {
  const agents = useSyncExternalStore(inbox.subscribe, inbox.getSnapshot);
  const [hasConnected, setHasConnected] = useState(false);
  useEffect(() => { if (agents.length && !hasConnected) setHasConnected(true); }, [agents.length, hasConnected]);
  return (
    <main className="app-shell" aria-label="에이전트 오피스">
      <Suspense fallback={<p role="status">오피스를 불러오는 중입니다.</p>}><AgentOffice /></Suspense>
      <aside className="agent-status-panel" aria-label="에이전트 상태">
        <h1>에이전트 오피스</h1>
        {connection && <ConnectionStatus connection={connection} />}
        <p aria-live="polite">{agents.length ? `연결된 에이전트 ${agents.length}명` : hasConnected ? '연결된 에이전트가 없습니다.' : '실제 에이전트 연결 대기 · 샘플 캐릭터 미리보기'}</p>
        <ul>{agents.map((agent) => <li key={agent.id}><strong>{agent.name || agent.id}</strong><span>{statusLabels[agent.status]}</span>{agent.message && <small>{agent.message}</small>}</li>)}</ul>
      </aside>
    </main>
  );
}
