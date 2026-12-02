// Browsertests für CueKiste. Aufruf: node tests/run.mjs   (Node ab 22, Google Chrome; Pfad ggf. über CHROME=...)
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from './browser.mjs';
import { writeLongFolder, writeTestFolder } from './testfiles.mjs';

const app = fileURLToPath(new URL('../CueKiste.html', import.meta.url));
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'cuekiste-test-'));
const dir = path.join(scratch, 'Demo-Show');
writeTestFolder(dir);
const longDir = path.join(scratch, 'Lange-Show');
writeLongFolder(longDir, 20);
const c = await launch(pathToFileURL(app).href, path.join(scratch, 'profile'), ['--headless=new', '--window-size=1280,860', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']);
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(ok ? 'OK  ' : 'FAIL', name, ok ? '' : JSON.stringify(info)); };
const vk = { Space: [32, ' '], Enter: [13, 'Enter'], Escape: [27, 'Escape'], ArrowUp: [38, 'ArrowUp'], ArrowDown: [40, 'ArrowDown'], ArrowLeft: [37, 'ArrowLeft'], ArrowRight: [39, 'ArrowRight'] };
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
console.log('Wach:', await c.ev(`document.querySelector('#listView .wake').textContent`), '| secure:', await c.ev('isSecureContext'), '| picker:', await c.ev('typeof showDirectoryPicker'));
// Merken des Ordners (IndexedDB) und Laden über Handle
const h = await c.ev(`(async () => { await loadFromHandle({ name: 'Fake', values: async function* () { yield { kind: 'file', getFile: async () => tracks[0].file }; } }); return [folderName, tracks.length]; })()`);
check('Laden über Ordner-Handle', h[0] === 'Fake' && h[1] === 1, h);

// ---------- Ab Version 1.1 ----------
async function load(folder) {
  const { root } = await c.send('DOM.getDocument');
  const { nodeId } = await c.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#picker' });
  await c.send('DOM.setFileInputFiles', { nodeId, files: [folder] });
  const name = path.basename(folder);
  for (let i = 0; i < 100; i++) { await sleep(100); if (await c.ev(`folderName === '${name}' && tracks.every(t => t.buffer || t.error)`)) return; }
  throw new Error('Ordner nicht geladen: ' + name);
}
const reload = async () => { await c.send('Page.reload'); await sleep(900); };
const text = selector => c.ev(`document.querySelector('${selector}').textContent`);
const shown = id => c.ev(`!document.getElementById('${id}').hidden`);
const press = async selector => { await click(`document.querySelector('${selector}')`); };
const setRange = (selector, value) => c.ev(`(() => { const el = document.querySelector('${selector}'); el.value = ${value}; el.dispatchEvent(new Event('input')); })()`);

await c.ev(`localStorage.clear(); localStorage.setItem('cuekiste:prefs', JSON.stringify({ lang: 'de' }))`);
await reload();
check('Startbildschirm zuerst', await shown('startScreen') && !(await shown('listView')) && !(await shown('back')));
await key('Digit1'); await key('Space'); check('Ohne Ordner passiert nichts', await c.ev('voices.length === 0'));
await load(dir);
check('Nach dem Laden Listenansicht', await shown('listView') && !(await shown('startScreen')));
check('Eine Seite: keine Seitenleiste', !(await shown('pager')));

// Loop
await press('#rows tr:nth-child(2) .loop input');
check('Loop-Haken ohne Fokus danach', await c.ev('document.activeElement === document.body && tracks[1].settings.loop === true'));
await key('Digit2'); await sleep(3200); s = await state();
check('Loop läuft über das Dateiende hinaus', s.v.length === 1 && s.v[0].s === 'playing' && s.v[0].p < 2, s);
check('Loop wird angezeigt', (await text('#running')).includes('Loop'));
await key('Space'); const l1 = await state(); await sleep(400); const l2 = await state();
check('Loop pausierbar', l1.v[0].s === 'paused' && l1.v[0].p === l2.v[0].p && await c.ev('voices[0].played > 2'), [l1, l2]);
await key('Space'); await sleep(2400); s = await state(); check('Loop nach Pause weiter in Schleife', s.v.length === 1 && s.v[0].s === 'playing', s);
await press('#rows tr:nth-child(2) .loop input'); await sleep(2300); s = await state();
check('Loop ausschalten lässt die Runde auslaufen', s.v.length === 0, s);

// Master
const gain = () => c.ev('+voices[0].volume.gain.value.toFixed(2)');
await setRange('#master', 40); await key('Digit1');
check('Master gilt ab dem Start', await gain() === 0.4, await gain());
await setRange('#master', 70); await sleep(300);
check('Master live änderbar', await gain() === 0.7, await gain());
await key('Space'); await setRange('#master', 40); await key('Space');
check('Master während Pause geändert gilt beim Weiter', await gain() === 0.4, await gain());
await key('Escape'); await key('Escape');

// Bühnenmodus
await press('#toStage');
check('Bühnenmodus sichtbar', await shown('stageView') && !(await shown('listView')));
check('Kacheln mit Cue-Namen', await c.ev(`(() => { const k = [...$('chips').children]; return k.length === 9 && k[0].lastChild.textContent === 'Glocke' && k[1].lastChild.textContent === '1-Uhr' && k[8].disabled; })()`));
check('Master im Bühnenmodus sichtbar', (await text('#stageMaster')).includes('40'));
await key('Digit1'); await key('Digit5');
check('Groß: zuletzt gestarteter Ton', await text('#mainName') === 'Regen' && (await text('#stageOthers')).includes('Glocke'), await text('#stageMain'));
await key('Space'); check('Bühnenmodus: Pause', (await text('#mainLabel')) === 'Pausiert');
await key('Space'); check('Bühnenmodus: Weiter', (await text('#mainLabel')) === 'Läuft');
await press('#chips button:nth-child(3)');
check('Kachel markiert, startet nicht', await text('#stageNext') === '3 2-Uhr' && await c.ev('voices.length === 2'), await text('#stageNext'));
await press('#stageStart'); check('Starten-Knopf', await text('#mainName') === '2-Uhr' && await c.ev('selected === 3'));
await press('#stageView .big.stopBtn'); await key('Escape'); check('Bühnenmodus: alles aus', await text('#mainLabel') === 'Bereit' && await c.ev('voices.length === 0'));
if (process.env.SCREENSHOT_STAGE) {
  await setRange('#master', 100);
  await c.ev(`setLoop(tracks[4], true)`);
  await key('Digit1'); await key('Space'); await key('Digit5'); await sleep(1500);
  fs.writeFileSync(process.env.SCREENSHOT_STAGE, Buffer.from((await c.send('Page.captureScreenshot')).data, 'base64'));
  await c.ev(`setLoop(tracks[4], false)`); await key('Escape'); await key('Escape');
}
await reload(); await load(dir);
check('Ansicht wird gemerkt', await shown('stageView'));
await press('#toList'); check('Zurück zur Liste', await shown('listView'));
await c.ev(`prefs.master = 100; savePrefs(); showMaster()`);

// Seiten
await load(longDir);
const keys = () => c.ev(`tracks.map(t => t.row.querySelector('.key').textContent || '.').join('')`);
check('Seite 1: Tasten', await keys() === '123456789...........' && await shown('pager'), await keys());
await key('Digit9'); s = await state(); check('Nach Cue 9 folgt Seite 2', s.sel === 9 && await keys() === '.........123456789..', s);
await key('Digit1'); s = await state(); check('Taste 1 auf Seite 2 startet Cue 10', s.v.some(v => v.n === 10), s);
await key('Digit1', { shift: true }); s = await state(); check('Shift gilt für die sichtbare Seite', s.v.find(v => v.n === 10).s === 'stopping', s);
await key('Escape'); await key('Escape');
await key('ArrowRight'); s = await state(); check('→ blättert', s.sel === 18, s);
await key('Digit5'); s = await state(); check('Taste ohne Cue bewirkt nichts', s.v.length === 0 && s.sel === 18, s);
await key('ArrowRight'); s = await state(); check('→ auf letzter Seite bleibt', s.sel === 18, s);
await key('ArrowLeft'); await key('ArrowLeft'); await key('ArrowLeft'); s = await state(); check('← blättert zurück', s.sel === 0, s);
await press('.nextPage'); check('Blättern per Knopf', await c.ev('selected === 9'));

// Sprache
await load(dir); await key('Digit1');
await press('#listView .langBtn');
check('Englisch', await text('#toStage') === 'Stage mode' && (await text('#listFoot')).includes('start row') && await c.ev(`document.documentElement.lang === 'en' && tracks[5].row.querySelector('output').textContent.endsWith('0%')`));
check('Sprachwechsel unterbricht nichts', await c.ev(`voices.length === 1 && voices[0].state === 'playing'`));
await key('Escape'); await key('Escape'); await reload();
check('Sprache wird gemerkt', await text('#startScreen h2') === 'Load sound files');
for (const [accept, lang] of [['fr-FR', 'en'], ['de-AT', 'de']]) {
  await c.ev('localStorage.clear()');
  await c.send('Network.setUserAgentOverride', { userAgent: await c.ev('navigator.userAgent'), acceptLanguage: accept });
  await reload();
  check(`Browsersprache ${accept} ergibt ${lang}`, await c.ev('prefs.lang') === lang, await c.ev('navigator.language'));
}

// Startseite während der Wiedergabe
await load(dir); await key('Digit1'); await press('#home');
await key('Digit2'); s = await state(); check('Startseite: Ziffern gesperrt', s.v.length === 1, s);
await key('Space'); s = await state(); check('Startseite: Leertaste pausiert', s.v[0].s === 'paused', s);
await key('Escape'); s = await state(); check('Startseite: Esc stoppt', s.v.length === 0, s);
await press('#wakeCheck'); await sleep(300);
check('Wachhalten abschaltbar', await c.ev(`!prefs.wake && (!wakeLock || wakeLock.released) && document.querySelector('.wake').classList.contains('off')`));
await press('#startScreen .wake'); await sleep(300);
check('Wachhalten wieder an', await c.ev(`prefs.wake && !!wakeLock && !wakeLock.released`));
await press('#back'); check('Zurück-Knopf', await shown('listView'));

// Zuletzt verwendete Ordner (mit echten Handles aus dem privaten Browser-Dateisystem).
// Das gibt es unter file:// nicht, deshalb liefert hier ein lokaler Server die Datei aus.
const server = http.createServer((_, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(fs.readFileSync(app)); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
await c.send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` }); await sleep(900);
await c.ev(`prefs.lang = 'de'; savePrefs(); applyLanguage()`);
await load(dir);
const recent = await c.ev(`(async () => {
  const root = await navigator.storage.getDirectory(), bytes = await tracks[1].file.arrayBuffer(), handles = {};
  for (const n of 'ABCDEF') {
    handles[n] = await root.getDirectoryHandle(n, { create: true });
    const w = await (await handles[n].getFileHandle('01_Ton.wav', { create: true })).createWritable(); await w.write(bytes); await w.close();
  }
  window.showDirectoryPicker ||= () => {};
  const names = async () => (await getRecent()).map(r => r.name + r.count).join();
  const out = {};
  await putRecent([]);
  for (const n of 'ABCDEF') { await loadFromHandle(handles[n]); await remember(handles[n], 1); }
  out.max = await names();
  await remember(handles.C, 1); out.again = await names();
  await renderRecent(); out.shown = $('recentList').children.length;
  $('recentList').querySelector('.forget').click(); await new Promise(r => setTimeout(r, 300)); out.forgot = await names();
  $('recentList').querySelector('.go').click(); await new Promise(r => setTimeout(r, 600)); out.opened = folderName;
  await db('readwrite', s => s.delete('recent')); await db('readwrite', s => s.put(handles.A, 'folder')); out.old = await names();
  return out;
})()`);
check('Höchstens 5, neueste zuerst', recent.max === 'F1,E1,D1,C1,B1', recent);
check('Kein doppelter Eintrag', recent.again === 'C1,F1,E1,D1,B1' && recent.shown === 5, recent);
check('Eintrag entfernen und öffnen', recent.forgot === 'F1,E1,D1,B1' && recent.opened === 'F', recent);
check('Gemerkter Ordner aus 1.0 bleibt', recent.old === 'Anull', recent);

// Ausgabegerät (mit den simulierten Geräten von Chrome)
server.close(); server.closeAllConnections();
await c.send('Page.navigate', { url: pathToFileURL(app).href }); await sleep(900);
await load(dir);
await press('#listView .outputBtn'); await sleep(500);
if (await c.ev(`!!$('outputPanel').querySelector('.primary') && !$('outputPanel').textContent.includes('●')`)) { await press('#outputPanel .primary'); await sleep(800); }
const offered = await c.ev(`[...$('outputPanel').querySelectorAll('button')].map(b => b.textContent)`);
check('Ausgabegeräte aufgelistet', offered.length >= 3, offered);
await press('#outputPanel button:nth-of-type(2)'); await sleep(500);
const sink = await c.ev('({ ctx: ctx.sinkId, sinkId, label: sinkLabel })');
check('Ausgabegerät gewechselt', sink.ctx && sink.ctx === sink.sinkId, [sink, offered]);
await reload(); await load(dir); await sleep(500);
check('Ausgabegerät wird gemerkt', await c.ev(`ctx.sinkId === ${JSON.stringify(sink.sinkId)}`), await c.ev('ctx.sinkId'));
await c.ev(`navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'audiooutput', deviceId: 'anderes', label: 'x' }]; navigator.mediaDevices.dispatchEvent(new Event('devicechange'))`); await sleep(500);
check('Abgezogenes Gerät: Standard mit Warnung', await c.ev(`ctx.sinkId === '' && sinkId === '' && !$('notice').hidden`));
await c.ev(`localStorage.setItem('cuekiste:prefs', JSON.stringify({ lang: 'de' }))`);
await c.send('Page.reload'); await sleep(800);
const d3 = await c.send('DOM.getDocument'); const q3 = await c.send('DOM.querySelector', { nodeId: d3.root.nodeId, selector: '#picker' });
await c.send('DOM.setFileInputFiles', { nodeId: q3.nodeId, files: [dir] }); await sleep(1500);
await key('Digit1'); await key('Digit5');
const shot = await c.send('Page.captureScreenshot'); if (process.env.SCREENSHOT) fs.writeFileSync(process.env.SCREENSHOT, Buffer.from(shot.data, 'base64'));
console.log('Fehler im Browser:', c.errors, '\nfehlgeschlagen:', failed);
c.close(); process.exit(failed || c.errors.length ? 1 : 0);
