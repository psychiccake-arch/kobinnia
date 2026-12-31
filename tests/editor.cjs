const { run, ok, journal, ptr, line, items } = require('./lib.cjs');
run('editor', async s => {
  const p = await s.device(); await journal(p); const tool = n => p.click(`#toolrow [aria-label="${n}"]`), clear = async () => { for (let i = 0; i < 30 && await p.isEnabled('#undo'); i++) await p.click('#undo'); };
  await ptr(p, line('touch', 1, [[100, 200], [200, 260], [300, 200]])); let it = await items(p); ok(it.length === 1 && it[0].pts.length === 9, 'finger draws', it);
  await ptr(p, [['down', 'pen', 2, 100, 400, { p: .2 }], ['move', 'pen', 2, 200, 420, { p: .9 }], ['move', 'pen', 2, 300, 400, { p: .4 }], ['up', 'pen', 2, 300, 400]]); it = await items(p);
  ok(it.length === 2 && it.some(i => i.pts[5] === .9), 'pen draws with pressure', it);
  await p.click('#undo'); ok((await items(p)).length === 1, 'undo'); await p.click('#redo'); ok((await items(p)).length === 2, 'redo'); await clear(); ok((await items(p)).length === 0, 'undo everything');
  await p.waitForTimeout(550);
  await ptr(p, [['down', 'touch', 3, 600, 900], ['move', 'touch', 3, 610, 905], ['down', 'pen', 4, 300, 500], ['move', 'touch', 3, 640, 915], ['move', 'pen', 4, 400, 520], ['down', 'touch', 5, 620, 1000], ['move', 'touch', 5, 650, 1000], ['up', 'touch', 5, 650, 1000], ['up', 'pen', 4, 400, 520], ['up', 'touch', 3, 640, 915]]);
  it = await items(p); ok(it.length === 1 && it[0].pts[0] === 300, 'palm marks ignored while the pen writes', it); await clear(); await p.waitForTimeout(550);
  await ptr(p, [['down', 'touch', 6, 400, 600], ['down', 'touch', 7, 600, 600], ['move', 'touch', 6, 300, 600], ['move', 'touch', 7, 700, 600], ['up', 'touch', 6, 300, 600], ['up', 'touch', 7, 700, 600]]); ok((await items(p)).length === 0, 'two fingers zoom without drawing');
  await p.waitForTimeout(150); await p.click('#more'); await p.click('text=Fit page to screen');
  // erasing
  const long = [...Array(17)].map((_, i) => [100 + i * 50, 700]);
  await tool('Fine liner'); await ptr(p, line('mouse', 1, long)); await tool('Eraser'); await p.click('text=Just here'); await ptr(p, line('mouse', 1, [[500, 650], [500, 750]])); it = await items(p);
  ok(it.length === 2 && it.every(i => i.pts.filter((_, k) => k % 3 === 0).every(x => Math.abs(x - 500) > 15)), 'precise eraser splits a line', it.length);
  await p.click('#undo'); ok((await items(p)).length === 1, 'undo erase'); await p.click('text=Whole line'); await ptr(p, line('mouse', 1, [[500, 650], [500, 750]])); ok((await items(p)).length === 0, 'whole-line eraser'); await clear();
  // select and move
  await tool('Fine liner'); await ptr(p, line('mouse', 1, long)); await tool('Select and move'); await ptr(p, line('mouse', 1, [[300, 700], [300, 700]])); ok(await p.isVisible('text=Duplicate'), 'tap selects');
  await ptr(p, line('mouse', 1, [[300, 700], [300, 750], [300, 800]])); it = await items(p); ok(Math.abs(it[0].pts[1] - 800) < 1, 'drag moves', it[0].pts.slice(0, 3)); await p.click('text=Duplicate'); ok((await items(p)).length === 2, 'duplicate'); await p.click('#opts >> text=Delete'); ok((await items(p)).length === 1, 'delete');
  await ptr(p, line('mouse', 1, [[50, 740], [950, 740], [950, 860], [50, 860], [50, 740]])); ok(await p.isVisible('text=Duplicate'), 'lasso selects'); await p.click('#opts >> text=Done'); await clear();
  // text, tape, shapes, stickers, photo
  await tool('Text'); await ptr(p, line('touch', 9, [[200, 300], [200, 300]])); await p.waitForTimeout(600); await p.keyboard.type('Dinner with Sam at the harbour restaurant on Friday evening'); await tool('Washi tape'); it = await items(p); ok(it.length === 1 && it[0].t === 't' && it[0].h > it[0].size * 2, 'typed text wraps', it);
  await ptr(p, line('mouse', 1, [[100, 100], [600, 105]])); await tool('Shapes'); await p.click('text=Circle'); await ptr(p, line('mouse', 1, [[400, 500], [600, 700]])); await tool('Stickers'); await p.click('dialog >> text=Nature'); await p.click('[aria-label=mushroom]'); it = await items(p); ok(it.map(i => i.t).sort().join() === 'k,s,t,w', 'tape, shape and sticker', it.map(i => i.t));
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); const [ch] = await Promise.all([p.waitForEvent('filechooser'), tool('Photo')]); await ch.setFiles({ name: 'a.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(500); ok((await items(p)).length === 5, 'photo added');
  const before = JSON.stringify((await items(p)).map(i => i.id).sort()); await p.reload(); await p.waitForSelector('body[data-ready]'); await p.click('[aria-label="Open Trip"]'); await p.waitForTimeout(300); ok(JSON.stringify((await items(p)).map(i => i.id).sort()) === before, 'everything survives a reload');
  // pages
  await p.click('#plus'); await p.fill('input[type=date]', '2027-02-10'); await p.fill('.ctl input[type=number]', '3'); await p.locator('.ctl input[type=number]').blur(); await p.click('.thumbs button:has-text("Month") >> nth=0'); await p.waitForTimeout(400); ok((await p.textContent('#where')) === 'February 20272 of 4', 'adds 3 months from a date', await p.textContent('#where'));
  await p.click('#next'); await p.waitForTimeout(1000); ok((await p.textContent('#where b')) === 'March 2027', 'next month'); await p.click('#more'); await p.click('text=Delete page'); await p.waitForTimeout(300); ok((await p.textContent('#where small')).endsWith('of 3'), 'delete page'); await p.click('.toast >> text=Undo'); await p.waitForTimeout(300); ok((await p.textContent('#where')) === 'March 20273 of 4', 'undo page delete', await p.textContent('#where'));
  await p.click('#more'); await p.click('text=Move page earlier'); await p.waitForTimeout(300); ok((await p.textContent('#where')) === 'March 20272 of 4', 'move page', await p.textContent('#where'));
  await p.click('[aria-label="All journals"]'); await journal(p, '2027', 'weeks'); ok((await p.textContent('#where')) === '20271 of 66', 'full planner has 66 pages', await p.textContent('#where'));
});
