import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { get } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createCollector, normalizeHook } from '../src/server.mjs';
const token = 'a'.repeat(64);
const hook = (hook_event_name, session_id = 'session-1') => ({ session_id, hook_event_name, cwd: '/workspace/project', prompt: 'private prompt', tool_input: { command: 'private command' } });

test('Claude lifecycle maps to visual state without transcript or tool payloads', () => {
  for (const [event, state] of Object.entries({ SessionStart:'idle', UserPromptSubmit:'thinking', PreToolUse:'typing', PermissionRequest:'thinking', PostToolUse:'thinking', Stop:'idle' })) {
    const mapped = normalizeHook(hook(event), 123);
    assert.equal(mapped.agent.status, state);
    assert.equal(mapped.agent.id, 'claude:session-1');
    assert.equal(mapped.agent.name, 'Claude · project');
    assert.equal(mapped.agent.updatedAt, 123);
    assert.ok(!JSON.stringify(mapped).includes('private'));
  }
  assert.deepEqual(normalizeHook(hook('SessionEnd')), { type:'agent:remove', agentId:'claude:session-1' });
  for (const value of [null, {}, hook('unknown'), hook('Stop','../bad')]) assert.equal(normalizeHook(value), undefined);
});

async function setup(t) {
  const collector = createCollector({ token });
  await new Promise(resolve => collector.server.listen(0, '127.0.0.1', resolve));
  t.after(() => collector.close());
  const url = `http://127.0.0.1:${collector.server.address().port}`;
  const post = (payload, headers = {}) => fetch(`${url}/hooks/claude-code`, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${token}`, ...headers }, body:JSON.stringify(payload) });
  return { url, post };
}

async function stream(t, url) {
  const abort = new AbortController();t.after(()=>abort.abort());
  const response = await fetch(`${url}/api/agents`, { signal:abort.signal });
  assert.equal(response.status,200);
  const reader = response.body.getReader();let buffer='';
  return async () => {
    while(!buffer.includes('\n\n')) {const {value,done}=await reader.read();assert.equal(done,false);buffer+=new TextDecoder().decode(value);}
    const end=buffer.indexOf('\n\n');const message=buffer.slice(0,end);buffer=buffer.slice(end+2);
    return JSON.parse(message.split('\ndata: ')[1]);
  };
}

test('authenticated hook events reach SSE clients and reconnect snapshots', { timeout:5000 }, async t => {
  const {url,post}=await setup(t);
  assert.equal((await post(hook('SessionStart'),{Authorization:'bad'})).status,401);
  assert.equal((await post(hook('SessionStart'),{Origin:'https://foreign.example'})).status,403);
  assert.equal(await new Promise((resolve,reject)=>get(`${url}/api/agents`,{headers:{Host:'foreign.example:5198'}},res=>{res.resume();resolve(res.statusCode)}).on('error',reject)),403);
  assert.equal((await post({})).status,400);
  const next=await stream(t,url);assert.deepEqual(await next(),[]);
  assert.equal((await post(hook('SessionStart'))).status,204);
  assert.equal((await next()).agent.status,'idle');
  await post(hook('PreToolUse'));
  assert.equal((await next()).agent.status,'typing');
  const reconnected=await stream(t,url);
  assert.equal((await reconnected())[0].status,'typing');
  await post(hook('SessionEnd'));
  assert.equal((await next()).type,'agent:remove');
  const empty=await stream(t,url);assert.deepEqual(await empty(),[]);
});

test('actual command hook sends stdin metadata and does not write model context', { timeout:5000 }, async t => {
  const {url}=await setup(t);const next=await stream(t,url);await next();
  const dir=await mkdtemp(join(tmpdir(),'pixel-office-hook-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'connection.json');await writeFile(file,JSON.stringify({url,token}),{mode:0o600});
  const child=spawn(process.execPath,[fileURLToPath(new URL('../src/hook.mjs',import.meta.url))],{env:{...process.env,PIXEL_OFFICE_CONNECTION_FILE:file}});
  let stdout='',stderr='';child.stdout.on('data',s=>stdout+=s);child.stderr.on('data',s=>stderr+=s);
  child.stdin.end(JSON.stringify(hook('UserPromptSubmit')));
  const code=await new Promise(resolve=>child.on('close',resolve));
  assert.equal(code,0);assert.equal(stdout,'');assert.equal(stderr,'');
  const event=await next();assert.equal(event.agent.status,'thinking');assert.ok(!JSON.stringify(event).includes('private'));
});
