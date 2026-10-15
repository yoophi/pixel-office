import { connectAgentHost as connectBrowserHost } from './browser.js';
import { getVsCodeApi } from './vscode/api.js';
import { connectVsCodeHost } from './vscode/webviewBridge.js';

export function connectAgentHost(target: Window = window) {
  const api = getVsCodeApi(target);
  return api ? connectVsCodeHost(target, api) : connectBrowserHost(target);
}

export { AgentEventInbox, isAgentEvent } from './agentEvents.js';
