// Führt dieselben Tests in WebKit (der Engine von Safari) aus. Braucht das Paket "playwright" samt WebKit.
// Bildet die wenigen DevTools-Aufrufe nach, die tests/run.mjs verwendet.
export async function launchWebkit(url) {
  const { webkit } = await import(process.env.PLAYWRIGHT || 'playwright');
  const browser = await webkit.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  let shift = false;
  const calls = {
    'DOM.getDocument': () => ({ root: { nodeId: null } }),
    'DOM.querySelector': ({ selector }) => ({ nodeId: selector }),
    'DOM.setFileInputFiles': ({ nodeId, files }) => page.setInputFiles(nodeId, files[0]),
    'Input.dispatchKeyEvent': async ({ type, code, modifiers, autoRepeat }) => {
      if (autoRepeat) {
        if (type === 'keyDown') await page.evaluate(c => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: c, repeat: true, bubbles: true, cancelable: true })), code);
        return;
      }
      if (type === 'keyDown') { shift = modifiers === 8; if (shift) await page.keyboard.down('Shift'); await page.keyboard.down(code); }
      else { await page.keyboard.up(code); if (shift) await page.keyboard.up('Shift'); shift = false; }
    },
    'Input.dispatchMouseEvent': async ({ type, x, y }) => {
      if (type === 'mousePressed') { await page.mouse.move(x, y); await page.mouse.down(); } else await page.mouse.up();
    },
    'Page.reload': () => page.reload(),
    'Page.navigate': ({ url }) => page.goto(url),
    'Page.captureScreenshot': async () => ({ data: (await page.screenshot()).toString('base64') }),
    'Network.setUserAgentOverride': ({ acceptLanguage }) => page.addInitScript(l => Object.defineProperty(navigator, 'language', { get: () => l, configurable: true }), acceptLanguage),
  };
  return {
    send: async (method, params) => (await calls[method](params)) ?? {},
    ev: expression => page.evaluate(expression),
    errors,
    close: () => browser.close(),
  };
}
