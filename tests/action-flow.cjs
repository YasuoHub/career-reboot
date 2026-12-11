/* 本地完整流程：模拟支付接口，不发起真实扣款。使用系统 Chrome。
 * PLAYWRIGHT_MODULE 可指向已有 playwright 安装，QA_SCREENSHOT_DIR 可保存截图。 */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname, '..');
const order = 'CRB12345678901234567';
const token = Buffer.from(JSON.stringify({ exp: Date.now() + 86400000 })).toString('base64url') + '.test';
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const json = data => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)); };
  if (url.pathname === '/api/alipay/price') return json({ amount: '9.90' });
  if (url.pathname === '/api/alipay/create-order') return json({ amount: '9.90', outTradeNo: order, payUrl: `/?pay_return=1&out_trade_no=${order}` });
  if (url.pathname === '/api/alipay/verify') return json({ paid: true, amount: '9.90', token });
  if (url.pathname.startsWith('/api/')) { res.statusCode = 503; return json({ error: 'NOT_CONFIGURED' }); }
  const name = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
  if (!/^(index\.html|legal\.html|restore\.html|(js|css|avatars|guide)\/[^.][^?]*)$/.test(name) || name.includes('..')) { res.statusCode = 404; return res.end(); }
  const file = path.join(root, name);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', ({ '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.webp':'image/webp' })[path.extname(file)] || 'application/octet-stream');
  res.end(fs.readFileSync(file));
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, acceptDownloads: true, reducedMotion: 'reduce' });
    await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // Check real mobile layout metrics, including controls that overflow even when body clips them.
    async function mobileLayouts(screen) {
      for (const [width, height] of [[320,568], [360,640], [390,844], [430,932], [844,390]]) {
        await page.setViewportSize({ width, height });
        const problems = await page.evaluate(() => {
          const controls = [...document.querySelectorAll('.screen.active button, .screen.active input, .screen.active textarea, .unlock-card button, .modal:not(.hidden) button')];
          return controls.filter(el => el.getClientRects().length).flatMap(el => {
            const r = el.getBoundingClientRect();
            const errors = [];
            if (r.left < -1 || r.right > innerWidth + 1) errors.push(`${el.id || el.className}: horizontal overflow`);
            if (el.matches('button') && r.height < 44) errors.push(`${el.id || el.className}: small touch target`);
            if (el.matches('textarea, input:not([type=checkbox]):not([type=file])') && parseFloat(getComputedStyle(el).fontSize) < 16) errors.push(`${el.id || el.name}: small input text`);
            return errors;
          });
        });
        assert.deepEqual(problems, [], `${screen} ${width}x${height}`);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${screen}: document overflow`);
      }
      await page.setViewportSize({ width:390, height:844 });
    }
    await page.goto(base + '/?utm_source=xiaohongshu');
    assert((await page.title()).includes('职业重启'));
    assert((await page.locator('#sc-cover').innerText()).includes('开始梳理'));
    await page.locator('#loader').waitFor({ state: 'detached' });
    await mobileLayouts('cover');
    await page.setViewportSize({width:320,height:568});
    assert(await page.locator('#btn-start').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), 'start fits the small phone first screen');
    await page.setViewportSize({width:390,height:844});
    if (process.env.QA_SCREENSHOT_DIR) {
      fs.mkdirSync(process.env.QA_SCREENSHOT_DIR, { recursive: true });
      await page.locator('#loader').waitFor({ state: 'detached' });
      await page.screenshot({ path: path.join(process.env.QA_SCREENSHOT_DIR, 'career-home-mobile.png') });
    }
    if (process.env.QA_SCREENSHOT_DIR) {
      await page.setViewportSize({width:320,height:740});
      await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'career-home-small.png')});
      await page.setViewportSize({width:1365,height:1000});
      await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'career-home-desktop.png')});
      await page.setViewportSize({width:390,height:844});
    }
    await page.locator('#btn-start').tap();
    if (process.env.QA_SCREENSHOT_DIR) {
      await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'career-quiz-mobile.png')});
    }
    const questions = await page.evaluate(() => window.RB_DATA.DIAGNOSTIC_QUESTIONS);
    const answers = {};
    for (const q of questions) {
      await page.waitForFunction(id => document.querySelector('.q-tag')?.textContent.includes('第 ' + (window.RB_DATA.DIAGNOSTIC_QUESTIONS.findIndex(q => q.id === id) + 1) + ' 问'), q.id);
      assert.equal(await page.evaluate(() => scrollY), 0, `${q.id}: new question starts at top`);
      await mobileLayouts(q.id);
      if (q.city) {
        await page.locator('#city-search').tap();
        await page.locator('#city-search').fill('杭州');
        await page.locator('[data-city="杭州"]').tap();
        if (process.env.QA_SCREENSHOT_DIR) await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'h5-city.png')});
        await page.locator('#btn-city').tap(); answers[q.id] = ['杭州'];
      } else if (q.multi) {
        const indexes = q.id === 'q13' ? [0, 8, 11] : q.id === 'q17' ? [0, 1, 2] : [q.opts.length - 1];
        for (const i of indexes) await page.locator('.opt-chip').nth(i).tap();
        if (q.id === 'q13') {
          await page.locator('#btn-prev-q').tap();
          await page.waitForFunction(() => document.querySelector('.q-opts .opt.sel'));
          assert.equal(await page.evaluate(() => scrollY), 0, 'back returns to the question heading');
          await page.locator('.q-opts .opt.sel').tap();
          await page.waitForFunction(() => document.querySelectorAll('.opt-chip[aria-pressed=true]').length === 3);
          assert.equal(await page.evaluate(() => scrollY), 0, 'multi-select draft survives back navigation');
        }
        await page.locator('.opt-chip').last().scrollIntoViewIfNeeded();
        assert(await page.locator('#btn-multi').evaluate(el => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
        }), 'multi confirmation remains reachable after scrolling');
        if (q.id === 'q13' && process.env.QA_SCREENSHOT_DIR) await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'h5-multi.png')});
        await page.locator('#btn-multi').tap(); answers[q.id] = indexes;
      } else {
        const i = ({ q1: 1, q7: 0, q10: 2, q11: 4, q12: 2, q14: 0, q16: 4 })[q.id] ?? 1;
        await page.locator('.q-opts .opt').nth(i).click(); answers[q.id] = i;
      }
    }
    await page.locator('#sc-result.active').waitFor();
    await mobileLayouts('results');
    if (process.env.QA_SCREENSHOT_DIR) {
      await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'career-results-mobile.png'),fullPage:true});
      await page.setViewportSize({width:1365,height:1000});
      await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'career-results-desktop.png'),fullPage:true});
      await page.setViewportSize({width:390,height:844});
    }
    let result = await page.evaluate(() => JSON.parse(localStorage.rb_last));
    assert(result.routes.length > 0);
    assert(result.routes.every(r => !r.job.req.phys && !['倒班','外勤'].includes(r.job.req.pat) && !r.job.req.cert.length));
    assert(new Set(result.routes.map(r => r.job.id)).size === result.routes.length);
    await page.locator('[data-select-job]').first().click();
    await mobileLayouts('experience');
    assert(await page.locator('[name=role]').evaluate(el => el.getBoundingClientRect().top < innerHeight), 'first experience field appears without passing sales cards');
    if (process.env.QA_SCREENSHOT_DIR) await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'h5-experience.png')});
    // A short viewport approximates the available space with a keyboard; OS keyboard behavior still needs a real device.
    await page.setViewportSize({width:390,height:420});
    await page.locator('[name=method]').tap();
    assert(await page.locator('[name=method]').evaluate(el => {
      const r = el.getBoundingClientRect();
      return document.activeElement === el && r.top >= 0 && r.bottom <= innerHeight;
    }), 'focused field is reachable in a short viewport');
    await page.setViewportSize({width:390,height:844});
    await page.locator('[name=role]').fill('三年售后客服');
    await page.locator('[name=task]').fill('处理投诉并整理常见问题 <img src=x onerror=alert(1)>');
    await page.locator('[name=method]').fill('按问题分类建表，每周整理 FAQ');
    await page.locator('[name=outcome]').fill('留下 FAQ 文档，可展示脱敏版本');
    await page.locator('[name=target]').fill('维护客户问题知识库');
    await page.locator('#experience-form button[type=submit]').click();
    await page.locator('#btn-unlock').waitFor();
    assert.equal(await page.locator('#action-preview img').count(), 0);
    if (process.env.QA_SCREENSHOT_DIR) await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'career-preview-mobile.png')});
    const previewText = await page.locator('.action-excerpt').innerText();
    assert(previewText.includes('每周整理 FAQ'));
    await page.reload();
    await page.locator('#cover-last').click();
    await page.locator('[data-select-job]').first().click();
    assert.equal(await page.locator('[name=method]').inputValue(), '按问题分类建表，每周整理 FAQ');
    await page.locator('#experience-form button[type=submit]').click();
    await page.locator('#btn-unlock').click();
    await mobileLayouts('checkout');
    await page.setViewportSize({width:320,height:480});
    await page.locator('#unlock-cancel').scrollIntoViewIfNeeded();
    assert(await page.locator('#unlock-cancel').evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    }), 'checkout cancel is reachable on a short screen');
    await page.locator('#unlock-cancel').tap();
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).overflowY), 'auto');
    await page.setViewportSize({width:390,height:844});
    await page.locator('#btn-unlock').tap();
    if (process.env.QA_SCREENSHOT_DIR) await page.screenshot({path:path.join(process.env.QA_SCREENSHOT_DIR,'career-payment-mobile.png')});
    await page.route('**/api/alipay/create-order', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"TEST_UNAVAILABLE"}' }));
    await page.locator('#unlock-pay').click();
    await page.waitForFunction(() => document.querySelector('#unlock-pay').textContent === '重试');
    assert.equal(await page.evaluate(() => localStorage.getItem('rb_unlock')), null);
    await page.unroute('**/api/alipay/create-order');
    await page.locator('#unlock-pay').click();
    await page.locator('#kit-resume').waitFor();
    await mobileLayouts('delivery');
    await page.locator('#kit-share').tap();
    await page.locator('#poster-close').waitFor();
    await mobileLayouts('share image');
    await page.setViewportSize({width:320,height:480});
    await page.locator('#poster-share').scrollIntoViewIfNeeded();
    await page.locator('#poster-close').tap();
    assert(await page.locator('#poster-modal').evaluate(el => el.classList.contains('hidden')), 'share can close after scrolling on a short phone');
    await page.setViewportSize({width:390,height:844});
    assert((await page.locator('#kit-resume').inputValue()).includes('每周整理 FAQ'));
    assert.equal(await page.locator('[data-task]').count(), 7);
    await page.locator('#kit-resume').fill('我核实过的经历草稿');
    await page.locator('[data-task="0"]').check();
    await page.locator('[data-feedback=used]').click();
    const downloadWait = page.waitForEvent('download');
    await page.locator('#kit-export').click();
    const download = await downloadWait;
    assert(fs.readFileSync(await download.path(), 'utf8').includes('我核实过的经历草稿'));
    result = await page.evaluate(() => JSON.parse(localStorage.rb_last));
    assert.deepEqual(result.action.completed, [0]);
    assert.equal(result.action.feedback, 'used');
    let events = await page.evaluate(() => window.dataLayer.filter(x => x.event));
    assert.equal(events.filter(x => x.event === 'pay_success').length, 1);
    assert.equal(events.find(x => x.event === 'pay_success').source, 'xiaohongshu');
    assert(!JSON.stringify(events).includes('FAQ'));
    assert((await page.locator('#report-body').innerText()).includes(order));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.QA_SCREENSHOT_DIR) {
      fs.mkdirSync(process.env.QA_SCREENSHOT_DIR, { recursive: true });
      await page.waitForFunction(() => !document.querySelector('#toast').classList.contains('show'));
      await page.screenshot({ path: path.join(process.env.QA_SCREENSHOT_DIR, 'action-mobile.png') });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.screenshot({ path: path.join(process.env.QA_SCREENSHOT_DIR, 'action-desktop.png') });
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto(`${base}/?pay_return=1&out_trade_no=${order}`);
    await page.locator('#kit-resume').waitFor();
    assert.equal(await page.locator('#kit-resume').inputValue(), '我核实过的经历草稿');
    events = await page.evaluate(() => window.dataLayer.filter(x => x.event === 'pay_success'));
    assert.equal(events.length, 0, 'repeat verification must not count a second purchase in this browser');

    // Cross-browser import carries no purchase entitlement, but restores entered experience.
    const backupWait = page.waitForEvent('download');
    await page.locator('#kit-backup').click();
    const backupFile = await backupWait;
    const backup = JSON.parse(fs.readFileSync(await backupFile.path(), 'utf8'));
    assert(!JSON.stringify(backup).includes(token));
    const clean = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await clean.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    const other = await clean.newPage(); other.on('pageerror', e => errors.push(e.message));
    await other.goto(base);
    await other.locator('#import-draft-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await other.locator('#sc-preview.active').waitFor();
    assert.equal(await other.locator('[name=method]').inputValue(), '按问题分类建表，每周整理 FAQ');
    assert.equal(await other.evaluate(() => localStorage.getItem('rb_unlock')), null);
    await other.locator('#experience-form button[type=submit]').click();
    assert((await other.locator('#btn-unlock').innerText()).includes('购买'));
    // WeChat must offer a private backup rather than putting experience in its link.
    const wechat = await browser.newContext({ userAgent: 'Mozilla/5.0 MicroMessenger/8.0', viewport: { width: 390, height: 844 } });
    await wechat.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    const wx = await wechat.newPage(); wx.on('pageerror', e => errors.push(e.message));
    await wx.goto(base);
    await wx.locator('#import-draft-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await wx.locator('#experience-form button[type=submit]').click();
    await wx.locator('#btn-unlock').click();
    await wx.locator('#wx-backup').waitFor();
    assert.equal(await wx.locator('#unlock-pay').count(), 0);
    assert(!wx.url().includes('FAQ'));
    // Unfulfillable constraints produce an empty state, never relaxing the constraints.
    const impossible = structuredClone(backup); impossible.action = null;
    impossible.answers.q10 = 0; impossible.answers.q7 = 3; impossible.answers.q17 = [0,1,2,3];
    await other.goto(base);
    await other.locator('#import-draft-input').setInputFiles({ name: 'empty.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(impossible)) });
    await other.locator('#sc-result.active').waitFor();
    const emptyResult = await other.evaluate(() => JSON.parse(localStorage.rb_last));
    assert(emptyResult.routes.every(r => r.job.salRange[0] >= 12 && r.job.req.edu <= 1 && !r.job.req.phys));
    if (!emptyResult.routes.length) assert((await other.locator('#res-body').innerText()).includes('暂时没有'));
    // Malformed input does not overwrite a valid local result.
    await other.goto(base);
    await other.locator('#import-draft-input').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1,"answers":{}}') });
    await other.waitForFunction(() => document.querySelector('#toast').textContent.includes('备份'));
    assert.deepEqual(await other.evaluate(() => JSON.parse(localStorage.rb_last)), emptyResult);

    // Legacy paid results continue to render without action fields or new answer fields.
    const legacy = structuredClone(result); delete legacy.action; delete legacy.answers; delete legacy.version;
    await page.evaluate(({ legacy, token }) => { localStorage.rb_last = JSON.stringify(legacy); localStorage.rb_unlock = JSON.stringify({ token, exp: Date.now() + 86400000, via: 'pay' }); }, { legacy, token });
    await page.goto(base); await page.locator('#cover-last').click(); await page.locator('#btn-legacy-report').click();
    await page.locator('#sc-report.active').waitFor();
    assert((await page.locator('#report-body').innerText()).includes('原有报告权益已保留'));
    await page.goto(base);
    await page.locator('#import-draft-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await page.locator('#sc-preview.active').waitFor();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.rb_legacy_last).archetype), legacy.archetype);
    await page.locator('#experience-form button[type=submit]').click();
    await page.locator('#btn-unlock').click();
    await page.locator('#kit-resume').waitFor();
    await page.locator('.legacy-report > summary').click();
    assert((await page.locator('.legacy-report').innerText()).includes(legacy.arc.cn));
    await mobileLayouts('legacy appendix');
    for (const url of ['/restore.html', '/legal.html', '/guide/index.html']) {
      await page.goto(base + url);
      await page.setViewportSize({width:320,height:568});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${url}: mobile overflow`);
    }
    assert.deepEqual(errors, []);
    console.log('PASS: real quiz, strict constraints, preview, injection escaping, mocked checkout/return, editable delivery, checklist, feedback, export, reload, deduplicated purchase, cross-browser import, malformed backup, legacy entitlement, responsive rendering; no page errors.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
