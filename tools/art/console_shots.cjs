// Puts 240x240 mock screens inside the Escape game's own console frame, served by that game's dev server:
//   node tools/art/console_shots.cjs http://localhost:5199/ DIR name=score,period,goals,time ...
// `frame` as a name saves the empty console instead, once at rest and once with each button down, for the animated one.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [, , url, dir, ...jobs] = process.argv;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 540, height: 900 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(url + '?lang=en');
  await p.waitForTimeout(2500);
  await p.evaluate(async () => {
    const view = document.querySelector('#view');
    for (const c of Array.from(view.children)) c.style.display = 'none';
    const img = document.createElement('img');
    img.id = 'mock';
    img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;display:block';
    view.appendChild(img);
    const m = await import('/src/ui/hud.ts');
    window.mock = m.hud.displays;
    m.hud.render = () => {};
    const leg = { score: 'SCORE', lives: 'PERIOD', stage: 'GOALS', coins: 'TIME' };
    for (const [id, s] of Object.entries(leg)) document.querySelector(`#d-${id} .legend`).textContent = s;
    for (const el of document.querySelectorAll('.act.blue .arrow path')) el.setAttribute('d', 'M-14 -34 L-48 0 L-14 34 M14 -34 L48 0 L14 34');
  });
  for (const job of jobs) {
    const [name, vals] = job.split('=');
    const [score, period, goals, time] = vals.split(',');
    const file = path.join(dir, 'screen-' + name + '.png');
    const src = fs.existsSync(file) ? 'data:image/png;base64,' + fs.readFileSync(file).toString('base64') : '';
    await p.evaluate(({ src, score, period, goals, time }) => {
      document.querySelector('#mock').src = src;
      window.mock.score.set(score); window.mock.lives.set(period); window.mock.stage.set(goals); window.mock.coins.set(time);
      // minutes and seconds: two dots between the first digit and the second, as a clock has them
      const seg = document.querySelector('#d-coins .seg');
      seg.querySelectorAll('circle').forEach((c) => c.remove());
      for (const y of [32, 68]) {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', String(68 + (100 - y) * 0.1)); c.setAttribute('cy', String(y)); c.setAttribute('r', '6.5');
        c.style.fill = 'rgb(255,184,74)';
        seg.appendChild(c);
      }
    }, { src, score, period, goals, time });
    await p.waitForTimeout(150);
    if (name === 'frame') {
      const box = await p.evaluate(() => { const r = document.querySelector('#view').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
      fs.writeFileSync(path.join(dir, 'frame.json'), JSON.stringify(box));
      await p.screenshot({ path: path.join(dir, 'frame-none.png') });
      for (const c of ['blue', 'yellow', 'green']) {
        await p.evaluate((k) => document.querySelector('.act.' + k).classList.add('down'), c);
        await p.waitForTimeout(150);
        await p.screenshot({ path: path.join(dir, `frame-${c}.png`) });
        await p.evaluate((k) => document.querySelector('.act.' + k).classList.remove('down'), c);
        await p.waitForTimeout(80);
      }
    } else await p.screenshot({ path: path.join(dir, `console-${name}.png`) });
  }
  await b.close();
})();
