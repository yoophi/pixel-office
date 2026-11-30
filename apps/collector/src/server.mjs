import { createServer } from 'node:http';
import { basename } from 'node:path';
import { timingSafeEqual } from 'node:crypto';

const states = { SessionStart: 'idle', UserPromptSubmit: 'thinking', PreToolUse: 'typing', PostToolUse: 'thinking', PostToolUseFailure: 'thinking', PermissionRequest: 'thinking', Stop: 'idle', StopFailure: 'idle' };
export function normalizeHook(value, now = Date.now()) {
  if (!value || typeof value !== 'object' || typeof value.session_id !== 'string' || !/^[\w-]{1,128}$/.test(value.session_id)) return;
  const agentId = `claude:${value.session_id}`;
  if (value.hook_event_name === 'SessionEnd') return { type: 'agent:remove', agentId };
  if (!Object.hasOwn(states, value.hook_event_name)) return;
  const project = typeof value.cwd === 'string' ? basename(value.cwd).slice(0, 80) : '';
  return { type: 'agent:upsert', agent: { id: agentId, name: project ? `Claude · ${project}` : 'Claude Code', status: states[value.hook_event_name], updatedAt: now } };
}

export function createCollector({ token, allowedOrigins = ['http://localhost:5199', 'http://127.0.0.1:5199'], maxAgents = 1000 }) {
  if (typeof token !== 'string' || token.length < 32) throw new Error('수집기 인증 키가 필요합니다.');
  const agents = new Map();
  const clients = new Set();
  const send = (client, type, data) => client.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
  const publish = event => {
    if (event.type === 'agent:remove') agents.delete(event.agentId);
    else agents.set(event.agent.id, event.agent);
    for (const client of clients) if (!send(client, 'agent', event)) client.destroy();
  };
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    const host = req.headers.host ?? '';
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host)) { res.writeHead(403).end(); return; }
    if (req.headers.origin && !allowedOrigins.includes(req.headers.origin)) { res.writeHead(403).end(); return; }
    if (req.method === 'GET' && req.url === '/api/agents') {
      if (clients.size >= 16) { res.writeHead(503).end(); return; }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' });
      send(res, 'snapshot', [...agents.values()]);
      clients.add(res);
      const heartbeat = setInterval(() => res.write(': keepalive\n\n'), 15000);
      res.on('close', () => { clearInterval(heartbeat); clients.delete(res); });
      return;
    }
    if (req.method !== 'POST' || req.url !== '/hooks/claude-code') { res.writeHead(404).end(); return; }
    const expected = Buffer.from(`Bearer ${token}`);
    const actual = Buffer.from(req.headers.authorization ?? '');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) { res.writeHead(401).end(); return; }
    if (!req.headers['content-type']?.startsWith('application/json')) { res.writeHead(415).end(); return; }
    try {
      const chunks = []; let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 64 * 1024) { res.writeHead(413).end(); return; }
        chunks.push(chunk);
      }
      const event = normalizeHook(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      if (!event) { res.writeHead(400).end(); return; }
      if (event.agent && !agents.has(event.agent.id) && agents.size >= maxAgents) { res.writeHead(503).end(); return; }
      publish(event);
      res.writeHead(204).end();
    } catch { if (!res.headersSent) res.writeHead(400).end(); }
  });
  server.requestTimeout = 5000;
  return {
    server,
    async close() {
      for (const client of clients) client.destroy();
      server.closeAllConnections();
      if (server.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    },
  };
}
