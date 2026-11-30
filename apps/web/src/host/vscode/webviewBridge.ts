import { gameBus } from '@pixel-office/engine/events';
import { AgentEventInbox } from '../agentEvents.js';
import type { VsCodeApi } from './api.js';

export function connectVsCodeHost(target: Window, api: VsCodeApi) {
  const inbox = new AgentEventInbox(event => gameBus.emit('agent:event', event));
  const receive = (event: MessageEvent) => {
    // 확장 메시지는 DOM window source/origin 계약 대신 전용 채널과 payload를 검증합니다.
    if (event.data?.channel === 'pixel-office') inbox.accept(event.data.event);
  };
  target.addEventListener('message', receive);
  const stopReady = gameBus.on('game:ready', () => {
    inbox.markReady();
    api.postMessage({ channel: 'pixel-office', type: 'ready' });
  });
  return {
    inbox,
    dispose() {
      target.removeEventListener('message', receive);
      stopReady();
      inbox.dispose();
    },
  };
}
