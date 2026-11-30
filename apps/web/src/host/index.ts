import { connectAgentHost as connectBrowserHost } from './browser.js';
import { getVsCodeApi } from './vscode/api.js';
import { connectLocalHost, type HostConnection } from './local.js';
import type { AgentEventInbox } from './agentEvents.js';
import { connectVsCodeHost } from './vscode/webviewBridge.js';

export function connectAgentHost(target: Window = window, options: { eventsUrl?: string } = {}): { inbox: AgentEventInbox; dispose(): void; connection?: HostConnection } {
  const api = getVsCodeApi(target);
  if (api) return connectVsCodeHost(target, api);
  return options.eventsUrl ? connectLocalHost(target, options.eventsUrl) : connectBrowserHost(target);
}

export { AgentEventInbox, isAgentEvent } from './agentEvents.js';
