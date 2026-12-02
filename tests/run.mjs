// Browsertests für CueKiste. Aufruf: node tests/run.mjs   (Node ab 22, Google Chrome; Pfad ggf. über CHROME=...)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from './browser.mjs';
import { writeTestFolder } from './testfiles.mjs';

const app = fileURLToPath(new URL('../CueKiste.html', import.meta.url));
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'cuekiste-test-'));
const dir = path.join(scratch, 'Demo-Show');
writeTestFolder(dir);
const c = await launch(pathToFileURL(app).href, path.join(scratch, 'profile'), ['--headless=new', '--window-size=1280,860']);
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(ok ? 'OK  ' : 'FAIL', name, ok ? '' : JSON.stringify(info)); };
const vk = { Space: [32, ' '], Enter: [13, 'Enter'], Escape: [27, 'Escape'], ArrowUp: [38, 'ArrowUp'], ArrowDown: [40, 'ArrowDown'] };
async function key(code, { shift = false, repeat = false } = {}) {
  const [n, k] = vk[code] || [48 + Number(code.slice(-1)), code.slice(-1)];
  const p = { code, key: k, windowsVirtualKeyCode: n, modifiers: shift ? 8 : 0, autoRepeat: repeat };
  await c.send('Input.dispatchKeyEvent', { type: 'keyDown', ...p, text: code === 'Space' ? ' ' : code === 'Enter' ? '\r' : undefined });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', ...p });
  await sleep(120);
}
const state = () => c.ev(`({ sel: selected, ctx: ctx && ctx.state, v: voices.map(v => ({ n: tracks.indexOf(v.track) + 1, s: v.state, p: +position(v).toFixed(2), vol: +v.volume.gain.value.toFixed(2) })) })`);
await sleep(500);
const { root } = await c.send('DOM.getDocument');
const { nodeId } = await c.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#picker' });
await c.send('DOM.setFileInputFiles', { nodeId, files: [dir] });
const t0 = Date.now(); while (!(await c.ev('tracks.length > 0 && tracks.every(t => t.buffer || t.error)'))) await sleep(100); console.log('Ladezeit ms', Date.now() - t0);
const names = await c.ev(`tracks.map(t => t.name + (t.error ? ' [defekt]' : ''))`);
console.log(names.join('\n'));
check('Sortierung/Filter', names.length === 8 && names[3].startsWith('04_3-Uhr') && names[4].startsWith('04_Regen') && names[7].includes('defekt'), names);
await key('Space'); let s = await state();
check('Leertaste startet markierte, Markierung springt', s.v.length === 1 && s.v[0].n === 1 && s.sel === 1 && s.ctx === 'running', s);
await key('Digit5'); s = await state();
check('Taste 5 läuft gleichzeitig, Markierung auf 6', s.v.length === 2 && s.sel === 5, s);
await sleep(500); await key('Space'); const a = await state(); await sleep(600); const b = await state();
check('Pause hält alle an', a.v.every(v => v.s === 'paused') && JSON.stringify(a.v) === JSON.stringify(b.v), [a, b]);
await key('Space'); await sleep(500); s = await state();
check('Play setzt an gleicher Stelle fort', s.v.length === 2 && s.v.every((v, i) => v.s === 'playing' && v.p > b.v[i].p && v.p < b.v[i].p + 1), [b, s]);
await key('Digit1'); s = await state();
check('Erneut 1: Neustart statt Doppelung', s.v.filter(v => v.n === 1).length === 1 && s.v.find(v => v.n === 1).p < 0.4, s);
await key('Digit1', { shift: true }); s = await state();
check('Shift+1 blendet nur Zeile 1 aus', s.v.find(v => v.n === 1)?.s === 'stopping' && s.v.find(v => v.n === 5).s === 'playing', s);
await sleep(1000); s = await state();
check('Ausgeblendete ist weg', !s.v.some(v => v.n === 1), s);
await key('Escape'); s = await state(); check('Esc blendet aus', s.v.length && s.v.every(v => v.s === 'stopping'), s);
await key('Escape'); s = await state(); check('2x Esc sofort aus', s.v.length === 0, s);
await key('ArrowUp'); await key('ArrowUp'); s = await state(); const sel = s.sel;
await key('Enter'); s = await state(); check('Pfeile + Enter', s.v.length === 1 && s.v[0].n === sel + 1, s);
await key('Digit3', { repeat: true }); s = await state(); check('Tastenwiederholung ignoriert', s.v.length === 1, s);
await key('Escape'); await key('Escape');
await key('Digit2'); await sleep(2300); s = await state(); check('Ende: Titel weg, nächste nur markiert', s.v.length === 0 && s.sel === 2, s);
await key('Digit8'); s = await state(); check('Defekte Datei startet nicht', s.v.length === 0, s);
// Fades und Lautstärke
await c.ev(`(() => { const set = (i, sel, val) => { const el = tracks[i].row.querySelector(sel); el.value = val; el.dispatchEvent(new Event('input')); };
  set(5, '[data-key=fadeIn]', 2); set(5, '[data-key=fadeOut]', 1); set(5, 'input[type=range]', 50); })()`);
await key('Digit6'); await sleep(200); s = await state(); check('Lautstärke pro Datei', s.v[0].vol === 0.5, s);
await c.ev(`(() => { const el = tracks[5].row.querySelector('input[type=range]'); el.value = 20; el.dispatchEvent(new Event('input')); })()`);
await sleep(300); s = await state(); check('Lautstärke live änderbar', Math.abs(s.v[0].vol - 0.2) < 0.02, s);
await key('Escape'); await sleep(500); s = await state(); check('Eigene Ausblendzeit (1 s) läuft', s.v.length === 1, s);
await sleep(800); s = await state(); check('... und endet', s.v.length === 0, s);
await c.ev(`tracks[0].row.querySelector('[data-key=fadeIn]').focus()`);
await key('Digit2'); s = await state(); check('Im Eingabefeld keine Auslösung', s.v.length === 0, s);
await key('Escape'); check('Esc verlässt Feld', await c.ev(`document.activeElement === document.body`));
// Hüllkurven offline prüfen: Pause innerhalb Ein- und Ausblendung
await key('Digit6'); await sleep(300); await key('Space'); await key('Space'); await sleep(200); s = await state(); check('Pause im Einblenden', s.v[0]?.s === 'playing', s);
await key('Escape'); await key('Escape');
// Klick-Bedienung
const click = async expr => { const r = await c.ev(`(() => { const r = ${expr}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', clickCount: 1 }); await sleep(150); };
await click(`tracks[4].row.querySelector('[data-act=play]')`); await key('Space'); s = await state(); check('Nach Klick pausiert Leertaste (kein Neustart)', s.v.length === 1 && s.v[0].s === 'paused', s);
await click(`tracks[4].row.querySelector('[data-act=stop]')`); s = await state(); check('Stop-Knopf', s.v.length === 0, s);
// Einstellungen überleben Neuladen
await c.send('Page.reload'); await sleep(800);
const d2 = await c.send('DOM.getDocument'); const q = await c.send('DOM.querySelector', { nodeId: d2.root.nodeId, selector: '#picker' });
await c.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [dir] }); await sleep(1500);
const st = await c.ev(`tracks[5].settings`); check('Einstellungen gespeichert', st.vol === 20 && st.fadeIn === 2 && st.fadeOut === 1, st);
console.log('Wach:', await c.ev(`$('wake').textContent`), '| secure:', await c.ev('isSecureContext'), '| picker:', await c.ev('typeof showDirectoryPicker'));
// Merken des Ordners (IndexedDB) und Laden über Handle
const h = await c.ev(`(async () => { await loadFromHandle({ name: 'Fake', values: async function* () { yield { kind: 'file', getFile: async () => tracks[0].file }; } }); return [folderName, tracks.length]; })()`);
check('Laden über Ordner-Handle', h[0] === 'Fake' && h[1] === 1, h);
await c.send('Page.reload'); await sleep(800);
const d3 = await c.send('DOM.getDocument'); const q3 = await c.send('DOM.querySelector', { nodeId: d3.root.nodeId, selector: '#picker' });
await c.send('DOM.setFileInputFiles', { nodeId: q3.nodeId, files: [dir] }); await sleep(1500);
await key('Digit1'); await key('Digit5');
const shot = await c.send('Page.captureScreenshot'); if (process.env.SCREENSHOT) fs.writeFileSync(process.env.SCREENSHOT, Buffer.from(shot.data, 'base64'));
console.log('Fehler im Browser:', c.errors, '\nfehlgeschlagen:', failed);
c.close(); process.exit(failed || c.errors.length ? 1 : 0);
