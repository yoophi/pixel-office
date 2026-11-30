export interface VsCodeApi {
  postMessage(message: unknown): void;
}

declare global {
  interface Window {
    acquireVsCodeApi?: () => VsCodeApi;
  }
}

const apis: WeakMap<Window, VsCodeApi> = import.meta.hot?.data.apis ?? new WeakMap();
if (import.meta.hot) import.meta.hot.dispose(data => { data.apis = apis; });

export function getVsCodeApi(target: Window): VsCodeApi | undefined {
  if (!target.acquireVsCodeApi) return;
  let api = apis.get(target);
  if (!api) {
    api = target.acquireVsCodeApi();
    apis.set(target, api);
  }
  return api;
}
