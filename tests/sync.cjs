const { run, ok, open, journal, ptr, line, items, fakeDrive } = require('./lib.cjs');
run('sync', async s => {
  const a = await s.device(), b = await s.device({ viewport: { width: 412, height: 915 } });
  const go = p => p.evaluate(async () => { const y = await import('./sync.js'), e = await import('./editor.js'); await e.flush(); await y.now(); await y.now(); return y.state; });
  await journal(a); await ptr(a, line('pen', 1, [[100, 100], [200, 200], [300, 100]])); await items(a); await a.click('[aria-label="All journals"]');
  await a.click('.sync'); await a.waitForSelector('text=Copy the script'); const key = await a.evaluate(async () => (await import('./store.js')).kvGet('newkey')); s.drive = fakeDrive('x'.repeat(40));
  await a.fill('[aria-label="Web app URL"]', 'https://docs.google.com/x'); await a.click('.row:has([aria-label="Web app URL"]) button'); ok((await a.textContent('.err')).includes('should start'), 'wrong address explained');
  await a.fill('[aria-label="Web app URL"]', s.url + '/exec'); await a.click('.row:has([aria-label="Web app URL"]) button'); await a.waitForFunction(() => document.querySelector('.err').textContent.includes('different key')); ok(true, 'wrong key refused');
  s.drive = fakeDrive(key); await a.click('.row:has([aria-label="Web app URL"]) button'); await a.waitForSelector('.sync[data-s=ok]'); const names = [...s.drive.files.values()].map(f => f.name); ok(names[0] === 'Kobinnia' && names.length === 4, 'saved in a Kobinnia folder', names);
  const code = await a.evaluate(async () => { const y = await import('./sync.js'); return y.codeFor(y.config()); });
  await b.click('.sync'); await b.fill('[aria-label="Connection code"]', code); await b.click('.row >> nth=0 >> button'); await b.waitForSelector('[aria-label="Open Trip"]'); await b.click('[aria-label="Open Trip"]'); await b.waitForTimeout(300); ok((await items(b)).length === 1, 'second device receives the page');
  // both edit the same page while apart
  await a.click('[aria-label="Open Trip"]'); await a.waitForTimeout(300); await a.context().setOffline(true); await b.context().setOffline(true);
  await ptr(a, line('pen', 1, [[100, 400], [200, 500]])); await ptr(b, line('touch', 1, [[100, 800], [200, 900]])); await items(a); await items(b); await go(a); ok((await go(a)).status === 'offline', 'offline is shown');
  await a.context().setOffline(false); await b.context().setOffline(false); await go(a); await go(b); await go(a); const ia = await items(a), ib = await items(b); ok(ia.length === 3 && ib.length === 3, 'edits from both devices are kept', [ia.length, ib.length]);
  const norm = l => JSON.stringify(l.map(i => i.id + i.u).sort()); ok(norm(ia) === norm(ib), 'devices match');
  await a.click('#undo'); await items(a); await go(a); await go(b); ok((await items(b)).length === 2, 'undo syncs');
  // photo
  await a.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 300; c.getContext('2d').fillRect(0, 0, 200, 200); const f = await new Promise(r => c.toBlob(r)); f.name = 'x.png'; await (await import('./editor.js')).addPhoto(f); }); await items(a); await go(a); await go(b);
  const pic = (await items(b)).find(i => i.t === 'i'); ok(pic && await b.evaluate(async id => !!(await (await import('./store.js')).get('a_' + id)), pic.asset), 'photo reaches the other device');
  // a big planner in chunks
  await a.click('[aria-label="All journals"]'); await journal(a, '2027', 'weeks'); await go(a); await go(b); const n = await b.evaluate(async () => { const d = await import('./store.js'), j = (await d.journals()).find(x => x.title === '2027'); return (await d.pages(j.id)).length; }); ok(n === 66, '66-page planner syncs', n);
  // she deletes the Drive folder by accident
  s.drive.files.get(s.drive.props.folder).trashed = true; await go(a); await go(b); await go(a); const live = [...s.drive.files.values()].filter(f => f.folder === s.drive.props.folder && !f.trashed).length; ok(live === 1 + 2 + 67 + 1, 'folder is rebuilt after being deleted', live);
  const idx = [...s.drive.files.values()].find(f => f.id === s.drive.props.index); idx.text = 'garbage'; await go(b); await go(a); ok((await go(a)).status === 'ok', 'recovers from a damaged index');
  await go(b); await go(a); await go(b); const p0 = s.posts; await go(a); await go(b); ok(s.posts - p0 <= 4, 'idle sync does not loop', s.posts - p0);
  await a.click('[aria-label="All journals"]'); await a.click('[aria-label="Edit Trip"]'); await a.click('text=Delete journal'); await a.waitForTimeout(300); await go(a); await go(b); ok(await b.evaluate(async () => (await (await import('./store.js')).journals()).length) === 1, 'journal delete syncs');
  s.errors = s.errors.filter(e => !/ERR_INTERNET_DISCONNECTED/.test(e));
});
