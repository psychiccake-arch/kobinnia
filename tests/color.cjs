const { pageOpen, run, ok, journal, ptr, line, items } = require('./lib.cjs');
// Tablets send both "input" and "change" over and over while a finger drags in the color picker.
const drag = (p, scope) => p.evaluate(async scope => { const i = document.querySelector(scope + ' input[type=color]'); i.focus(); let alive = true; for (const c of ['#112233', '#445566', '#aa3377', '#12ab9f']) { i.value = c; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 70)); alive &&= i.isConnected; } await new Promise(r => setTimeout(r, 250)); return alive && i.isConnected; }, scope);
run('color', async s => {
  const p = await s.device(); await p.click('.cover.new'); await p.fill('[aria-label="Journal name"]', 'Trip');
  ok(await drag(p, 'dialog'), 'ready-made cover: picker stays open while dragging'); ok(await p.waitForFunction(() => document.querySelector('.cover.small').style.backgroundImage.includes('12ab9f')).then(() => true, () => false), 'ready-made preview follows the color');
  await p.click('text=Draw my own'); ok(await drag(p, 'dialog'), 'drawn cover: picker stays open while dragging'); await p.click('text=Dots'); ok(await p.evaluate(() => document.querySelector('dialog .any').style.getPropertyValue('--c')) === '#12ab9f', 'color is kept when the pattern changes');
  await p.click('text=Create and draw cover'); await pageOpen(p); ok(await p.evaluate(async () => (await import('./editor.js')).page.meta.opt.color) === '#12ab9f', 'chosen color is saved'); await p.click('text=Done');
  await p.click('[aria-label="Open Trip"]'); await pageOpen(p); await p.waitForTimeout(200);
  for (const t of ['Pen', 'Highlighter', 'Washi tape', 'Shapes']) { await p.click(`#toolrow [aria-label="${t}"]`); ok(await drag(p, '#opts'), t + ': picker stays open while dragging'); }
  await p.click('#toolrow [aria-label=Pen]'); await ptr(p, line('mouse', 1, [[100, 100], [200, 200]])); ok((await items(p))[0].c === '#12ab9f', 'pen draws in that color');
  await p.click('#toolrow [aria-label=Text]'); await ptr(p, line('mouse', 1, [[200, 400], [200, 400]])); await p.keyboard.type('Hi'); await p.locator('#opts .any').dispatchEvent('pointerdown'); ok(await drag(p, '#opts') && await p.isVisible('#stage textarea'), 'text: picker and typing both stay open'); await p.click('#toolrow [aria-label=Pen]'); ok((await items(p)).find(i => i.t === 't').c === '#12ab9f', 'text gets the color');
  await p.click('#opts [aria-label="Color #d9543f"]'); ok(await p.getAttribute('#opts [aria-label="Color #d9543f"]', 'aria-pressed') === 'true', 'preset colors still work');
});
