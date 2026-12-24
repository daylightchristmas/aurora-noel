// 纯享版链接（mode=view）专用验收：编辑者生成 → 客户打开只见树与祝福、只能互动
// 运行方式见 tests/README.md（需先启动本地静态服务器或设置 BASE_URL 指向线上地址）
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8137/index.html';
const CHROME = process.env.CHROME_PATH || path.join(process.env.LOCALAPPDATA || '', 'ms-playwright/chromium-1254/chrome-win64/chrome.exe');
const FIX = path.resolve(__dirname, 'fixtures');
const OUT = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.resolve(__dirname, '../screenshots');
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, cond, detail = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };

// 音频探针：在页面里包住 AudioContext 并在输出端挂一个 AnalyserNode，
// 用来验证“真的有声音输出”，而不只是 bgmPlaying 标志为 true（曾因默认音量为 0 全程静音）。
function audioProbeInit() {
  const RealAC = window.AudioContext || window.webkitAudioContext;
  if (!RealAC) return;
  class ProbeAC extends RealAC { constructor(...a) { super(...a); window.__probeCtx = this; } }
  window.AudioContext = ProbeAC;
  const origConnect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = origConnect.call(this, dest, ...rest);
    try {
      if (window.__probeCtx && dest === window.__probeCtx.destination) {
        if (!window.__audioTap) { window.__audioTap = window.__probeCtx.createAnalyser(); window.__audioTap.fftSize = 2048; }
        if (this !== window.__audioTap) origConnect.call(this, window.__audioTap);
      }
    } catch (e) { /* ignore */ }
    return r;
  };
}

async function measureAudio(page, ms = 1500) {
  return page.evaluate(async (ms) => {
    const ctx = window.__probeCtx;
    const tap = window.__audioTap;
    if (!ctx || !tap) return { state: 'no-ctx', rms: 0, peak: 0 };
    const buf = new Float32Array(tap.fftSize);
    let peak = 0, sum = 0, n = 0;
    const t0 = performance.now();
    await new Promise((res) => {
      const id = setInterval(() => {
        tap.getFloatTimeDomainData(buf);
        for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > peak) peak = v; sum += v * v; n++; }
        if (performance.now() - t0 > ms) { clearInterval(id); res(); }
      }, 40);
    });
    return { state: ctx.state, rms: Number(Math.sqrt(sum / Math.max(1, n)).toFixed(4)), peak: Number(peak.toFixed(4)) };
  }, ms);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--no-proxy-server'],
  });

  // ---------- 编辑者：定制 + 上传照片 + 生成纯享链接 ----------
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  const st0 = await page.evaluate(() => window.__AURORA__.getState());
  check('E1 普通版默认不是纯享模式', st0.pure === false && st0.mode === 'edit', JSON.stringify({ pure: st0.pure, mode: st0.mode }));
  const vol0 = await page.evaluate(() => ({ slider: document.getElementById('rangeVolume').value, saved: localStorage.getItem('aurora.volume') }));
  check('E14 首次打开默认音量不是 0（避免内置旋律 / 背景音乐全局静音）', Number(vol0.slider) > 0 && vol0.saved === null, JSON.stringify(vol0));

  // 上照片
  await page.setInputFiles('#inputPhoto', [path.join(FIX, 'photo1.jpg'), path.join(FIX, 'photo2.jpg')]);
  await page.waitForFunction(() => window.__AURORA__.getState().photos === 2, null, { timeout: 20000 });
  check('E2 编辑者上传 2 张照片', true);

  // 改主题、祝福、字体
  await page.click('#btnSettings');
  await page.waitForSelector('#panel.open');
  await page.fill('#inputLine1', '圣诞快乐，阿聪');
  await page.fill('#inputTo', 'Elena');
  await page.click('.theme-chip[data-theme="rose"]');
  await page.selectOption('#selectFont', 'kai');
  // 纯享链接背景音乐：选内置旋律「壁炉圆舞」（点击即试听）
  await page.click('.bgm-chip[data-bgm="waltz"]');
  await page.waitForFunction(() => window.__AURORA__.getState().bgm === 'waltz', null, { timeout: 8000 });
  await page.waitForFunction(() => window.__AURORA__.getState().bgmPlaying === true, null, { timeout: 8000 }).catch(() => {});
  const eBgm = await page.evaluate(() => ({ bgm: window.__AURORA__.getState().bgm, playing: window.__AURORA__.getState().bgmPlaying }));
  check('E9 编辑者选择内置旋律「壁炉圆舞」并可试听', eBgm.bgm === 'waltz' && eBgm.playing === true, JSON.stringify(eBgm));
  await page.click('#btnBgmPlay');
  await page.waitForTimeout(350);
  check('E10 再点内置旋律按钮可暂停试听', (await page.evaluate(() => window.__AURORA__.getState().bgmPlaying)) === false);
  await page.click('#btnPanelClose');
  await page.waitForFunction(() => !document.getElementById('panel').classList.contains('open'));

  // 打开分享弹层
  await page.click('#btnShare');
  await page.waitForFunction(() => !document.getElementById('shareModal').hidden, null, { timeout: 15000 });
  const pureUrl = await page.inputValue('#pureUrl');
  const editUrl = await page.inputValue('#shareUrl');
  const pureMeta = await page.locator('#pureMeta').innerText();
  const noteText = await page.locator('#shareModal .modal-note').innerText();
  await page.waitForTimeout(450); // 等弹层淡入动画结束再截图
  await page.screenshot({ path: path.join(OUT, '26-pure-share-modal.png') });
  const hash = pureUrl.slice(pureUrl.indexOf('#') + 1);
  check('E3 纯享链接带 mode=view 且含 2 张照片', /(^|&)mode=view(&|$)/.test(hash) && /(^|&)ph=/.test(hash), `len=${pureUrl.length}`);
  check('E4 纯享链接还原定制内容（主题/祝福/字体/收件人）', hash.includes('theme=rose') && hash.includes('font=kai') && decodeURIComponent(hash).includes('圣诞快乐，阿聪') && hash.includes('to=Elena'), pureMeta);
  check('E5 编辑版链接不带 mode/ph（保持原行为）', editUrl.includes('#v=1&theme=rose') && !editUrl.includes('mode=') && !editUrl.includes('ph='), `editLen=${editUrl.length}`);
  check('E6 弹层仍明确说明照片/音乐不同步', noteText.includes('不会') && noteText.includes('随分享链接同步'));
  check('E7 纯享链接长度在预算内', pureUrl.length <= 46000, `${pureUrl.length} chars`);
  check('E11 纯享链接携带内置旋律 id（bgm=waltz）', /(^|&)bgm=waltz(&|$)/.test(hash), hash.slice(0, 120));
  check('E12 弹层注明纯享版含内置旋律「壁炉圆舞」', pureMeta.includes('壁炉圆舞'), pureMeta);
  check('E13 编辑版链接同样携带 bgm=waltz，但不带 mode/ph', editUrl.includes('bgm=waltz') && !editUrl.includes('mode=') && !editUrl.includes('ph='), '');

  // ---------- 客户：打开纯享链接 ----------
  const cctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const cp = await cctx.newPage();
  const cerrs = [];
  cp.on('pageerror', (e) => cerrs.push(String(e)));
  cp.on('console', (m) => { if (m.type() === 'error') cerrs.push(m.text()); });
  console.log('PURE_URL_LEN', pureUrl.length);
  await cp.addInitScript(audioProbeInit);
  await cp.goto(pureUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  try {
    await cp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  } catch (e) {
    console.log('CUSTOMER NOT READY title=', await cp.title(), 'errs=', cerrs.slice(0, 5), 'boot=', await cp.evaluate(() => ({ boot: window.__AURORA_BOOT__, st: document.getElementById('loaderStatus') && document.getElementById('loaderStatus').textContent, hashLen: location.hash.length })));
    throw e;
  }
  const cs = await cp.evaluate(() => window.__AURORA__.getState());
  check('C1 纯享模式识别 + 内容还原', cs.pure === true && cs.mode === 'view' && cs.theme === 'rose' && cs.line1 === '圣诞快乐，阿聪' && cs.to === 'Elena' && cs.font === 'kai', JSON.stringify({ theme: cs.theme, line1: cs.line1, to: cs.to, font: cs.font, photos: cs.photos }));

  await cp.waitForFunction(() => window.__AURORA__.getState().photos === 2, null, { timeout: 20000 }).catch(() => {});
  check('C2 纯享链接里的 2 张照片已挂上树', (await cp.evaluate(() => window.__AURORA__.getState().photos)) === 2);
  const cPureMusic0 = await cp.evaluate(() => { const b = document.getElementById('pureMusic'); return { bgm: window.__AURORA__.getState().bgm, playing: window.__AURORA__.getState().bgmPlaying, hidden: b.hidden, label: document.getElementById('pureMusicLabel').textContent, shown: b.checkVisibility ? b.checkVisibility({ checkVisibilityCSS: true }) : b.getClientRects().length > 0 }; });
  check('C15 纯享模式还原内置旋律且未触碰前不自动出声（避免被浏览器拦截）', cPureMusic0.bgm === 'waltz' && cPureMusic0.playing === false && cPureMusic0.hidden === false && cPureMusic0.shown === true && cPureMusic0.label === '开启音乐', JSON.stringify(cPureMusic0));

  await cp.waitForTimeout(2200);
  await cp.screenshot({ path: path.join(OUT, '27-pure-customer-desktop.png') });

  // UI 隐藏检查
  const vis = await cp.evaluate(() => {
    const disp = (sel) => { const el = document.querySelector(sel); if (!el) return 'missing'; const shown = el.checkVisibility ? el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true }) : (el.getClientRects().length > 0); return shown ? 'visible' : 'hidden'; };
    return { topbar: disp('.topbar'), hint: disp('.hint-bar'), gesture: disp('.gesture-zone'), panel: disp('#panel'), shareBtn: disp('#btnShare'), saveBtn: disp('#btnSave'), musicBtn: disp('#btnMusic'), settingsBtn: disp('#btnSettings'), scatter: disp('#btnScatter'), greet: disp('#greeting'), toast: disp('#toast') };
  });
  check('C3 顶栏/设置/分享/存图/手势/提示条全部隐藏', ['topbar', 'hint', 'gesture', 'panel', 'shareBtn', 'saveBtn', 'musicBtn', 'settingsBtn'].every((k) => vis[k] === 'hidden'), JSON.stringify(vis));
  check('C4 保留圣诞树、祝福与底部聚散按钮', vis.scatter !== 'hidden' && vis.greet !== 'hidden');

  // 交互：按钮散开
  await cp.click('#btnScatter');
  await cp.waitForFunction(() => window.__AURORA__.getState().scatterTarget === 1, null, { timeout: 10000 });
  await cp.waitForTimeout(2500);
  await cp.screenshot({ path: path.join(OUT, '28-pure-customer-scattered.png') });
  check('C5 客户可点击按钮让粒子散开', true);
  await cp.waitForFunction(() => window.__AURORA__.getState().bgmPlaying === true, null, { timeout: 8000 }).catch(() => {});
  const cBgmOn = await cp.evaluate(() => ({ playing: window.__AURORA__.getState().bgmPlaying, label: document.getElementById('pureMusicLabel').textContent, cls: document.getElementById('pureMusic').className }));
  check('C16 客户首次触碰画面后内置旋律自动响起', cBgmOn.playing === true && cBgmOn.label === '暂停音乐' && /playing/.test(cBgmOn.cls), JSON.stringify(cBgmOn));
  const cAudio = await measureAudio(cp, 1600);
  check('C20 客户触碰后音频总线确有输出（AudioContext 运行中且 RMS>0.005）', cAudio.state === 'running' && cAudio.rms > 0.005, JSON.stringify(cAudio));
  await cp.click('#pureMusic');
  await cp.waitForTimeout(500);
  const cBgmOff = await cp.evaluate(() => ({ playing: window.__AURORA__.getState().bgmPlaying, label: document.getElementById('pureMusicLabel').textContent, scatterTarget: window.__AURORA__.getState().scatterTarget }));
  check('C17 点击右下角音符可暂停音乐且不影响树的散开状态', cBgmOff.playing === false && cBgmOff.label === '开启音乐' && cBgmOff.scatterTarget === 1, JSON.stringify(cBgmOff));
  await cp.click('#pureMusic');
  await cp.waitForFunction(() => window.__AURORA__.getState().bgmPlaying === true, null, { timeout: 8000 }).catch(() => {});
  check('C18 再次点击音符可继续播放', (await cp.evaluate(() => window.__AURORA__.getState().bgmPlaying)) === true);
  await cp.screenshot({ path: path.join(OUT, '30-pure-customer-music.png') });
  // 焦点若还在音符按钮上，空格会按原生语义激活该按钮；先移开焦点再测空格聚散
  await cp.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await cp.keyboard.press('Space');
  await cp.waitForFunction(() => window.__AURORA__.getState().scatterTarget === 0, null, { timeout: 10000 });
  check('C6 空格键可让粒子聚合回树', true);

  // 拖拽旋转
  const th0 = await cp.evaluate(() => window.__AURORA__.getState().view.theta);
  await cp.mouse.move(720, 470); await cp.mouse.down(); await cp.mouse.move(900, 470, { steps: 8 }); await cp.mouse.up();
  await cp.waitForTimeout(600);
  const th1 = await cp.evaluate(() => window.__AURORA__.getState().view.theta);
  check('C7 客户可拖拽旋转视角', Math.abs(th1 - th0) > 0.05, `theta ${th0} → ${th1}`);

  // 快捷键无效化
  const before = await cp.evaluate(() => ({ theme: window.__AURORA__.getState().theme, panel: document.getElementById('panel').className, hash: location.hash.length, modal: document.getElementById('shareModal').hidden }));
  await cp.keyboard.press('g');
  await cp.keyboard.press('2');
  await cp.keyboard.press('h');
  await cp.keyboard.press('s');
  await cp.keyboard.press('Escape');
  await cp.waitForTimeout(900);
  const after = await cp.evaluate(() => ({ theme: window.__AURORA__.getState().theme, panelOpen: document.getElementById('panel').classList.contains('open'), hashLen: location.hash.length, modalHidden: document.getElementById('shareModal').hidden, gestureOn: window.__AURORA__.getState().gestureOn, bodyClass: document.body.className }));
  check('C8 G/2/H/S/Esc 在纯享模式下全部无效', after.theme === before.theme && !after.panelOpen && after.modalHidden && !after.gestureOn && !/ui-hidden/.test(after.bodyClass), JSON.stringify(after));
  check('C9 纯享模式保留 hash（不清理地址栏，可刷新还原）', after.hashLen === before.hash && after.hashLen > 100, `hashLen=${after.hashLen}`);

  // 直接尝试调用编辑入口（模拟控制台/绕过 UI）
  const bypass = await cp.evaluate(() => { const b = document.getElementById('btnShare'); b.click(); document.getElementById('panel').classList.add('open'); return { modalHidden: document.getElementById('shareModal').hidden }; });
  await cp.waitForTimeout(300);
  const openNow = await cp.evaluate(() => ({ shareModalHidden: document.getElementById('shareModal').hidden, panelDisplay: getComputedStyle(document.getElementById('panel')).display }));
  check('C10 即使强行触发分享/面板也被纯享样式与逻辑拦截', openNow.shareModalHidden && openNow.panelDisplay === 'none', JSON.stringify(openNow));

  // 刷新后仍还原
  await cp.reload({ waitUntil: 'domcontentloaded' });
  await cp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  await cp.waitForFunction(() => window.__AURORA__.getState().photos === 2, null, { timeout: 20000 }).catch(() => {});
  const rs = await cp.evaluate(() => window.__AURORA__.getState());
  check('C11 刷新/重新打开纯享链接仍完整还原', rs.pure && rs.theme === 'rose' && rs.line1 === '圣诞快乐，阿聪' && rs.photos === 2, JSON.stringify({ pure: rs.pure, theme: rs.theme, photos: rs.photos }));

  // 客户本机 localStorage 未被写入配置
  const polluted = await cp.evaluate(() => localStorage.getItem('aurora.config'));
  check('C12 纯享模式不改写客户本机配置', polluted === null, String(polluted).slice(0, 40));

  await cctx.close();

  // ---------- 移动端纯享 ----------
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  await mp.goto(pureUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 150000 });
  await mp.waitForTimeout(3500);
  await mp.screenshot({ path: path.join(OUT, '29-pure-customer-mobile.png') });
  const ms = await mp.evaluate(() => ({ pure: window.__AURORA__.getState().pure, sw: document.documentElement.scrollWidth, iw: window.innerWidth, topbar: getComputedStyle(document.querySelector('.topbar')).display, scatter: getComputedStyle(document.getElementById('btnScatter')).display, greet: document.getElementById('line1').textContent }));
  check('C13 移动端纯享：无顶栏、无溢出、按钮可见、文字还原', ms.pure && ms.sw <= ms.iw && ms.topbar === 'none' && ms.scatter !== 'none' && ms.greet === '圣诞快乐，阿聪', JSON.stringify(ms));
  const mMusic = await mp.evaluate(() => { const b = document.getElementById('pureMusic'); const r = b.getBoundingClientRect(); const s = document.getElementById('btnScatter').getBoundingClientRect(); return { bgm: window.__AURORA__.getState().bgm, shown: b.checkVisibility ? b.checkVisibility({ checkVisibilityCSS: true }) : r.width > 0, overlap: !(r.right <= s.left || r.left >= s.right || r.bottom <= s.top || r.top >= s.bottom), inView: r.right <= window.innerWidth + 1 && r.left >= -1, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }; });
  check('C19 移动端纯享也显示音符按钮且不与散开按钮重叠', mMusic.bgm === 'waltz' && mMusic.shown && !mMusic.overlap && mMusic.inView, JSON.stringify(mMusic));

  check('C14 纯享页面全程无 JS 报错', cerrs.length === 0, cerrs.slice(0, 2).join(' | '));
  check('E8 编辑页面全程无 JS 报错', errs.length === 0, errs.slice(0, 2).join(' | '));

  await browser.close();
  const passed = results.filter((r) => r.pass).length;
  console.log(`\nSUMMARY ${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 2);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
