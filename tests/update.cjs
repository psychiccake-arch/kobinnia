// A new version is offered, offered again if she misses it, and installs when tapped.
const fs = require('fs'), read = fs.readFileSync; let next = false; fs.readFileSync = (f, ...a) => { const r = read(f, ...a); return next && /sw\.js$/.test(String(f)) ? Buffer.from(String(r).replace(/'kobinnia-\d+'/, "'kobinnia-9999'")) : r; };
const { run, ok } = require('./lib.cjs');
run('update', async s => {
  const p = await s.device(), ready = () => p.waitForSelector('body[data-ready]'), vers = () => p.evaluate(() => caches.keys()), toast = '.toast:has-text("new version")';
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await ready(); await p.waitForFunction(() => !!navigator.serviceWorker.controller); ok(await p.locator(toast).count() === 0, 'nothing offered when up to date');
  ok(/^Version \d+$/.test(await p.textContent('#version')), 'the version shows', await p.textContent('#version')); await p.click('#version'); await p.waitForSelector('.toast:has-text("is the newest")'); ok(true, 'and says when it is the newest'); await p.evaluate(() => document.querySelector('.toast').remove());
  next = true; await p.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); }); await p.waitForSelector(toast); ok(true, 'new version is offered');
  await p.reload(); await ready(); await p.waitForSelector(toast); ok(true, 'offered again after missing it'); await p.evaluate(() => { document.querySelector('.toast').remove(); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForSelector(toast); ok(true, 'and when she comes back to the app'); ok(await p.textContent('#version') !== 'Version 9999', 'the version is the one running, not the one waiting'); await p.click('#version'); await p.waitForSelector(toast); ok(true, 'tapping the version offers it too');
  await Promise.all([p.waitForNavigation(), p.click('.toast >> text=Update')]); await ready(); await p.waitForTimeout(300); const v = await vers(); ok(await p.textContent('#version') === 'Version 9999', 'and the version changes'); ok(v.length === 1 && v[0] === 'kobinnia-9999' && await p.locator(toast).count() === 0, 'tapping Update installs it', v);
});
