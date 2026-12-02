import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = process.env.CHROME || {
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  win32: path.join(process.env.PROGRAMFILES || '', 'Google/Chrome/Application/chrome.exe'),
}[process.platform] || 'google-chrome';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function launch(url, profile, extra = []) {
  if (process.env.BROWSER === 'webkit') return (await import('./webkit.mjs')).launchWebkit(url);
  fs.rmSync(profile, { recursive: true, force: true });
  const proc = spawn(CHROME,
    ['--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', ...extra, url], { stdio: 'ignore' });
  let port;
  for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = fs.readFileSync(`${profile}/DevToolsActivePort`, 'utf8').split('\n')[0]; } catch {} }
  let page;
  for (let i = 0; i < 50 && !page; i++) { await sleep(100); page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page' && t.url.startsWith('file:')); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = new Map(), errors = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { pending.get(d.id)(d); pending.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((ok, fail) => { const i = ++id; pending.set(i, d => d.error ? fail(new Error(d.error.message)) : ok(d.result)); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable');
  const ev = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
  return { send, ev, errors, close: () => { ws.close(); proc.kill(); } };
}
