import type { Agent } from '@pixel-office/core';
import { connectAgentHost as connectBrowserHost } from './browser.js';
import { isAgentEvent } from './agentEvents.js';

export type ConnectionState = 'connecting' | 'connected' | 'disconnected';
export interface HostConnection {
  getSnapshot(): ConnectionState;
  subscribe(listener: () => void): () => void;
}

export function connectLocalHost(target: Window, eventsUrl: string, createStream = (url: string) => new EventSource(url)) {
  const url = new URL(eventsUrl, target.location.href);
  if (url.origin !== target.location.origin) throw new Error('수집기 이벤트는 동일 출처 프록시를 통해 연결해야 합니다.');
  const host = connectBrowserHost(target);
  const listeners = new Set<() => void>();
  let state: ConnectionState = 'connecting';
  const setState = (next: ConnectionState) => { state = next; listeners.forEach(listener => listener()); };
  const sourceIds = new Set<string>();
  const stream = createStream(url.href);
  const snapshot = (message: MessageEvent<string>) => {
    let agents: Agent[];
    try {
      const value: unknown = JSON.parse(message.data);
      if (!Array.isArray(value) || !value.every(agent => isAgentEvent({ type: 'agent:upsert', agent }))) return;
      agents = value;
    } catch { return; }
    const next = new Set(agents.map(agent => agent.id));
    for (const id of sourceIds) if (!next.has(id)) host.inbox.accept({ type: 'agent:remove', agentId: id });
    sourceIds.clear();
    for (const agent of agents) {
      sourceIds.add(agent.id);
      host.inbox.accept({ type: 'agent:upsert', agent });
    }
    setState('connected');
  };
  const event = (message: MessageEvent<string>) => {
    try {
      const value: unknown = JSON.parse(message.data);
      if (!isAgentEvent(value)) return;
      if (value.type === 'agent:upsert') sourceIds.add(value.agent.id);
      if (value.type === 'agent:remove') sourceIds.delete(value.agentId);
      host.inbox.accept(value);
    } catch { /* 잘못된 한 메시지가 스트림 구독을 중단하지 않게 합니다. */ }
  };
  const error = () => setState('disconnected');
  stream.addEventListener('snapshot', snapshot as EventListener);
  stream.addEventListener('agent', event as EventListener);
  stream.addEventListener('error', error);
  return {
    inbox: host.inbox,
    connection: { getSnapshot: () => state, subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; } } satisfies HostConnection,
    dispose() {
      stream.removeEventListener('snapshot', snapshot as EventListener);
      stream.removeEventListener('agent', event as EventListener);
      stream.removeEventListener('error', error);
      stream.close();
      listeners.clear();
      host.dispose();
    },
  };
}
