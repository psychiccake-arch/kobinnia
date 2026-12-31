// Saves screenshots to the folder given as the first argument, and builds the icons if they are missing.
const { run, ok, journal, ptr, line, items } = require('./lib.cjs'), fs = require('fs'), path = require('path'), out = process.argv[2];
run('shots', async s => {
  const p = await s.device({ deviceScaleFactor: 1.5 }), snap = (q, n) => q.screenshot({ path: path.join(out, n + '.png') });
  await journal(p, 'Our summer'); await p.click('#plus'); await p.fill('input[type=date]', '2027-04-08'); await p.waitForTimeout(700); await snap(p, 'templates1'); await p.evaluate(() => document.querySelector('.body').scrollTop = 900); await p.waitForTimeout(100); await snap(p, 'templates2'); await p.click('.thumbs button:has-text("Month + notes")'); await p.waitForTimeout(300);
  const wave = (y, n) => [...Array(60)].map((_, i) => [80 + i * 6, y + Math.sin(i / 2) * 14, { p: .3 + .5 * Math.abs(Math.sin(i / n)) }]); await ptr(p, line('pen', 1, wave(1080, 5))); await ptr(p, line('pen', 1, wave(1125, 8)));
  await p.click('[aria-label=Highlighter]'); await ptr(p, line('pen', 1, [[70, 1080], [250, 1082], [440, 1080]])); await p.click('[aria-label="Washi tape"]'); await ptr(p, line('pen', 1, [[330, 60], [700, 60]]));
  await p.click('[aria-label=Stickers]'); await p.waitForTimeout(500); await snap(p, 'stickers'); await p.click('[aria-label=wren]'); await p.waitForTimeout(200); await snap(p, 'editor'); await p.click('[aria-label="All journals"]'); await journal(p, 'Budget & bills', 'dots'); await p.click('[aria-label="All journals"]'); await p.waitForTimeout(200); await snap(p, 'library'); await p.click('.sync'); await p.waitForTimeout(200); await snap(p, 'syncsheet');
  const m = await s.device({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 1.5 }); await journal(m, '2027', 'planner'); await m.waitForTimeout(200); await snap(m, 'phone'); await m.click('[aria-label="All journals"]'); await m.click('.cover.new'); await snap(m, 'phone-new'); ok(true, 'screens captured');
});
