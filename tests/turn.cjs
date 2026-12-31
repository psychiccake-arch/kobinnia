const { run, ok, journal, ptr, line, items } = require('./lib.cjs'), path = require('path');
run('turn', async s => {
  const p = await s.device(), n = async () => parseInt(await p.textContent('#where small')), rest = () => p.waitForTimeout(950), shown = () => p.evaluate(() => document.querySelector('#turn').classList.contains('on'));
  const snap = async f => process.argv[2] && p.screenshot({ path: path.join(process.argv[2], f + '.png') }), drag = (x0, x1, y1 = 1370) => [['down', 'touch', 1, x0, 1375], ...[1, 2, 3, 4, 5, 6].flatMap(i => [['wait', 16], ['move', 'touch', 1, x0 + (x1 - x0) * i / 6, 1375 + (y1 - 1375) * i / 6]])];
  await journal(p, 'Year', 'planner'); await p.waitForSelector('.toast'); await p.click('.toast button'); ok(!(await shown()), 'arrows hidden at first');
  await ptr(p, [...drag(975, 420, 1200), ['wait', 150]]); await snap('turn-mid'); await ptr(p, [['up', 'touch', 1, 420, 1200]]); await rest(); ok(await n() === 2, 'dragging the corner turns the page', await n());
  await ptr(p, [...drag(975, 880), ['wait', 200], ['up', 'touch', 1, 880, 1370]]); await rest(); ok(await n() === 2, 'a small pull springs back');
  await ptr(p, [...drag(25, 600), ['up', 'touch', 1, 600, 1370]]); await rest(); ok(await n() === 1, 'left corner goes back', await n()); await ptr(p, [...drag(25, 600), ['up', 'touch', 1, 600, 1370]]); await rest(); ok(await n() === 1, 'nothing before the first page');
  await ptr(p, line('touch', 1, [[970, 1370]])); ok(await shown(), 'tapping a corner shows arrows'); await p.waitForTimeout(250); await snap('turn-arrows'); await p.click('#turn [aria-label="Next page"]'); await p.waitForTimeout(280); await snap('turn-auto'); await rest(); ok(await n() === 2 && await shown(), 'arrow turns the page and stays'); await p.waitForTimeout(3900); ok(!(await shown()), 'arrows hide by themselves');
  ok((await items(p)).length === 0, 'none of that left marks');
  await ptr(p, line('touch', 1, [[300, 300], [500, 400]])); ok((await items(p)).length === 1, 'fingers still draw elsewhere');
  await p.click('#next'); await p.click('#next'); await p.waitForTimeout(1900); ok(await n() === 4, 'two quick taps turn two pages', await n());
  // palm on the corner while writing
  await ptr(p, [...drag(975, 700), ['down', 'pen', 2, 300, 500], ['move', 'pen', 2, 400, 520], ['move', 'touch', 1, 500, 1370], ['up', 'pen', 2, 400, 520], ['up', 'touch', 1, 500, 1370]]); await rest(); ok(await n() === 4 && (await items(p)).length === 1, 'pen cancels a palm turn and writes', [await n(), (await items(p)).length]);
  await ptr(p, [['down', 'touch', 1, 975, 1375, { w: 55 }], ['move', 'touch', 1, 500, 1375, { w: 55 }], ['up', 'touch', 1, 500, 1375, { w: 55 }]]); await rest(); ok(await n() === 4 && !(await shown()), 'a resting palm does nothing');
  await ptr(p, line('pen', 3, [[960, 1360], [975, 1380]])); ok((await items(p)).length === 2 && await n() === 4, 'pen can write in the corner');
  // fingers set to move the page
  await p.evaluate(async () => (await import('./editor.js')).setFinger('move')); await p.waitForTimeout(550); const sw = [['down', 'touch', 1, 800, 600], ...[1, 2, 3, 4].flatMap(i => [['wait', 16], ['move', 'touch', 1, 800 - i * 120, 605]]), ['up', 'touch', 1, 320, 605]]; await ptr(p, sw); await rest(); ok(await n() === 5, 'swipe anywhere when the pen does the drawing', await n());
  await ptr(p, line('touch', 1, [[500, 600]])); ok(await shown() && (await items(p)).length === 0, 'tap anywhere shows arrows');
  await ptr(p, [['down', 'touch', 1, 400, 600], ['down', 'touch', 2, 600, 600], ['move', 'touch', 1, 200, 600], ['move', 'touch', 2, 800, 600], ['up', 'touch', 1, 200, 600], ['up', 'touch', 2, 800, 600]]); await p.waitForTimeout(150); await ptr(p, sw); await rest(); ok(await n() === 5, 'when zoomed in, a finger moves the page instead', await n());
  await p.emulateMedia({ reducedMotion: 'reduce' }); await p.click('#next'); await p.waitForTimeout(250); ok(await n() === 6, 'respects reduced motion');
  await p.click('#next'); await p.click('[aria-label="All journals"]'); await rest(); ok(await p.isVisible('#shelf'), 'leaving mid-turn is safe');
});
