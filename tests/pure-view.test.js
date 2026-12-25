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
// 软件渲染下开场「由散开聚成树」的动画帧率偏低，测照片不透明度前先等聚合完成（照片在散开态会淡出）
const waitGathered = async (pg, timeout = 20000) => {
  // 页面默认停在 LOGO 散开界面（不自动聚成树）：需要树形态的用例先点一次按钮聚合
  const t = await pg.evaluate(() => window.__AURORA__ && window.__AURORA__.getState() && window.__AURORA__.getState().scatterTarget).catch(() => null);
  if (t === 1) await pg.click('#btnScatter').catch(() => {});
  await pg.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().scatter < 0.03, null, { timeout }).catch(() => {});
  await pg.waitForTimeout(350);
};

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
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--no-proxy-server',
      '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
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
  const brand0 = await page.evaluate(() => {
    const img = document.querySelector('.brand-mark img');
    const wrap = document.querySelector('.brand-mark');
    const cs = wrap ? getComputedStyle(wrap) : null;
    return {
      logo: !!(img && img.complete && img.naturalWidth > 0),
      nw: img ? img.naturalWidth : 0, nh: img ? img.naturalHeight : 0,
      alt: img ? img.alt : '',
      bg: cs ? cs.backgroundColor : '',
      bgImg: cs ? cs.backgroundImage : '',
      h: wrap ? Math.round(wrap.getBoundingClientRect().height) : 0,
      w: wrap ? Math.round(wrap.getBoundingClientRect().width) : 0,
      title: document.title,
      fallback: wrap ? wrap.classList.contains('logo-fallback') : true,
      hasOldTile: !!document.querySelector('.brand-mark.logo-fallback'),
    };
  });
  check('E15 左上角为 Daylight 横版透明底 logo（无白底块、比例约 3.8:1）且图片正常加载',
    brand0.logo && brand0.nw === 859 && brand0.nh === 226 && /Daylight/.test(brand0.alt) && brand0.bg === 'rgba(0, 0, 0, 0)' && brand0.bgImg === 'none' && brand0.h >= 36 && brand0.h <= 48 && brand0.w > brand0.h * 3 && !brand0.fallback && /Daylight Furniture/.test(brand0.title),
    JSON.stringify(brand0));

  const defTo = await page.evaluate(() => ({ to: document.getElementById('inputTo').value, eyebrow: document.getElementById('eyebrowText').textContent }));
  check('E15b 可编辑版默认收礼对象为 Daylight（眉题 FOR DAYLIGHT，不再是 FOR MAY）', defTo.to === 'Daylight' && defTo.eyebrow === 'FOR DAYLIGHT · CHRISTMAS 2026', JSON.stringify(defTo));

  // 旧默认 May 的本机缓存（祝福未改）自动迁移为 Daylight
  await page.evaluate(() => localStorage.setItem('aurora.config', JSON.stringify({ theme: 'aurora', line1: '愿你的每一个冬夜', line2: '都有极光落在窗前', to: 'May', font: 'serif', fontSize: 50, color: '#eef8ff', bgm: 'snowfall', lang: 'en' })));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  const mig = await page.evaluate(() => ({ to: document.getElementById('inputTo').value, eyebrow: document.getElementById('eyebrowText').textContent, savedTo: JSON.parse(localStorage.getItem('aurora.config') || '{}').to }));
  check('E15c 本机缓存里若仍是旧默认 May（祝福未改）会自动迁移为 Daylight', mig.to === 'Daylight' && mig.eyebrow === 'FOR DAYLIGHT · CHRISTMAS 2026' && mig.savedTo === 'Daylight', JSON.stringify(mig));

  // 上照片
  await page.setInputFiles('#inputPhoto', [path.join(FIX, 'photo1.jpg'), path.join(FIX, 'photo2.jpg')]);
  await page.waitForFunction(() => window.__AURORA__.getState().photos === 2, null, { timeout: 20000 });
  check('E2 编辑者上传 2 张照片', true);
  await page.waitForFunction(() => window.__AURORA__.photoInfo().length === 2, null, { timeout: 10000 });
  await waitGathered(page);
  const p2 = await page.evaluate(() => window.__AURORA__.photoInfo());
  const angDiff2 = Math.abs(Math.atan2(Math.sin(p2[1].angle - p2[0].angle), Math.cos(p2[1].angle - p2[0].angle)));
  check('E19 2 张照片均匀分布在树的两面（夹角约 180°、高度错开、都有可见度）',
    p2.length === 2 && Math.abs(angDiff2 - Math.PI) < 0.05 && p2[0].t !== p2[1].t && p2.every((q) => q.visible && q.opacity >= 0.45) && p2.some((q) => q.facing > 0.6) && p2.some((q) => q.facing < -0.6),
    JSON.stringify({ angDiff2: +angDiff2.toFixed(3), info: p2 }));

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
  const langChips0 = await page.evaluate(() => ({ count: document.querySelectorAll('#langChips .bgm-chip').length, active: (document.querySelector('#langChips .bgm-chip.active') || {}).dataset ? document.querySelector('#langChips .bgm-chip.active').dataset.lang : null }));
  check('E16 面板提供 15 种纯享页默认语言且默认选中 English', langChips0.count === 15 && langChips0.active === 'en', JSON.stringify(langChips0));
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
  check('E4 纯享链接还原定制内容（主题/字体/收件人原样，中文祝福用 * 紧凑编码比 URL 编码省一半）', hash.startsWith('theme=rose&') && hash.includes('font=kai') && /(^|&)l1=\*[A-Za-z0-9_-]+(&|$)/.test(hash) && /(^|&)l2=\*[A-Za-z0-9_-]+(&|$)/.test(hash) && /(^|&)to=Elena(&|$)/.test(hash), `${pureMeta} · head=${hash.slice(0, 48)}`);
  check('E5 编辑版链接不带 mode/ph，且只写非默认字段（不写 v=1 / 默认主题 / 默认字号颜色）', editUrl.includes('#theme=rose&') && /[#&]to=Elena(&|$)/.test(editUrl) && /[#&]font=kai(&|$)/.test(editUrl) && !editUrl.includes('mode=') && !editUrl.includes('ph=') && !/[#&]v=1/.test(editUrl) && !editUrl.includes('size=50') && !editUrl.includes('color='), `editLen=${editUrl.length} · head=${editUrl.slice(editUrl.indexOf('#'), editUrl.indexOf('#') + 56)}`);
  check('E6 弹层仍明确说明照片/音乐不同步', noteText.includes('不会') && noteText.includes('随分享链接同步'));
  check('E7 纯享链接压缩到 8,000 字符预算内', pureUrl.length <= 8000 && pureUrl.slice(0, pureUrl.indexOf('#')).endsWith('/'), `${pureUrl.length} chars · base=${pureUrl.split('#')[0]}`);
  check('E11 纯享链接携带内置旋律 id（bgm=waltz）', /(^|&)bgm=waltz(&|$)/.test(hash), hash.slice(0, 120));
  check('E12 弹层注明纯享版含内置旋律「壁炉圆舞」', pureMeta.includes('壁炉圆舞'), pureMeta);
  check('E13 编辑版链接同样携带 bgm=waltz，但不带 mode/ph', editUrl.includes('bgm=waltz') && !editUrl.includes('mode=') && !editUrl.includes('ph='), '');
  check('E17 默认 English 时链接不写 lang 参数（旧链接同样默认英语）', !/[#&]lang=/.test(hash), '');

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
  check('C15 纯享模式还原内置旋律且未触碰前不自动出声（避免被浏览器拦截）', cPureMusic0.bgm === 'waltz' && cPureMusic0.playing === false && cPureMusic0.hidden === false && cPureMusic0.shown === true && cPureMusic0.label === 'Play Music', JSON.stringify(cPureMusic0));

  await cp.waitForTimeout(2200);
  await cp.screenshot({ path: path.join(OUT, '27-pure-customer-desktop.png') });
  const cDefaultUi = await cp.evaluate(() => ({
    label: document.getElementById('scatterLabel').textContent,
    music: document.getElementById('pureMusicLabel').textContent,
    lang: window.__AURORA__.getState().lang,
    htmlLang: document.documentElement.lang,
    langBtn: document.getElementById('pureLangLabel').textContent,
    langShown: (() => { const w = document.getElementById('pureLangWrap'); return !!w && !w.hidden && (w.checkVisibility ? w.checkVisibility({ checkVisibilityCSS: true }) : w.getClientRects().length > 0); })(),
  }));
  check('C21 纯享页默认英语：散开按钮 / 音乐按钮为英文，左下角显示语言按钮', cDefaultUi.label === 'Scatter the Lights' && cDefaultUi.music === 'Play Music' && cDefaultUi.lang === 'en' && cDefaultUi.langBtn === 'EN' && cDefaultUi.langShown, JSON.stringify(cDefaultUi));

  // UI 隐藏检查（纯享模式只保留 3D 场景 + 左上角 LOGO + 右上角音乐/手势 + 聚散 + 语言 + 照片预览）
  const vis = await cp.evaluate(() => {
    const disp = (sel) => { const el = document.querySelector(sel); if (!el) return 'missing'; const shown = el.checkVisibility ? el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true }) : (el.getClientRects().length > 0); return shown ? 'visible' : 'hidden'; };
    const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const hit = (a, b) => !!(a && b) && !(a.r <= b.l || a.l >= b.r || a.b <= b.t || a.t >= b.b);
    const brand = rect('#pureBrand'), tools = rect('#pureTools'), music = rect('#pureMusic'), gesture = rect('#pureGesture'), lang = rect('#pureLangWrap'), scatter = rect('#btnScatter'), greet = rect('#greeting'), card = rect('#gestureCard');
    const img = document.querySelector('#pureBrand img');
    return {
      topbar: disp('.topbar'), hint: disp('.hint-bar'), card: disp('#gestureCard'), editGestureBtn: disp('#btnGesture'), pureGesture: disp('#pureGesture'), lightbox: disp('#photoLightbox'), panel: disp('#panel'), shareBtn: disp('#btnShare'), saveBtn: disp('#btnSave'), musicBtn: disp('#btnMusic'), settingsBtn: disp('#btnSettings'), scatter: disp('#btnScatter'), greet: disp('#greeting'), toast: disp('#toast'),
      brand: disp('#pureBrand'), tools: disp('#pureTools'), pureMusic: disp('#pureMusic'), pureLang: disp('#pureLangWrap'),
      img: img ? { ok: img.complete && img.naturalWidth === 859 && img.naturalHeight === 226, alt: img.alt, src: (img.getAttribute('src') || '') } : null,
      r: { brand, tools, music, gesture, lang, scatter, greet, card },
      overlap: { toolsGreet: hit(tools, greet), brandGreet: hit(brand, greet), musicGesture: hit(music, gesture), toolsScatter: hit(tools, scatter), brandTools: hit(brand, tools) },
      vw: window.innerWidth, vh: window.innerHeight,
    };
  });
  check('C3 顶栏/设置/分享/存图/编辑手势/提示条全部隐藏；纯享页 LOGO、音乐、手势按钮可见，手势预览卡与照片预览默认隐藏',
    ['topbar', 'hint', 'editGestureBtn', 'panel', 'shareBtn', 'saveBtn', 'musicBtn', 'settingsBtn'].every((k) => vis[k] === 'hidden') && vis.pureGesture === 'visible' && vis.pureMusic === 'visible' && vis.brand === 'visible' && vis.tools === 'visible' && vis.card === 'hidden' && vis.lightbox === 'hidden', JSON.stringify({ ...vis, r: undefined, img: undefined }));
  check('C4 保留圣诞树、祝福、底部聚散按钮与语言按钮', vis.scatter !== 'hidden' && vis.greet !== 'hidden' && vis.pureLang === 'visible');
  const rB = vis.r.brand, rT = vis.r.tools, rM = vis.r.music, rG = vis.r.gesture;
  check('C43 纯享页左上角显示 Daylight 横版透明 LOGO（859×226 加载成功、位于左上角且在祝福上方，不挡树）',
    !!vis.img && vis.img.ok && /Daylight/.test(vis.img.alt) && rB.l < 60 && rB.t < 60 && rB.b <= vis.r.greet.t + 1 && rB.w > rB.h * 3 && rB.h >= 30 && rB.h <= 48 && !vis.overlap.brandGreet, JSON.stringify({ img: vis.img, rB, greetTop: Math.round(vis.r.greet.t) }));
  check('C44 音乐静音与手势按钮移到右上角（两个 44px 圆形图标钮，在祝福上方，不压圣诞树 / 不压聚散与语言按钮）',
    rT.r >= vis.vw - 60 && rT.t < 60 && rT.b <= vis.r.greet.t + 1 && rT.r <= vis.vw + 1
    && Math.abs(rM.w - 44) < 1 && Math.abs(rM.h - 44) < 1 && Math.abs(rG.w - 44) < 1 && Math.abs(rG.h - 44) < 1
    && rM.w <= 48 && rG.w <= 48
    && !vis.overlap.musicGesture && !vis.overlap.toolsGreet && !vis.overlap.toolsScatter && !vis.overlap.brandTools,
    JSON.stringify({ rT, rM, rG, overlap: vis.overlap, greetTop: Math.round(vis.r.greet.t), vw: vis.vw }));

  // 交互：进入页面默认保持 LOGO 散开界面，点按钮才聚合成树
  const cInit = await cp.evaluate(() => { const s = window.__AURORA__.getState(); return { target: s.scatterTarget, scatter: s.scatter }; });
  await cp.waitForTimeout(1800);
  const cStay = await cp.evaluate(() => { const s = window.__AURORA__.getState(); return { target: s.scatterTarget, scatter: s.scatter }; });
  check('C5 客户打开纯享页保持 LOGO 散开界面不自动变形', cInit.target === 1 && cStay.target === 1 && cStay.scatter > 0.9, JSON.stringify({ cInit, cStay }));
  await cp.click('#btnScatter');
  await cp.waitForFunction(() => window.__AURORA__.getState().scatterTarget === 0 && window.__AURORA__.getState().scatter < 0.05, null, { timeout: 15000 }).catch(() => {});
  await cp.waitForTimeout(600);
  await cp.screenshot({ path: path.join(OUT, '28-pure-customer-gathered.png') });
  check('C5b 点击按钮后粒子聚合成树', await cp.evaluate(() => { const s = window.__AURORA__.getState(); return s.scatterTarget === 0 && s.scatter < 0.05; }));
  await cp.waitForFunction(() => window.__AURORA__.getState().bgmPlaying === true, null, { timeout: 8000 }).catch(() => {});
  await cp.waitForFunction(() => getComputedStyle(document.querySelector('#pureMusic .pt-slash')).opacity === '0', null, { timeout: 5000 }).catch(() => {});
  const cBgmOn = await cp.evaluate(() => ({ playing: window.__AURORA__.getState().bgmPlaying, label: document.getElementById('pureMusicLabel').textContent, cls: document.getElementById('pureMusic').className, slash: getComputedStyle(document.querySelector('#pureMusic .pt-slash')).opacity }));
  check('C16 客户首次触碰画面后内置旋律自动响起（右上角音符亮起、静音斜杠淡出）', cBgmOn.playing === true && cBgmOn.label === 'Pause Music' && /playing/.test(cBgmOn.cls) && cBgmOn.slash === '0', JSON.stringify(cBgmOn));
  const cAudio = await measureAudio(cp, 1600);
  check('C20 客户触碰后音频总线确有输出（AudioContext 运行中且 RMS>0.005）', cAudio.state === 'running' && cAudio.rms > 0.005, JSON.stringify(cAudio));
  await cp.click('#pureMusic');
  await cp.waitForTimeout(500);
  // 软件渲染下 CSS 过渡按帧推进，等斜杠淡入完成再取计算值
  await cp.waitForFunction(() => getComputedStyle(document.querySelector('#pureMusic .pt-slash')).opacity === '1', null, { timeout: 5000 }).catch(() => {});
  const cBgmOff = await cp.evaluate(() => ({ playing: window.__AURORA__.getState().bgmPlaying, label: document.getElementById('pureMusicLabel').textContent, scatterTarget: window.__AURORA__.getState().scatterTarget, slash: getComputedStyle(document.querySelector('#pureMusic .pt-slash')).opacity }));
  check('C17 点击右上角音符可静音（斜杠出现）且不影响树的散开状态', cBgmOff.playing === false && cBgmOff.label === 'Play Music' && cBgmOff.scatterTarget === 1 && cBgmOff.slash === '1', JSON.stringify(cBgmOff));
  await cp.click('#pureMusic');
  await cp.waitForFunction(() => window.__AURORA__.getState().bgmPlaying === true, null, { timeout: 8000 }).catch(() => {});
  check('C18 再次点击音符可继续播放', (await cp.evaluate(() => window.__AURORA__.getState().bgmPlaying)) === true);
  await cp.screenshot({ path: path.join(OUT, '30-pure-customer-music.png') });

  // 语言切换：默认英语 → 中文 / Español / العربية → 回 English
  await cp.click('#pureLang');
  await cp.waitForTimeout(520);
  const menuState = await cp.evaluate(() => ({
    open: !document.getElementById('pureLangMenu').hidden,
    expanded: document.getElementById('pureLang').getAttribute('aria-expanded'),
    items: Array.from(document.querySelectorAll('.pure-lang-item')).map((b) => b.dataset.lang),
    current: (document.querySelector('.pure-lang-item[aria-current="true"]') || { dataset: {} }).dataset.lang || null,
  }));
  await cp.screenshot({ path: path.join(OUT, '31-pure-lang-menu.png') });
  check('C22 左下角语言按钮弹出 15 种语言菜单且当前为 English', menuState.open && menuState.expanded === 'true' && menuState.items.join(',') === 'en,zh,zh-Hant,ja,vi,fil,es,it,fr,de,pt,nl,pl,ru,ar' && menuState.current === 'en', JSON.stringify(menuState));

  const pickLang = async (id) => {
    if (await cp.evaluate(() => document.getElementById('pureLangMenu').hidden)) { await cp.click('#pureLang'); await cp.waitForTimeout(200); }
    await cp.evaluate((langId) => {
      const item = document.querySelector(`.pure-lang-item[data-lang="${langId}"]`);
      if (item) item.click();
    }, id);
    await cp.waitForTimeout(420);
    return cp.evaluate(() => ({
      lang: window.__AURORA__.getState().lang,
      scatter: document.getElementById('scatterLabel').textContent,
      music: document.getElementById('pureMusicLabel').textContent,
      eyebrow: document.getElementById('eyebrowText').textContent,
      htmlLang: document.documentElement.lang,
      langBtn: document.getElementById('pureLangLabel').textContent,
      menuHidden: document.getElementById('pureLangMenu').hidden,
      gesture: document.getElementById('pureGestureLabel').textContent,
      gestureTip: document.getElementById('gestureTip').textContent,
    }));
  };
  const zhUi = await pickLang('zh');
  check('C23 切换简体中文：按钮 / 眉题 / 语言标识全变中文', zhUi.lang === 'zh' && zhUi.scatter === '让星光聚成树' && zhUi.music === '暂停音乐' && zhUi.eyebrow === '致 Elena · 圣诞 2026' && zhUi.htmlLang === 'zh-CN' && zhUi.langBtn === '中文' && zhUi.menuHidden && zhUi.gesture === '手势互动', JSON.stringify(zhUi));
  const esUi = await pickLang('es');
  check('C24 切换 Español：按钮与眉题变西班牙语', esUi.lang === 'es' && esUi.scatter === 'Reunir las estrellas' && esUi.music === 'Pausar música' && esUi.eyebrow === 'PARA ELENA · NAVIDAD 2026' && esUi.langBtn === 'ES', JSON.stringify(esUi));
  const newLangSpecs = [
    ['zh-Hant', 'zh-Hant', '讓星光聚成樹', '暫停音樂', '致 Elena · 聖誕 2026', '繁中', '手勢互動'],
    ['ja', 'ja', '星を集めてツリーに', '音楽を一時停止', 'Elena へ · クリスマス 2026', 'JA', 'ハンドジェスチャー'],
    ['vi', 'vi', 'Tụ ánh sao thành cây', 'Tắt nhạc', 'GỬI ELENA · GIÁNG SINH 2026', 'VI', 'Điều khiển cử chỉ'],
    ['fil', 'fil', 'Tipunin ang mga bituin', 'I-pause ang musika', 'PARA KAY ELENA · PASKO 2026', 'FIL', 'Gesture control'],
    ['de', 'de', 'Sterne zum Baum sammeln', 'Musik pausieren', 'FÜR ELENA · WEIHNACHTEN 2026', 'DE', 'Gestenerkennung'],
    ['pt', 'pt', 'Reunir as estrelas', 'Pausar música', 'PARA ELENA · NATAL 2026', 'PT', 'Controle por gestos'],
    ['nl', 'nl', 'Verzamel de sterren', 'Muziek pauzeren', 'VOOR ELENA · KERSTMIS 2026', 'NL', 'Gebaarbeheer'],
    ['pl', 'pl', 'Zbierz gwiazdy w choinkę', 'Wstrzymaj muzykę', 'DLA ELENA · BOŻE NARODZENIE 2026', 'PL', 'Sterowanie gestami'],
    ['ru', 'ru', 'Собрать звёзды в ёлку', 'Пауза', 'ДЛЯ ELENA · РОЖДЕСТВО 2026', 'RU', 'Управление жестами'],
  ];
  const newLangFails = [];
  for (const [id, htmlLang, scatter, music, eyebrow, btn, gesture] of newLangSpecs) {
    const u = await pickLang(id);
    if (!(u.lang === id && u.htmlLang === htmlLang && u.scatter === scatter && u.music === music && u.eyebrow === eyebrow && u.langBtn === btn && u.gesture === gesture && u.gestureTip.length > 4)) {
      newLangFails.push({ id, u });
    }
  }
  check('C25b 新增 9 种语言（繁體中文/日本語/Tiếng Việt/Filipino/Deutsch/Português/Nederlands/Polski/Русский）按钮、眉题、手势文案与 html lang 全部正确', newLangFails.length === 0, JSON.stringify(newLangFails.slice(0, 2)));
  const arUi = await pickLang('ar');
  check('C25 切换 العربية：阿拉伯语按钮文案正常渲染且 html lang=ar', arUi.lang === 'ar' && arUi.scatter === 'اجمع النجوم' && arUi.music === 'إيقاف الموسيقى' && arUi.htmlLang === 'ar', JSON.stringify(arUi));
  // 点菜单外关闭
  await cp.click('#pureLang');
  await cp.waitForTimeout(220);
  await cp.mouse.click(620, 280);
  await cp.waitForTimeout(320);
  const closedMenu = await cp.evaluate(() => ({ hidden: document.getElementById('pureLangMenu').hidden, expanded: document.getElementById('pureLang').getAttribute('aria-expanded'), lang: window.__AURORA__.getState().lang }));
  check('C26 点击菜单外区域可关闭语言菜单且不改变当前语言', closedMenu.hidden === true && closedMenu.expanded === 'false' && closedMenu.lang === 'ar', JSON.stringify(closedMenu));
  const enUi = await pickLang('en');
  check('C27 切回 English 后恢复英文按钮与眉题', enUi.lang === 'en' && enUi.scatter === 'Gather the Starlight' && enUi.music === 'Pause Music' && enUi.eyebrow === 'FOR ELENA · CHRISTMAS 2026' && enUi.langBtn === 'EN', JSON.stringify(enUi));
  // 焦点若还在音符按钮上，空格会按原生语义激活该按钮；先移开焦点再测空格聚散
  await cp.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await cp.keyboard.press('Space');
  await cp.waitForFunction(() => window.__AURORA__.getState().scatterTarget === 1, null, { timeout: 10000 });
  await cp.keyboard.press('Space');
  await cp.waitForFunction(() => window.__AURORA__.getState().scatterTarget === 0, null, { timeout: 10000 });
  check('C6 空格键可切换散开 / 聚合回树', true);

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

  // ---------- 业务把纯享页默认语言改成 Español 后的链接 ----------
  await page.click('#shareClose');
  await page.waitForFunction(() => document.getElementById('shareModal').hidden);
  await page.click('#btnSettings');
  await page.waitForSelector('#panel.open');
  await page.click('#langChips .bgm-chip[data-lang="es"]');
  await page.waitForFunction(() => window.__AURORA__.getState().lang === 'es', null, { timeout: 6000 });
  await page.click('#btnPanelClose');
  await page.waitForFunction(() => !document.getElementById('panel').classList.contains('open'));
  await page.click('#btnShare');
  await page.waitForFunction(() => !document.getElementById('shareModal').hidden);
  const esUrl = await page.inputValue('#pureUrl');
  const esMeta = await page.locator('#pureMeta').innerText();
  const esHash = esUrl.slice(esUrl.indexOf('#') + 1);
  check('E18 面板选 Español 后纯享链接带 lang=es 且弹层注明默认语言', /[#&]lang=es(&|$)/.test(esHash) && esMeta.includes('Español'), esMeta);
  await page.click('#shareClose');

  const esCtx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const esp = await esCtx2.newPage();
  const esErrs = [];
  esp.on('pageerror', (e) => esErrs.push(String(e)));
  esp.on('console', (m) => { if (m.type() === 'error') esErrs.push('[console] ' + m.text()); });
  await esp.goto(esUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await esp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  await esp.waitForTimeout(2400);
  const esDefault = await esp.evaluate(() => ({
    lang: window.__AURORA__.getState().lang,
    scatter: document.getElementById('scatterLabel').textContent,
    music: document.getElementById('pureMusicLabel').textContent,
    eyebrow: document.getElementById('eyebrowText').textContent,
    htmlLang: document.documentElement.lang,
    btn: document.getElementById('pureLangLabel').textContent,
  }));
  await esp.screenshot({ path: path.join(OUT, '32-pure-customer-spanish.png') });
  check('C28 客户打开 lang=es 纯享链接：默认即西班牙语（散开 / 音乐 / 眉题）', esDefault.lang === 'es' && esDefault.scatter === 'Dispersar las luces' && esDefault.music === 'Activar música' && esDefault.eyebrow === 'PARA ELENA · NAVIDAD 2026' && esDefault.htmlLang === 'es' && esDefault.btn === 'ES', JSON.stringify(esDefault));
  await esp.click('#pureLang');
  await esp.waitForTimeout(220);
  await esp.click('.pure-lang-item[data-lang="en"]');
  await esp.waitForTimeout(420);
  const esToEn = await esp.evaluate(() => ({
    lang: window.__AURORA__.getState().lang,
    scatter: document.getElementById('scatterLabel').textContent,
    music: document.getElementById('pureMusicLabel').textContent,
    playing: window.__AURORA__.getState().bgmPlaying,
    btn: document.getElementById('pureLangLabel').textContent,
  }));
  // 第一次点语言按钮也算首次触碰 → 内置旋律自动响起，所以按钮显示暂停态的英文 Pause Music
  check('C29 客户在 lang=es 链接里仍可切回 English，且首次触碰语言按钮同样触发音乐', esToEn.lang === 'en' && esToEn.scatter === 'Scatter the Lights' && esToEn.music === 'Pause Music' && esToEn.playing === true && esToEn.btn === 'EN' && esErrs.length === 0, JSON.stringify({ ...esToEn, errs: esErrs }));
  await esCtx2.close();

  // ---------- 6 张高细节照片：纯享链接必须完整带上 6 张，并沿树 360° 前后均匀分布 ----------
  await page.click('#btnSettings');
  await page.waitForSelector('#panel.open');
  await page.setInputFiles('#inputPhoto', [3, 4, 5, 6].map((n) => path.join(FIX, `photo${n}.jpg`)));
  await page.waitForFunction(() => window.__AURORA__.getState().photos === 6, null, { timeout: 40000 });
  await page.waitForFunction(() => window.__AURORA__.photoInfo().length === 6, null, { timeout: 15000 });
  await waitGathered(page);
  const p6 = await page.evaluate(() => window.__AURORA__.photoInfo());
  const angles6 = p6.map((q) => q.angle).sort((a, b) => a - b);
  const gaps6 = angles6.map((a, i) => (i === angles6.length - 1 ? angles6[0] + Math.PI * 2 - a : angles6[i + 1] - a));
  const maxGap6 = Math.max(...gaps6), minGap6 = Math.min(...gaps6);
  const front6 = p6.filter((q) => q.facing > 0.15).length, back6 = p6.filter((q) => q.facing < -0.15).length;
  const distinctT6 = new Set(p6.map((q) => q.t)).size;
  check('E20 6 张照片在编辑页沿树 360° 均匀分布（相邻夹角约 60°、正面与背面都有、高度全部错开、无遮挡消失）',
    p6.length === 6 && maxGap6 < Math.PI / 3 + 0.06 && minGap6 > Math.PI / 3 - 0.06 && front6 >= 2 && back6 >= 2 && Math.max(...p6.map((q) => q.facing)) > 0.8 && Math.min(...p6.map((q) => q.facing)) < -0.8 && distinctT6 === 6 && p6.every((q) => q.visible && q.opacity >= 0.45),
    JSON.stringify({ gapsDeg: gaps6.map((g) => +(g * 180 / Math.PI).toFixed(1)), front6, back6, distinctT6, minOpacity: Math.min(...p6.map((q) => q.opacity)), facings: p6.map((q) => q.facing) }));

  await page.click('#btnPanelClose');
  await page.waitForFunction(() => !document.getElementById('panel').classList.contains('open'));
  await page.click('#btnShare');
  await page.waitForFunction(() => !document.getElementById('shareModal').hidden, null, { timeout: 20000 });
  const pure6Url = await page.inputValue('#pureUrl');
  const pure6Meta = await page.locator('#pureMeta').innerText();
  const pure6Hash = pure6Url.slice(pure6Url.indexOf('#') + 1);
  const ph6Raw = (pure6Hash.match(/(?:^|&)ph=([^&]*)/) || [])[1] || '';
  const ph6Tokens = ph6Raw ? ph6Raw.split('.') : [];
  await page.screenshot({ path: path.join(OUT, '33-pure-share-6-photos.png') });
  check('E20b 6 张高细节照片全部写入纯享链接，整条链接压到 8,000 字符以内（原 4.5 万）',
    ph6Tokens.length === 6 && ph6Tokens.every((t) => /^[A-Za-z0-9_-]{80,}$/.test(t)) && pure6Url.length <= 8000 && pure6Url.length > 4000 && /含 6 张照片挂饰/.test(pure6Meta) && /内联链接/.test(pure6Meta) && !/未写入/.test(pure6Meta),
    JSON.stringify({ len: pure6Url.length, tokens: ph6Tokens.map((t) => t.length), meta: pure6Meta }));
  await page.click('#shareClose');

  const sixCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const sixp = await sixCtx.newPage();
  const sixErrs = [];
  sixp.on('pageerror', (e) => sixErrs.push(String(e)));
  sixp.on('console', (m) => { if (m.type() === 'error') sixErrs.push(m.text()); });
  await sixp.goto(pure6Url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sixp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  await sixp.waitForFunction(() => window.__AURORA__.getState().photos === 6 && window.__AURORA__.photoInfo().length === 6, null, { timeout: 30000 });
  await sixp.waitForTimeout(1200);
  await waitGathered(sixp);
  const sixState = await sixp.evaluate(() => ({ st: window.__AURORA__.getState(), info: window.__AURORA__.photoInfo(), hashLen: location.hash.length }));
  const sixFront = sixState.info.filter((q) => q.facing > 0.15).length, sixBack = sixState.info.filter((q) => q.facing < -0.15).length;
  check('C30 客户打开 6 张照片的纯享链接：6 张全部还原挂上树（state.photos=6、sprites=6）',
    sixState.st.pure === true && sixState.st.photos === 6 && sixState.info.length === 6 && sixState.hashLen - 1 === pure6Hash.length,
    JSON.stringify({ pure: sixState.st.pure, photos: sixState.st.photos, sprites: sixState.info.length, hashLen: sixState.hashLen, urlHashLen: pure6Hash.length }));
  check('C31 纯享页 6 张照片前后均匀分布：朝向镜头至少 2 张、背面至少 2 张，全部可见（背面半透明透出）',
    sixFront >= 2 && sixBack >= 2 && Math.max(...sixState.info.map((q) => q.facing)) > 0.8 && Math.min(...sixState.info.map((q) => q.facing)) < -0.8 &&
    sixState.info.every((q) => q.visible && q.opacity >= 0.45) &&
    (() => { const a = sixState.info.map((q) => q.angle).sort((x, y) => x - y); const g = a.map((v, i) => (i === a.length - 1 ? a[0] + Math.PI * 2 - v : a[i + 1] - v)); return Math.max(...g) < Math.PI / 3 + 0.06 && Math.min(...g) > Math.PI / 3 - 0.06; })(),
    JSON.stringify({ front: sixFront, back: sixBack, info: sixState.info }));
  await sixp.screenshot({ path: path.join(OUT, '34-pure-customer-6-photos.png') });

  // 拖拽旋转约半圈：原来背面的照片应转到正面，验证前后分布真实存在
  const beforeFace = sixState.info.map((q) => q.facing);
  await sixp.mouse.move(1200, 470); await sixp.mouse.down(); await sixp.mouse.move(500, 470, { steps: 14 }); await sixp.mouse.up();
  await sixp.waitForTimeout(1400);
  const afterInfo = await sixp.evaluate(() => window.__AURORA__.photoInfo());
  const afterFace = afterInfo.map((q) => q.facing);
  const flipped = beforeFace.filter((f, i) => Math.abs(f) > 0.3 && afterFace[i] * f < 0).length;
  await sixp.screenshot({ path: path.join(OUT, '35-pure-customer-6-photos-rotated.png') });
  check('C32 拖拽旋转半圈后，原本在背面的照片转到正面（前后分布随视角真实切换）', flipped >= 4 && afterInfo.filter((q) => q.visible && q.opacity >= 0.45).length === 6 && sixErrs.length === 0,
    JSON.stringify({ flipped, before: beforeFace, after: afterFace, errs: sixErrs.slice(0, 2) }));

  // ---------- 纯享页点击照片挂饰 → 放大预览 ----------
  // 6 张链接是编辑者把默认语言设为 Español 后生成的；预览断言前先切回 English
  await sixp.click('#pureLang');
  await sixp.waitForTimeout(220);
  await sixp.evaluate(() => document.querySelector('.pure-lang-item[data-lang="en"]').click());
  await sixp.waitForTimeout(450);
  await sixp.waitForTimeout(500);
  const points = await sixp.evaluate(() => ({ pts: window.__AURORA__.photoPoints(), w: window.innerWidth, h: window.innerHeight }));
  const hitPt = points.pts
    .filter((p) => p.y > 140 && p.y < points.h - 160 && p.x > 60 && p.x < points.w - 60)
    .sort((a, b) => b.r - a.r)[0];
  check('C33 纯享页能取到照片挂饰的屏幕命中点（用于点击预览）', !!hitPt && hitPt.r >= 22, JSON.stringify({ pts: points.pts.length, hitPt }));
  // 先点空白处：不应打开预览
  await sixp.mouse.click(30, Math.round(points.h * 0.45));
  await sixp.waitForTimeout(260);
  const blankNoOpen = await sixp.evaluate(() => ({ open: window.__AURORA__.getState().photoPreview, hidden: document.getElementById('photoLightbox').hidden }));
  check('C34 点击空白处不会误开照片预览', blankNoOpen.open === false && blankNoOpen.hidden === true, JSON.stringify(blankNoOpen));
  // 点照片挂饰
  await sixp.mouse.click(hitPt.x, hitPt.y);
  await sixp.waitForFunction(() => window.__AURORA__.getState().photoPreview === true, null, { timeout: 6000 }).catch(() => {});
  await sixp.waitForTimeout(620);
  const preview = await sixp.evaluate(() => {
    const lb = document.getElementById('photoLightbox');
    const img = document.getElementById('photoLightboxImg');
    const r = img.getBoundingClientRect();
    return {
      open: !lb.hidden,
      state: window.__AURORA__.getState().photoPreview,
      src: (img.getAttribute('src') || '').slice(0, 23),
      nw: img.naturalWidth, nh: img.naturalHeight,
      alt: img.alt, hint: document.getElementById('photoLightboxHint').textContent,
      closeLabel: document.getElementById('photoLightboxClose').getAttribute('aria-label'),
      rect: [Math.round(r.width), Math.round(r.height)],
      inView: r.left >= -1 && r.right <= window.innerWidth + 1 && r.top >= -1 && r.bottom <= window.innerHeight + 1,
      scatterTarget: window.__AURORA__.getState().scatterTarget,
    };
  });
  // 软件渲染下淡入动画较慢，等预览层完全不透明再截图
  await sixp.waitForFunction(() => getComputedStyle(document.getElementById('photoLightbox')).opacity === '1', null, { timeout: 5000 }).catch(() => {});
  await sixp.waitForTimeout(300);
  await sixp.screenshot({ path: path.join(OUT, '36-pure-customer-photo-preview.png') });
  check('C35 轻点树上照片挂饰打开放大预览（显示链接内原图 data:image/jpeg、含英文提示与关闭 aria，图片在视口内）',
    preview.open && preview.state === true && preview.src === 'data:image/jpeg;base64,' && preview.nw > 0 && preview.nh > 0 && preview.alt === 'Photo gift' && preview.hint === 'Tap anywhere to close' && preview.closeLabel === 'Close photo preview' && preview.inView && Math.max(preview.rect[0], preview.rect[1]) >= 190,
    JSON.stringify(preview));
  // 预览打开时按空格不改变聚散状态
  const stBeforeSpace = await sixp.evaluate(() => window.__AURORA__.getState().scatterTarget);
  await sixp.keyboard.press('Space');
  await sixp.waitForTimeout(450);
  const stAfterSpace = await sixp.evaluate(() => ({ target: window.__AURORA__.getState().scatterTarget, open: window.__AURORA__.getState().photoPreview }));
  check('C36 预览打开时空格不误触粒子聚散', stAfterSpace.target === stBeforeSpace && stAfterSpace.open === true, JSON.stringify({ stBeforeSpace, stAfterSpace }));
  // 点击预览任意位置关闭
  await sixp.mouse.click(Math.round(points.w / 2), Math.round(points.h / 2));
  await sixp.waitForTimeout(260);
  const closedPreview = await sixp.evaluate(() => ({ open: window.__AURORA__.getState().photoPreview, hidden: document.getElementById('photoLightbox').hidden, src: document.getElementById('photoLightboxImg').getAttribute('src') }));
  check('C37 点击预览任意位置可关闭并清理图片地址', closedPreview.open === false && closedPreview.hidden === true && closedPreview.src === null, JSON.stringify(closedPreview));
  // 预览文案跟随界面语言
  await sixp.click('#pureLang');
  await sixp.waitForTimeout(200);
  await sixp.evaluate(() => document.querySelector('.pure-lang-item[data-lang="ja"]').click());
  await sixp.waitForTimeout(420);
  await sixp.mouse.click(hitPt.x, hitPt.y);
  await sixp.waitForFunction(() => window.__AURORA__.getState().photoPreview === true, null, { timeout: 6000 }).catch(() => {});
  const previewJa = await sixp.evaluate(() => ({ hint: document.getElementById('photoLightboxHint').textContent, alt: document.getElementById('photoLightboxImg').alt, gesture: document.getElementById('pureGestureLabel').textContent }));
  check('C38 切换到日本語后，照片预览提示与手势按钮同步为日语（当前手势未开启，手势按钮显示「ハンドジェスチャー」）',
    previewJa.hint === 'どこでもタップして閉じる' && previewJa.alt === 'フォトギフト' && previewJa.gesture === 'ハンドジェスチャー', JSON.stringify(previewJa));
  await sixp.click('#photoLightboxClose');
  await sixp.waitForTimeout(200);
  await sixp.click('#pureLang'); await sixp.waitForTimeout(200);
  await sixp.evaluate(() => document.querySelector('.pure-lang-item[data-lang="en"]').click());
  await sixp.waitForTimeout(420);

  // ---------- 纯享页手势互动 ----------
  const g0 = await sixp.evaluate(() => {
    const b = document.getElementById('pureGesture');
    const r = b.getBoundingClientRect();
    return { shown: r.width > 0, label: document.getElementById('pureGestureLabel').textContent, pressed: b.getAttribute('aria-pressed'), cardHidden: document.getElementById('gestureCard').hidden, tip: document.getElementById('gestureTip').textContent };
  });
  check('C39 纯享页有专属手势按钮（默认英文 Hand Gesture，手势卡片未开启时隐藏）', g0.shown && g0.label === 'Hand Gesture' && g0.pressed === 'false' && g0.cardHidden === true && /Open palm/i.test(g0.tip), JSON.stringify(g0));
  await sixp.click('#pureGesture');
  await sixp.waitForFunction(() => window.__AURORA__.getState().gestureOn === true, null, { timeout: 6000 }).catch(() => {});
  await sixp.waitForTimeout(500);
  // 无头环境偶发瞬时拒绝假摄像头：未见开启时再点一次（仅环境重试，不放宽断言）
  if (!(await sixp.evaluate(() => window.__AURORA__.getState().gestureOn))) {
    await sixp.waitForTimeout(800);
    await sixp.click('#pureGesture');
    await sixp.waitForFunction(() => window.__AURORA__.getState().gestureOn === true, null, { timeout: 6000 }).catch(() => {});
    await sixp.waitForTimeout(500);
  }
  const g1 = await sixp.evaluate(() => {
    const b = document.getElementById('pureGesture');
    return { on: window.__AURORA__.getState().gestureOn, pressed: b.getAttribute('aria-pressed'), label: document.getElementById('pureGestureLabel').textContent, cardHidden: document.getElementById('gestureCard').hidden, badge: document.getElementById('gestureBadge').textContent };
  });
  check('C40 点击纯享手势按钮即开启摄像头手势（状态开启、按钮变 Stop Gesture、手势卡片显示）', g1.on === true && g1.pressed === 'true' && g1.label === 'Stop Gesture' && g1.cardHidden === false, JSON.stringify(g1));
  // 等假摄像头（无手）跑完模型：徽标应从 Starting camera… 变为识别提示；即使环境太慢未就绪也不影响开关
  // 线上软件渲染首次加载 MediaPipe 模型约需 3 分钟（本地通常数秒内完成），所以最短也要等足 300 秒
  // 用固定间隔轮询（不依赖 rAF，软件渲染下 rAF 轮询可能被拖慢）
  const gestureReady = await sixp.waitForFunction(() => /hand|手/i.test(document.getElementById('gestureBadge').textContent), null, { timeout: 300000, polling: 300 }).then(() => true).catch(() => false);
  const g2 = await sixp.evaluate((ready) => {
    const pill = document.getElementById('pureGesturePill');
    const pr = pill ? pill.getBoundingClientRect() : { left: 0, width: 0, bottom: 0 };
    return {
      badge: document.getElementById('gestureBadge').textContent,
      on: window.__AURORA__.getState().gestureOn,
      toast: document.getElementById('toast').textContent,
      ready,
      pill: { shown: !!pill && !pill.hidden && pr.width > 0, text: document.getElementById('pureGesturePillText').textContent, left: pr.left, bottomGap: window.innerHeight - pr.bottom },
      vw: window.innerWidth, vh: window.innerHeight,
    };
  }, gestureReady);
  check('C41 手势识别在纯享页真实启动并给出本地化状态提示（假摄像头无手 → 提示把手放进画面；提示条固定在左下角不挡树）', gestureReady && g2.on === true && /hand/i.test(g2.badge) && g2.pill.shown && /hand/i.test(g2.pill.text) && g2.pill.left <= 40 && g2.pill.bottomGap <= 200, JSON.stringify(g2));
  await sixp.screenshot({ path: path.join(OUT, '37-pure-customer-gesture.png') });
  await sixp.click('#pureGesture');
  await sixp.waitForFunction(() => window.__AURORA__.getState().gestureOn === false, null, { timeout: 6000 }).catch(() => {});
  await sixp.waitForTimeout(300);
  const g3 = await sixp.evaluate(() => ({ on: window.__AURORA__.getState().gestureOn, label: document.getElementById('pureGestureLabel').textContent, cardHidden: document.getElementById('gestureCard').hidden, pressed: document.getElementById('pureGesture').getAttribute('aria-pressed') }));
  check('C42 再次点击可关闭手势（摄像头释放、卡片隐藏、按钮恢复 Hand Gesture）', g3.on === false && g3.label === 'Hand Gesture' && g3.cardHidden === true && g3.pressed === 'false', JSON.stringify(g3));

  // 纯享页手势玩法指引：问号打开后动画持续播放；点击「张开手掌 / 握拳」步骤可跳到对应演示
  await sixp.click('#pureGestureHelp');
  await sixp.waitForTimeout(350);
  const gd0 = await sixp.evaluate(() => ({ open: !document.getElementById('gestureGuide').hidden, w: document.getElementById('gestureGuideCanvas').width }));
  const gShot1 = await sixp.locator('#gestureGuideCanvas').screenshot();
  await sixp.waitForTimeout(1500);
  const gShot2 = await sixp.locator('#gestureGuideCanvas').screenshot();
  check('C47 点问号打开手势指引，3D 粒子动画持续播放（两帧画面不同）', gd0.open && gd0.w > 0 && !gShot1.equals(gShot2), JSON.stringify({ ...gd0, same: gShot1.equals(gShot2) }));
  await sixp.click('.gg-step-fist');
  await sixp.waitForTimeout(220);
  const gdF = await sixp.evaluate(() => ({ fist: document.querySelector('.gg-step-fist').classList.contains('is-active'), open: document.querySelector('.gg-step-open').classList.contains('is-active') }));
  check('C48 点击「握拳 · 聚合」步骤立即切到聚合成树演示', gdF.fist && !gdF.open, JSON.stringify(gdF));
  await sixp.click('.gg-step-open');
  await sixp.waitForTimeout(220);
  const gdO = await sixp.evaluate(() => document.querySelector('.gg-step-open').classList.contains('is-active'));
  check('C49 点击「张开手掌 · 散开」步骤立即切到散开演示', gdO, 'openActive=' + gdO);
  await sixp.click('#gestureGuideClose');
  await sixp.waitForTimeout(200);
  check('C50 指引可通过 × 关闭', await sixp.evaluate(() => document.getElementById('gestureGuide').hidden));

  await sixCtx.close();

  // ---------- 移动端纯享 ----------
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  await mp.goto(pureUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 150000 });
  await mp.waitForTimeout(3500);
  await mp.screenshot({ path: path.join(OUT, '29-pure-customer-mobile.png') });
  const ms = await mp.evaluate(() => ({ pure: window.__AURORA__.getState().pure, sw: document.documentElement.scrollWidth, iw: window.innerWidth, topbar: getComputedStyle(document.querySelector('.topbar')).display, scatter: getComputedStyle(document.getElementById('btnScatter')).display, greet: document.getElementById('line1').textContent }));
  check('C13 移动端纯享：无顶栏、无溢出、按钮可见、文字还原', ms.pure && ms.sw <= ms.iw && ms.topbar === 'none' && ms.scatter !== 'none' && ms.greet === '圣诞快乐，阿聪', JSON.stringify(ms));
  const mLayout = await mp.evaluate(() => {
    const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const hit = (a, b) => !!(a && b) && !(a.r <= b.l || a.l >= b.r || a.b <= b.t || a.t >= b.b);
    const brand = rect('#pureBrand'), tools = rect('#pureTools'), music = rect('#pureMusic'), gesture = rect('#pureGesture'), lang = rect('#pureLangWrap'), scatter = rect('#btnScatter'), greet = rect('#greeting');
    const img = document.querySelector('#pureBrand img');
    const gb = document.getElementById('pureGesture');
    return {
      bgm: window.__AURORA__.getState().bgm,
      musicShown: !!music && music.w > 0, gestureShown: gb.checkVisibility ? gb.checkVisibility({ checkVisibilityCSS: true }) : !!gesture && gesture.w > 0,
      gestureLabel: document.getElementById('pureGestureLabel').textContent,
      brandOk: !!img && img.complete && img.naturalWidth === 859 && img.naturalHeight === 226,
      r: { brand, tools, music, gesture, lang, scatter, greet },
      hits: { brandTools: hit(brand, tools), toolsGreet: hit(tools, greet), brandGreet: hit(brand, greet), musicGesture: hit(music, gesture), musicScatter: hit(music, scatter), gestureScatter: hit(gesture, scatter), musicLang: hit(music, lang), gestureLang: hit(gesture, lang), langScatter: hit(lang, scatter) },
      iw: window.innerWidth, ih: window.innerHeight,
    };
  });
  const mT = mLayout.r.tools, mB = mLayout.r.brand;
  check('C19 移动端纯享：LOGO 在左上角、音乐 / 手势圆钮在右上角（都在祝福上方，不挡树，不互相重叠也不压散开 / 语言按钮）',
    mLayout.bgm === 'waltz' && mLayout.musicShown && mLayout.gestureShown && mLayout.gestureLabel === 'Hand Gesture' && mLayout.brandOk
    && mB.l >= -1 && mB.t >= -1 && mB.b <= mLayout.r.greet.t + 1 && mB.w > mB.h * 3 && mB.h >= 24 && mB.h <= 34
    && mT.r <= mLayout.iw + 1 && mT.l >= mLayout.iw * 0.6 && mT.t >= -1 && mT.b <= mLayout.r.greet.t + 1
    && Math.abs(mLayout.r.music.w - 40) < 1 && Math.abs(mLayout.r.gesture.w - 40) < 1
    && Object.values(mLayout.hits).every((v) => !v),
    JSON.stringify({ ...mLayout, r: undefined, greetTop: Math.round(mLayout.r.greet.t) }));
  check('C20b 移动端纯享：底部只剩聚散按钮与语言按钮，二者不重叠且都在视口内',
    mLayout.r.scatter.b <= mLayout.ih + 1 && mLayout.r.lang.b <= mLayout.ih + 1 && mLayout.r.lang.r <= mLayout.iw + 1 && !mLayout.hits.langScatter,
    JSON.stringify({ scatter: mLayout.r.scatter, lang: mLayout.r.lang, ih: mLayout.ih }));

  check('C14 纯享页面全程无 JS 报错', cerrs.length === 0, cerrs.slice(0, 2).join(' | '));
  check('E8 编辑页面全程无 JS 报错', errs.length === 0, errs.slice(0, 2).join(' | '));
  await ctx.close(); // 关掉前面一直渲染 WebGL 的编辑页，避免软件渲染下抢 CPU 拖慢短链测试

  // ================= 纯享短链（云端：GitHub 公开仓库 daylightchristmas/aurora-shares） =================
  // 用 Playwright 路由拦截模拟 GitHub 的写入与三条读取通道（raw / jsDelivr / API），可离线、可重复；
  // 真实网络的写入与读取另外用真实令牌验证（见 README 7.5 末尾「线上短链实测」）。
  const BASE_HOST = new URL(BASE).host;
  const SHORT_HOST_PREFIXES = ['api.github.com/repos/daylightchristmas/aurora-shares', 'raw.githubusercontent.com/daylightchristmas/aurora-shares/', 'cdn.jsdelivr.net/gh/daylightchristmas/aurora-shares@main/'];
  const isShortUrl = (u) => SHORT_HOST_PREFIXES.some((h) => u.startsWith(`https://${h}`));
  const fmock = { docs: new Map(), reqs: [], puts: {}, deletes: [], raw: 'ok', jsdelivr: 'ok', api: 'ok', push: true, token401: false };
  const cj = (route, status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
  const cort = (route, status, body) => route.fulfill({ status, contentType: 'text/plain; charset=utf-8', body, headers: { 'access-control-allow-origin': '*' } });
  const installShortRoutes = async (context) => {
    await context.route((u) => isShortUrl(u.href), async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const host = url.host, method = req.method();
      fmock.reqs.push({ host, method, path: url.pathname, auth: req.headers()['authorization'] || '', accept: req.headers()['accept'] || '' });
      const idm = /\/s\/([A-Za-z0-9]+)\.json$/.exec(url.pathname);
      const id = idm ? idm[1] : '';
      if (host === 'api.github.com') {
        if (method === 'GET' && /\/aurora-shares$/.test(url.pathname)) {
          if (fmock.token401) return cj(route, 401, { message: 'Bad credentials' });
          return cj(route, 200, { full_name: 'daylightchristmas/aurora-shares', permissions: { push: fmock.push, pull: true } });
        }
        if (method === 'PUT' && id) {
          const body = JSON.parse(req.postData() || '{}');
          const text = Buffer.from(String(body.content || ''), 'base64').toString('utf8');
          fmock.docs.set(id, text);
          fmock.puts[id] = body;
          return cj(route, 201, { content: { sha: 'sha-' + id, size: text.length } });
        }
        if (method === 'DELETE' && id) {
          const body = JSON.parse(req.postData() || '{}');
          fmock.deletes.push({ id, sha: body.sha, branch: body.branch, message: body.message });
          if (!fmock.docs.has(id)) return cj(route, 404, { message: 'Not Found' });
          fmock.docs.delete(id);
          return cj(route, 200, { content: null });
        }
        if (method === 'GET' && id) {
          if (fmock.api === 'fail') return cj(route, 500, { message: 'boom' });
          if (!fmock.docs.has(id)) return cort(route, 404, '404: Not Found');
          return cort(route, 200, fmock.docs.get(id));
        }
        return cj(route, 404, { message: 'Not Found' });
      }
      const mode = host.startsWith('raw') ? fmock.raw : fmock.jsdelivr;
      if (mode === 'abort') return route.abort('failed');
      if (mode === 'fail') return cort(route, 500, 'upstream error');
      if (!idm || !fmock.docs.has(id)) return cort(route, 404, '404: Not Found');
      return cort(route, 200, fmock.docs.get(id));
    });
  };

  const fctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await installShortRoutes(fctx);
  const fp = await fctx.newPage();
  const ferrs = [];
  const fpageerrs = [];
  fp.on('pageerror', (e) => { fpageerrs.push(String(e)); ferrs.push(String(e)); });
  fp.on('console', (m) => { if (m.type() === 'error') ferrs.push('[console] ' + m.text()); });
  await fp.goto(BASE, { waitUntil: 'domcontentloaded' });
  await fp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  await fp.setInputFiles('#inputPhoto', [1, 2, 3, 4, 5, 6].map((i) => path.join(FIX, `photo${i}.jpg`)));
  await fp.waitForFunction(() => window.__AURORA__.getState().photos === 6, null, { timeout: 90000 });
  await fp.click('#btnSettings');
  await fp.waitForSelector('#panel.open');
  await fp.fill('#inputLine1', '圣诞快乐，阿聪');
  await fp.fill('#inputTo', 'Elena');
  await fp.click('.theme-chip[data-theme="rose"]');
  await fp.selectOption('#selectFont', 'kai');
  await fp.click('.bgm-chip[data-bgm="waltz"]');
  await fp.click('#langChips .bgm-chip[data-lang="es"]');
  await fp.waitForFunction(() => window.__AURORA__.getState().lang === 'es' && window.__AURORA__.getState().bgm === 'waltz', null, { timeout: 8000 });
  await fp.click('#btnPanelClose');
  await fp.waitForFunction(() => !document.getElementById('panel').classList.contains('open'));
  const editUrlF = await fp.evaluate(() => window.__AURORA__.buildShareUrl());
  await fp.click('#btnShare');
  await fp.waitForFunction(() => !document.getElementById('shareModal').hidden, null, { timeout: 90000 });
  await fp.waitForFunction(() => document.getElementById('pureUrl').value.length > 10, null, { timeout: 90000 });
  const inlineUrlF = await fp.inputValue('#pureUrl');
  const uiF = await fp.evaluate(() => ({
    shortInput: !!document.getElementById('shortUrl'), shortVal: document.getElementById('shortUrl').value,
    createShown: document.getElementById('shortCreate').getBoundingClientRect().width > 0,
    copyShown: document.getElementById('shortCopy').getBoundingClientRect().width > 0,
    meta: document.getElementById('shortMeta').textContent,
    tokenState: document.getElementById('shortTokenState').textContent,
    revokeHidden: document.getElementById('shortRevoke').hidden,
    setupOpen: document.getElementById('shortSetup').open,
    inlineLen: document.getElementById('pureUrl').value.length,
    inlineMeta: document.getElementById('pureMeta').textContent,
  }));
  check('F1 分享弹层：纯享区新增「短链」区（生成 / 复制按钮 + 令牌设置），离线内联版仍在且 ≤ 8,000 字符',
    uiF.shortInput && uiF.shortVal === '' && uiF.createShown && uiF.copyShown && uiF.revokeHidden && !uiF.setupOpen && uiF.inlineLen <= 8000 && /内联链接/.test(uiF.inlineMeta) && /首次使用/.test(uiF.meta) && uiF.tokenState === '',
    JSON.stringify(uiF));

  fmock.reqs.length = 0;
  await fp.click('#shortCreate');
  await fp.waitForTimeout(300);
  const noTok = await fp.evaluate(() => ({ meta: document.getElementById('shortMeta').textContent, setupOpen: document.getElementById('shortSetup').open, url: document.getElementById('shortUrl').value, disabled: document.getElementById('shortCreate').disabled }));
  check('F2 未配置令牌时点「生成短链」：不发任何请求，提示并展开令牌设置',
    fmock.reqs.filter((r) => r.host === 'api.github.com').length === 0 && /还没有配置 GitHub 令牌/.test(noTok.meta) && noTok.setupOpen && noTok.url === '' && !noTok.disabled,
    JSON.stringify({ noTok, apiReqs: fmock.reqs.length }));

  const GOOD_TOKEN = 'github_pat_Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56';
  await fp.fill('#shortToken', 'not-a-token');
  await fp.click('#shortTokenSave');
  await fp.waitForTimeout(200);
  const fmtTok = await fp.evaluate(() => ({ state: document.getElementById('shortTokenState').textContent, saved: localStorage.getItem('aurora.share.token') }));
  check('F3 令牌格式不对：提示格式要求且不保存', /格式不对/.test(fmtTok.state) && !fmtTok.saved, JSON.stringify(fmtTok));

  fmock.token401 = true;
  await fp.fill('#shortToken', 'github_pat_' + 'B'.repeat(24));
  await fp.click('#shortTokenSave');
  await fp.waitForFunction(() => /无效|过期|权限|HTTP|失败|连接/.test(document.getElementById('shortTokenState').textContent), null, { timeout: 8000 });
  const t401 = await fp.evaluate(() => ({ state: document.getElementById('shortTokenState').textContent, saved: localStorage.getItem('aurora.share.token') }));
  check('F4 令牌无效（GitHub 401）：提示重新生成且不保存', /无效或已过期/.test(t401.state) && !t401.saved, JSON.stringify(t401));
  fmock.token401 = false;

  fmock.push = false;
  await fp.fill('#shortToken', 'github_pat_' + 'C'.repeat(24));
  await fp.click('#shortTokenSave');
  await fp.waitForFunction(() => /Read and write|读取但没有写入|无效|HTTP|连接/.test(document.getElementById('shortTokenState').textContent), null, { timeout: 8000 });
  const tNoPush = await fp.evaluate(() => ({ state: document.getElementById('shortTokenState').textContent, saved: localStorage.getItem('aurora.share.token') }));
  check('F5 令牌只有读权限：明确提示需 Contents: Read and write，且不保存', /没有写入权限/.test(tNoPush.state) && !tNoPush.saved, JSON.stringify(tNoPush));
  fmock.push = true;

  await fp.fill('#shortToken', GOOD_TOKEN);
  await fp.click('#shortTokenSave');
  await fp.waitForFunction(() => /已连接/.test(document.getElementById('shortTokenState').textContent), null, { timeout: 8000 });
  const tokOk = await fp.evaluate(() => ({ state: document.getElementById('shortTokenState').textContent, saved: localStorage.getItem('aurora.share.token'), input: document.getElementById('shortToken').value, clearShown: !document.getElementById('shortTokenClear').hidden }));
  const authReq = fmock.reqs.filter((r) => r.method === 'GET' && /\/aurora-shares$/.test(r.path)).pop();
  check('F6 校验通过：提示已连接 aurora-shares，令牌只存本机 localStorage（输入框清空、可清除）',
    /已连接 daylightchristmas\/aurora-shares/.test(tokOk.state) && tokOk.saved === GOOD_TOKEN && tokOk.input === '' && tokOk.clearShown && !!authReq && authReq.auth === `Bearer ${GOOD_TOKEN}`,
    JSON.stringify({ state: tokOk.state, saved: tokOk.saved ? tokOk.saved.slice(0, 15) + '…' : null, input: tokOk.input, clearShown: tokOk.clearShown }));

  if (await fp.evaluate(() => document.getElementById('shortSetup').open)) await fp.click('#shortSetup summary');
  await fp.waitForTimeout(150);
  fmock.reqs.length = 0;
  await fp.click('#shortCreate');
  await fp.waitForFunction(() => document.getElementById('shortUrl').value.startsWith('http') || /失败|HTTP|无权|无法/.test(document.getElementById('shortMeta').textContent), null, { timeout: 120000 });
  const shortUrl = await fp.inputValue('#shortUrl');
  const shortMeta = await fp.textContent('#shortMeta');
  const shortRevokeHidden = await fp.evaluate(() => document.getElementById('shortRevoke').hidden);
  const putReq = fmock.reqs.find((r) => r.method === 'PUT');
  const shortId = (shortUrl.split('#s=')[1] || '').trim();
  const baseF = shortUrl.split('#')[0];
  const putBody = fmock.puts[shortId] || {};
  const docText = fmock.docs.get(shortId) || '';
  let doc = null;
  try { doc = JSON.parse(docText); } catch (err) { /* ignore */ }
  const photoDims = doc ? await fp.evaluate(async (ps) => {
    const out = [];
    for (const u of ps) {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = u; });
      out.push({ w: img.naturalWidth, h: img.naturalHeight, len: u.length });
    }
    return out;
  }, doc.p) : [];
  check('F7 生成短链：PUT 到 repos/daylightchristmas/aurora-shares/contents/s/<10 位随机 id>.json（带分支与 base64 内容，Authorization 正确）',
    !!putReq && /^[A-Za-z0-9]{10}$/.test(shortId) && putReq.path === `/repos/daylightchristmas/aurora-shares/contents/s/${shortId}.json` && putReq.auth === `Bearer ${GOOD_TOKEN}` && putBody.branch === 'main' && /^share: /.test(putBody.message || '') && typeof putBody.content === 'string' && Buffer.from(putBody.content, 'base64').toString('utf8') === docText && shortRevokeHidden,
    JSON.stringify({ shortId, path: putReq && putReq.path, branch: putBody.branch, bytes: docText.length }));
  check('F8 云端文档内容正确：配置（主题/文字/字体/旋律/语言）与 6 张 420×420 JPEG 照片全部写入（≤ 520 KB）',
    !!doc && doc.v === 1 && doc.c.theme === 'rose' && doc.c.l1 === '圣诞快乐，阿聪' && doc.c.to === 'Elena' && doc.c.font === 'kai' && doc.c.bgm === 'waltz' && doc.c.lang === 'es'
    && Array.isArray(doc.p) && doc.p.length === 6 && doc.p.every((u) => /^data:image\/jpeg;base64,/.test(u))
    && photoDims.length === 6 && photoDims.every((d) => d.w === 420 && d.h === 420) && docText.length <= 520000,
    JSON.stringify({ c: doc && doc.c, photos: photoDims.map((d) => `${d.w}x${d.h}:${Math.round(d.len / 1024)}K`), bytes: docText.length }));
  check('F9 短链与编辑链接几乎一样短（…/#s=<id>，≤ 70 字符；比内联纯享链接短两个数量级）',
    shortUrl === `${baseF}#s=${shortId}` && shortUrl.length <= 70 && shortUrl.length <= editUrlF.length + 5 && shortMeta === '',
    JSON.stringify({ shortUrl, len: shortUrl.length, editLen: editUrlF.length, inlineLen: inlineUrlF.length, meta: shortMeta }));
  await fp.screenshot({ path: path.join(OUT, '38-pure-share-short.png') });

  // 客户（全新上下文、无令牌、无本机配置）打开短链
  fmock.reqs.length = 0;
  const sctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await installShortRoutes(sctx);
  const sp = await sctx.newPage();
  const serrs = [];
  const sreqs = [];
  sp.on('pageerror', (e) => serrs.push(String(e)));
  sp.on('console', (m) => { if (m.type() === 'error') serrs.push('[console] ' + m.text()); });
  sp.on('request', (r) => { try { sreqs.push(new URL(r.url()).host); } catch (e) { /* ignore */ } });
  await sp.goto(shortUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 150000 });
  await sp.waitForFunction(() => window.__AURORA__.getState().photos === 6 && window.__AURORA__.photoInfo().length === 6, null, { timeout: 40000 });
  await sp.waitForTimeout(1200);
  await waitGathered(sp);
  const cust = await sp.evaluate(() => ({
    st: window.__AURORA__.getState(),
    shortMode: window.__AURORA__.shortLinkMode(),
    eyebrow: document.getElementById('eyebrowText').textContent,
    scatter: document.getElementById('scatterLabel').textContent,
    topbar: getComputedStyle(document.querySelector('.topbar')).display,
    panel: getComputedStyle(document.getElementById('panel')).display,
    hash: location.hash,
    savedCfg: localStorage.getItem('aurora.config'),
    savedToken: localStorage.getItem('aurora.share.token'),
    info: window.__AURORA__.photoInfo(),
  }));
  const rawHits = fmock.reqs.filter((r) => r.host === 'raw.githubusercontent.com');
  check('F10 客户打开短链：只用 raw 读取一次（无需登录、无令牌），纯享模式还原全部内容与 6 张 420px 照片，页面只连本站与 GitHub',
    cust.st.pure === true && cust.shortMode === true && cust.st.theme === 'rose' && cust.st.line1 === '圣诞快乐，阿聪' && cust.st.to === 'Elena' && cust.st.font === 'kai' && cust.st.bgm === 'waltz' && cust.st.lang === 'es' && cust.st.photos === 6
    && cust.info.length === 6 && cust.info.every((q) => q.visible && q.opacity >= 0.45) && cust.eyebrow === 'PARA ELENA · NAVIDAD 2026' && cust.scatter === 'Dispersar las luces'
    && cust.topbar === 'none' && cust.panel === 'none' && cust.hash === `#s=${shortId}` && cust.savedCfg === null && cust.savedToken === null
    && rawHits.length === 1 && fmock.reqs.every((r) => r.host === 'raw.githubusercontent.com')
    && sreqs.every((h) => h === BASE_HOST || h === 'raw.githubusercontent.com') && serrs.length === 0,
    JSON.stringify({ mode: cust.shortMode, theme: cust.st.theme, photos: cust.st.photos, eyebrow: cust.eyebrow, rawHits: rawHits.length, hosts: [...new Set(sreqs)], errs: serrs.slice(0, 2) }));
  await sp.screenshot({ path: path.join(OUT, '39-pure-short-customer.png') });

  // 点开挂饰看预览：短链模式下预览图是 420px 高清（内联 6 张版只有 32–80px）
  const spts = await sp.evaluate(() => ({ pts: window.__AURORA__.photoPoints(), w: window.innerWidth, h: window.innerHeight }));
  const sHit = spts.pts.filter((q) => q.y > 140 && q.y < spts.h - 160 && q.x > 60 && q.x < spts.w - 60).sort((a, b) => b.r - a.r)[0];
  let hd = null;
  if (sHit) {
    await sp.mouse.click(sHit.x, sHit.y);
    await sp.waitForFunction(() => !document.getElementById('photoLightbox').hidden, null, { timeout: 6000 }).catch(() => {});
    hd = await sp.evaluate(() => ({ open: window.__AURORA__.getState().photoPreview, w: document.getElementById('photoLightboxImg').naturalWidth, src: (document.getElementById('photoLightboxImg').getAttribute('src') || '').slice(0, 23) }));
  }
  check('F11 短链客户点开照片预览：预览图是 420×420 高清图（data:image/jpeg）', !!sHit && !!hd && hd.open && hd.w === 420 && hd.src === 'data:image/jpeg;base64,', JSON.stringify({ hd, hit: sHit && { r: sHit.r } }));
  await sctx.close();

  // 恶意 / 损坏的云端文档：文本只当文字显示，非法照片地址被丢弃
  const evilId = 'EvilDoc123';
  fmock.docs.set(evilId, JSON.stringify({
    v: 1,
    c: { theme: 'rose', l1: '<script>window.__xss=1</script>', l2: '<img src=x onerror="window.__xss=2">', to: '<b>Bob</b>', font: 'serif', size: 50, color: '#eef8ff', bgm: 'waltz', lang: 'en' },
    p: ['javascript:alert(1)', 'https://evil.example/x.jpg', 'data:image/png;base64,AAAA'],
    t: 1,
  }));
  const ectx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await installShortRoutes(ectx2);
  const xp = await ectx2.newPage();
  const xerrs = [];
  xp.on('pageerror', (e) => xerrs.push(String(e)));
  xp.on('console', (m) => { if (m.type() === 'error') xerrs.push('[console] ' + m.text()); });
  await xp.goto(BASE.replace(/index\.html.*$/, '') + `#s=${evilId}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await xp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 150000 });
  await xp.waitForTimeout(1500);
  const evil = await xp.evaluate(() => ({
    xss: typeof window.__xss,
    pure: window.__AURORA__.getState().pure,
    photos: window.__AURORA__.getState().photos,
    line1: document.getElementById('line1').textContent,
    line2: document.getElementById('line2').textContent,
    to: window.__AURORA__.getState().to,
    injected: document.querySelectorAll('#greeting script, #greeting img, #greeting b').length,
  }));
  check('F12 云端文档逐项校验：<script> / <img onerror> 只当文字显示，非法照片地址（javascript: / 外链 / png）全部丢弃',
    evil.xss === 'undefined' && evil.pure === true && evil.photos === 0 && /<script>/.test(evil.line1) && /<img/.test(evil.line2) && evil.to === '<b>Bob</b>' && evil.injected === 0 && xerrs.length === 0,
    JSON.stringify({ ...evil, errs: xerrs.slice(0, 2) }));
  await ectx2.close();

  // raw 不可达 / 报错时自动降级：raw → jsDelivr → GitHub API
  fmock.raw = 'abort'; fmock.jsdelivr = 'fail'; fmock.api = 'ok';
  fmock.reqs.length = 0;
  const fbctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await installShortRoutes(fbctx);
  const fbp = await fbctx.newPage();
  await fbp.goto(shortUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await fbp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 150000 });
  await fbp.waitForTimeout(800);
  const fb = await fbp.evaluate(() => ({ pure: window.__AURORA__.getState().pure, photos: window.__AURORA__.getState().photos, line1: window.__AURORA__.getState().line1 }));
  check('F13 raw 打不开时自动降级：raw → jsDelivr → GitHub API 依次重试，第三条通道成功仍能正常打开',
    fb.pure === true && fb.photos === 6 && fb.line1 === '圣诞快乐，阿聪'
    && fmock.reqs.map((r) => r.host).join(',') === 'raw.githubusercontent.com,cdn.jsdelivr.net,api.github.com'
    && /application\/vnd\.github\.raw/.test(fmock.reqs[2].accept),
    JSON.stringify({ fb, seq: fmock.reqs.map((r) => r.host) }));
  await fbctx.close();
  fmock.raw = 'ok'; fmock.jsdelivr = 'ok'; fmock.api = 'ok';

  // 不存在的短链：本地化错误页，不初始化 3D，也不继续试备用通道
  fmock.reqs.length = 0;
  const id404 = 'NoSuchId99';
  const zhctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN' });
  await installShortRoutes(zhctx);
  const zp = await zhctx.newPage();
  await zp.goto(BASE.replace(/index\.html.*$/, '') + `#s=${id404}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await zp.waitForFunction(() => window.__AURORA_SHORT_ERROR__, null, { timeout: 30000 }).catch(() => {});
  const zerr = await zp.evaluate(() => ({ status: document.getElementById('loaderStatus').textContent, note: document.getElementById('loaderNote').textContent, retry: !document.getElementById('loaderRetry').hidden, errClass: /is-error/.test(document.getElementById('loader').className), aurora: typeof window.__AURORA__, lang: document.documentElement.lang }));
  check('F14 短链不存在 / 已删除：中文错误页 + 重新加载按钮，不初始化 3D，也不再去试备用通道',
    zerr.status === '这份祝福链接已失效或暂时打不开' && /向发送者索取新的链接/.test(zerr.note) && zerr.retry && zerr.errClass && zerr.aurora === 'undefined' && zerr.lang === 'zh-CN'
    && fmock.reqs.length === 1 && fmock.reqs[0].host === 'raw.githubusercontent.com',
    JSON.stringify({ zerr, reqs: fmock.reqs.map((r) => r.host) }));
  await zhctx.close();

  const enctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
  await installShortRoutes(enctx);
  const enp = await enctx.newPage();
  await enp.goto(BASE.replace(/index\.html.*$/, '') + `#s=${id404}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await enp.waitForFunction(() => window.__AURORA_SHORT_ERROR__, null, { timeout: 30000 }).catch(() => {});
  const enErr = await enp.evaluate(() => ({ status: document.getElementById('loaderStatus').textContent, note: document.getElementById('loaderNote').textContent, lang: document.documentElement.lang }));
  check('F15 失效提示跟随浏览器语言（en-US → 英文）', enErr.status === 'This greeting link is invalid or expired' && /ask the sender for a new link/.test(enErr.note) && enErr.lang === 'en', JSON.stringify(enErr));
  await enctx.close();

  // 编辑页一键删除云端短链（按钮已隐藏，逻辑保留，用 DOM click 验证）
  await fp.evaluate(() => document.getElementById('shortRevoke').click());
  await fp.waitForFunction(() => /已删除|失败|HTTP/.test(document.getElementById('shortMeta').textContent), null, { timeout: 15000 });
  const rev = await fp.evaluate(() => ({ meta: document.getElementById('shortMeta').textContent, url: document.getElementById('shortUrl').value, revokeHidden: document.getElementById('shortRevoke').hidden, shortShare: window.__AURORA__.shortShare(), tokenKept: localStorage.getItem('aurora.share.token') }));
  const delRec = fmock.deletes.find((d) => d.id === shortId);
  check('F16 可一键删除云端短链：DELETE contents/s/<id>.json 带 sha 与分支，界面清空、提示已删除、令牌仍保留',
    !!delRec && delRec.sha === 'sha-' + shortId && delRec.branch === 'main' && !fmock.docs.has(shortId) && rev.url === '' && rev.revokeHidden && rev.shortShare === null && rev.meta === '' && rev.tokenKept === GOOD_TOKEN,
    JSON.stringify({ delRec, meta: rev.meta, url: rev.url, revokeHidden: rev.revokeHidden }));
  check('F17 短链流程全程无 JS 异常（编辑页无未捕获异常与意外控制台错误）',
    fpageerrs.length === 0 && ferrs.filter((e) => !/Failed to load resource/.test(e)).length === 0,
    JSON.stringify({ pageerrs: fpageerrs.slice(0, 2), others: ferrs.filter((e) => !/Failed to load resource/.test(e)).slice(0, 2) }));
  await fctx.close();

  // ================= 共享短链中转（relay/）：同事电脑零配置、无需令牌 =================
  // 模拟中转服务（relay/README.md 的接口契约）：POST {op:'share'|'delete'}。
  // 真实中转（Worker / 云函数 / PHP）的校验与 GitHub 转发逻辑由 .tmp_relay/test-relay.mjs 与真实部署验证。
  const RELAY_URL = 'https://relay.aurora.test/relay';
  const rmock = { posts: [], mode: 'ok', docs: new Map(), seq: 0 };
  const installRelayRoutes = async (context) => {
    await context.route((u) => u.href.startsWith('https://relay.aurora.test/'), async (route) => {
      const req = route.request();
      const headers = { 'access-control-allow-origin': req.headers()['origin'] || '*', 'content-type': 'application/json' };
      if (req.method() === 'GET') return route.fulfill({ status: 200, headers, body: JSON.stringify({ ok: true, service: 'aurora-share-relay', version: 1 }) });
      let body = null;
      try { body = JSON.parse(req.postData() || '{}'); } catch (err) { /* ignore */ }
      rmock.posts.push({ op: body && body.op, body, auth: req.headers()['authorization'] || '', ct: req.headers()['content-type'] || '' });
      if (rmock.mode === 'abort') return route.abort('failed');
      if (rmock.mode === 'fail') return route.fulfill({ status: 502, headers, body: JSON.stringify({ ok: false, error: 'github-error' }) });
      if (!body) return route.fulfill({ status: 400, headers, body: JSON.stringify({ ok: false, error: 'bad-request' }) });
      if (body.op === 'share') {
        rmock.seq += 1;
        const id = 'RelayId' + String(rmock.seq).padStart(3, '0');
        const dk = 'dk-' + id + '-secret';
        rmock.docs.set(id, { doc: body.doc, dk });
        fmock.docs.set(id, JSON.stringify(body.doc)); // 等价于中转写入 GitHub，客户读取通道照旧
        return route.fulfill({ status: 200, headers, body: JSON.stringify({ ok: true, id, dk }) });
      }
      if (body.op === 'delete') {
        const rec = rmock.docs.get(body.id);
        if (!rec || rec.dk !== body.dk) return route.fulfill({ status: 403, headers, body: JSON.stringify({ ok: false, error: 'bad-key' }) });
        rmock.docs.delete(body.id);
        fmock.docs.delete(body.id);
        return route.fulfill({ status: 200, headers, body: JSON.stringify({ ok: true }) });
      }
      return route.fulfill({ status: 400, headers, body: JSON.stringify({ ok: false, error: 'bad-op' }) });
    });
  };

  const gctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await installRelayRoutes(gctx);
  await gctx.addInitScript((u) => { window.AURORA_SHARE_RELAY = u; }, RELAY_URL);
  const gp = await gctx.newPage();
  const gerrs = [];
  gp.on('pageerror', (e) => gerrs.push(String(e)));
  gp.on('console', (m) => { if (m.type() === 'error') gerrs.push('[console] ' + m.text()); });
  await gp.goto(BASE, { waitUntil: 'domcontentloaded' });
  await gp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 150000 });
  await gp.setInputFiles('#inputPhoto', [path.join(FIX, 'photo1.jpg')]);
  await gp.waitForFunction(() => window.__AURORA__.getState().photos === 1, null, { timeout: 90000 });
  await gp.click('#btnShare');
  await gp.waitForFunction(() => !document.getElementById('shareModal').hidden, null, { timeout: 60000 });
  await gp.waitForFunction(() => document.getElementById('pureUrl').value.length > 10, null, { timeout: 90000 });
  const gUi = await gp.evaluate(() => ({
    setupHidden: document.getElementById('shortSetup').hidden,
    meta: document.getElementById('shortMeta').textContent,
    token: localStorage.getItem('aurora.share.token'),
    revokeHidden: document.getElementById('shortRevoke').hidden,
  }));
  check('G1 接入共享中转后：分享弹层隐藏令牌设置、无需任何配置，也不要求本机保存过令牌',
    gUi.setupHidden === true && /无需任何设置/.test(gUi.meta) && gUi.token === null && gUi.revokeHidden === true,
    JSON.stringify(gUi));

  await gp.click('#shortCreate');
  await gp.waitForFunction(() => document.getElementById('shortUrl').value.startsWith('http') || /生成失败|短链服务返回错误|无法连接短链服务/.test(document.getElementById('shortMeta').textContent), null, { timeout: 90000 });
  const gUrl = await gp.inputValue('#shortUrl');
  const gMeta = await gp.textContent('#shortMeta');
  const gState = await gp.evaluate(() => ({ share: window.__AURORA__.shortShare(), revokeHidden: document.getElementById('shortRevoke').hidden, meta: document.getElementById('shortMeta').textContent }));
  const gSharePost = rmock.posts.filter((p) => p.op === 'share')[0];
  const gId = (gUrl.split('#s=')[1] || '').trim();
  const gPhoto = gSharePost && gSharePost.body && gSharePost.body.doc ? await gp.evaluate(async (u) => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = u; });
    return { w: img.naturalWidth, h: img.naturalHeight };
  }, gSharePost.body.doc.p[0]) : null;
  check('G2 未配令牌也能生成短链：仅向共享中转 POST 一次（op=share，无 Authorization，text/plain），拿回 id / 删除密钥并显示短链',
    !!gSharePost && gSharePost.auth === '' && /text\/plain/.test(gSharePost.ct) && rmock.posts.length === 1
    && /^[A-Za-z0-9]{10}$/.test(gId) && gUrl.length <= 70 && gMeta === ''
    && gState.revokeHidden === true && gState.share && gState.share.via === 'relay' && /^dk-/.test(gState.share.dk || '')
    && gSharePost.body.doc.v === 1 && Array.isArray(gSharePost.body.doc.p) && gSharePost.body.doc.p.length === 1 && !!gPhoto && gPhoto.w === 420 && gPhoto.h === 420,
    JSON.stringify({ gUrl, gMeta, share: gState.share && { id: gState.share.id, via: gState.share.via, hasDk: !!gState.share.dk }, photo: gPhoto, posts: rmock.posts.length }));
  await gp.screenshot({ path: path.join(OUT, '40-pure-share-relay.png') });

  // 客户照旧从 raw 读取（全新上下文、无令牌、无中转参与）
  fmock.reqs.length = 0;
  const g2ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await installShortRoutes(g2ctx);
  const g2p = await g2ctx.newPage();
  const g2errs = [];
  g2p.on('pageerror', (e) => g2errs.push(String(e)));
  g2p.on('console', (m) => { if (m.type() === 'error') g2errs.push('[console] ' + m.text()); });
  await g2p.goto(gUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await g2p.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 150000 });
  await g2p.waitForFunction(() => window.__AURORA__.getState().photos === 1 && window.__AURORA__.photoInfo().length === 1, null, { timeout: 40000 });
  await waitGathered(g2p);
  await g2p.waitForTimeout(500);
  const gcust = await g2p.evaluate(() => ({
    st: window.__AURORA__.getState(), pure: window.__AURORA__.getState().pure, shortMode: window.__AURORA__.shortLinkMode(),
    info: window.__AURORA__.photoInfo(), eyebrow: document.getElementById('eyebrowText').textContent, hash: location.hash,
  }));
  check('G3 经中转生成的短链，客户打开与直连版完全一致：只读一次 raw，纯享页还原 1 张 420px 照片与默认眉题 Daylight',
    gcust.pure === true && gcust.shortMode === true && gcust.st.photos === 1 && gcust.info.length === 1 && gcust.info[0].visible && /DAYLIGHT/.test(gcust.eyebrow)
    && gcust.hash === `#s=${gId}` && fmock.reqs.filter((r) => r.host === 'raw.githubusercontent.com').length === 1
    && rmock.posts.filter((p) => p.op === 'share').length === 1 && g2errs.length === 0,
    JSON.stringify({ photos: gcust.st.photos, eyebrow: gcust.eyebrow, raw: fmock.reqs.length, errs: g2errs.slice(0, 2) }));
  await g2ctx.close();

  // 删除：凭生成时拿到的 dk，经中转删除，同样不需要令牌（按钮已隐藏，用 DOM click 验证）
  await gp.evaluate(() => document.getElementById('shortRevoke').click());
  await gp.waitForFunction(() => /已删除|失败|错误|无法连接/.test(document.getElementById('shortMeta').textContent), null, { timeout: 20000 });
  const gRev = await gp.evaluate(() => ({ meta: document.getElementById('shortMeta').textContent, url: document.getElementById('shortUrl').value, revokeHidden: document.getElementById('shortRevoke').hidden, share: window.__AURORA__.shortShare(), token: localStorage.getItem('aurora.share.token') }));
  const gDelPost = rmock.posts.filter((p) => p.op === 'delete').pop();
  check('G4 删除云端短链走中转：POST op=delete 带 id 与 dk（无令牌），云端文件已删，界面清空并提示已删除',
    !!gDelPost && gDelPost.auth === '' && gDelPost.body.id === gId && gDelPost.body.dk === `dk-${gId}-secret`
    && rmock.docs.size === 0 && !fmock.docs.has(gId) && gRev.url === '' && gRev.revokeHidden === true && gRev.share === null
    && gRev.meta === '' && gRev.token === null,
    JSON.stringify({ del: gDelPost && { id: gDelPost.body.id, dkOk: gDelPost.body.dk === `dk-${gId}-secret` }, meta: gRev.meta }));

  // 中转上游异常 / 连不上：给出明确中文提示，不残留半条短链
  rmock.mode = 'fail';
  await gp.click('#shortCreate');
  await gp.waitForFunction(() => /短链服务返回错误|失败|无法连接/.test(document.getElementById('shortMeta').textContent), null, { timeout: 90000 });
  const gFail = await gp.evaluate(() => ({ meta: document.getElementById('shortMeta').textContent, url: document.getElementById('shortUrl').value, revokeHidden: document.getElementById('shortRevoke').hidden }));
  check('G5 中转上游出错（GitHub 写入失败）：提示「短链服务返回错误」且不显示半截短链',
    /短链服务返回错误/.test(gFail.meta) && gFail.url === '' && gFail.revokeHidden === true,
    JSON.stringify(gFail));
  rmock.mode = 'abort';
  await gp.click('#shortCreate');
  await gp.waitForFunction(() => /无法连接短链服务|失败|错误/.test(document.getElementById('shortMeta').textContent), null, { timeout: 90000 });
  const gAbort = await gp.evaluate(() => ({ meta: document.getElementById('shortMeta').textContent, url: document.getElementById('shortUrl').value, inlineLen: document.getElementById('pureUrl').value.length }));
  check('G6 中转连不上（网络错误）：提示「无法连接短链服务」，离线内联版仍可正常使用',
    /无法连接短链服务/.test(gAbort.meta) && gAbort.url === '' && gAbort.inlineLen > 10,
    JSON.stringify(gAbort));
  rmock.mode = 'ok';
  check('G7 中转流程全程无 JS 异常与意外控制台错误',
    gerrs.filter((e) => !/Failed to load resource/.test(e)).length === 0,
    JSON.stringify(gerrs.filter((e) => !/Failed to load resource/.test(e)).slice(0, 2)));
  await gctx.close();

  // ================= 一键配置链接（#setup=<token>）：同事电脑不用粘贴令牌，点一次即可生成高清短链 =================
  const SETUP_TOKEN = 'github_pat_Zz98Yy76Xx54Ww32Vv10Uu98Tt76Ss54';
  const baseRoot = new URL(BASE).origin + new URL(BASE).pathname.replace(/\/index\.html?$/i, '/');
  const honey = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await installShortRoutes(honey);
  const hopen = await honey.newPage();
  const hoErrs = [];
  hopen.on('pageerror', (e) => hoErrs.push(String(e)));
  hopen.on('console', (m) => { if (m.type() === 'error') hoErrs.push('[console] ' + m.text()); });
  await hopen.goto(BASE, { waitUntil: 'domcontentloaded' });
  await hopen.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  // 模拟业务本机已保存令牌（正式流程是在「短链设置」里保存并校验过）
  await hopen.evaluate((t) => localStorage.setItem('aurora.share.token', t), SETUP_TOKEN);
  await hopen.click('#btnShare');
  await hopen.waitForFunction(() => !document.getElementById('shareModal').hidden && document.getElementById('pureUrl').value.length > 10, null, { timeout: 90000 });
  const hOwner0 = await hopen.evaluate(() => ({
    makeShown: !document.getElementById('setupLinkMake').hidden && document.getElementById('setupLinkMake').getBoundingClientRect().width > 0,
    rowHidden: document.getElementById('setupLinkRow').hidden,
  }));
  await hopen.click('#setupLinkMake');
  const hOwner = await hopen.evaluate(() => ({
    link: document.getElementById('setupLink').value,
    rowHidden: document.getElementById('setupLinkRow').hidden,
    meta: document.getElementById('setupLinkMeta').textContent,
    makeShown: !document.getElementById('setupLinkMake').hidden,
    hash: location.hash,
  }));
  check('H1 已保存令牌时分享弹层出现「生成一键配置链接」：生成 <站点根>/#setup=<token>，带保密提醒且不显示在地址栏',
    hOwner0.makeShown && hOwner0.rowHidden && hOwner.makeShown && !hOwner.rowHidden && hOwner.link === `${baseRoot}#setup=${SETUP_TOKEN}`
    && hOwner.meta.includes('只私下发给同事') && /打开一次/.test(hOwner.meta) && hOwner.hash === ''
    && hoErrs.length === 0,
    JSON.stringify({ link: hOwner.link.replace(/github_pat_.*/, 'github_pat_<token>'), baseRoot, errs: hoErrs.slice(0, 2) }));
  await hopen.screenshot({ path: path.join(OUT, '41-pure-setup-link.png') });
  await honey.close();

  // 同事端：全新浏览器（无令牌、无定制），点开配置链接一次
  fmock.reqs.length = 0;
  const hctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await installShortRoutes(hctx);
  const hp = await hctx.newPage();
  const herrs = [];
  const hreqs = [];
  hp.on('pageerror', (e) => herrs.push(String(e)));
  hp.on('console', (m) => { if (m.type() === 'error') herrs.push('[console] ' + m.text()); });
  hp.on('request', (r) => hreqs.push(r.url()));
  await hp.goto(hOwner.link, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await hp.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  const hCol = await hp.evaluate(() => ({
    token: localStorage.getItem('aurora.share.token'),
    applied: window.__AURORA__.setupLinkApplied(),
    hash: location.hash, href: location.href,
    st: window.__AURORA__.getState(),
    pure: window.__AURORA__.getState().pure,
    shortMode: window.__AURORA__.shortLinkMode(),
    setupField: window.__AURORA__.setupLink(),
  }));
  check('H2 同事浏览器打开一键配置链接：令牌自动保存、地址栏里的 #setup= 已清理、按普通编辑页加载（不误入纯享）',
    hCol.token === SETUP_TOKEN && hCol.applied === SETUP_TOKEN && hCol.hash === '' && !/setup=/.test(hCol.href)
    && hCol.pure === false && hCol.shortMode === false && hCol.st.mode === 'edit' && hCol.st.photos === 0
    && hCol.setupField === '' && hreqs.every((u) => !u.includes('github_pat_')),
    JSON.stringify({ tokenTail: hCol.token ? hCol.token.slice(-4) : null, applied: !!hCol.applied, hash: hCol.hash, href: hCol.href, mode: hCol.st.mode }));

  // 同事直接点「生成短链」，不再粘贴任何东西
  await hp.click('#btnShare');
  await hp.waitForFunction(() => !document.getElementById('shareModal').hidden && document.getElementById('pureUrl').value.length > 10, null, { timeout: 90000 });
  const hUi = await hp.evaluate(() => ({
    makeShown: !document.getElementById('setupLinkMake').hidden && document.getElementById('setupLinkMake').getBoundingClientRect().width > 0,
    setupShown: !document.getElementById('shortSetup').hidden && document.getElementById('shortSetup').getBoundingClientRect().height > 0,
    createLabel: document.getElementById('shortCreate').textContent,
    meta: document.getElementById('shortMeta').textContent,
    tokenState: document.getElementById('shortTokenState').textContent,
    tokenInput: document.getElementById('shortToken').value,
  }));
  await hp.click('#shortCreate');
  await hp.waitForFunction(() => /^http/.test(document.getElementById('shortUrl').value) || /失败|错误|权限|令牌|无法连接/.test(document.getElementById('shortMeta').textContent), null, { timeout: 90000 });
  const hGen = await hp.evaluate(() => ({
    url: document.getElementById('shortUrl').value,
    meta: document.getElementById('shortMeta').textContent,
    share: window.__AURORA__.shortShare(),
    revokeHidden: document.getElementById('shortRevoke').hidden,
    token: localStorage.getItem('aurora.share.token'),
  }));
  const hPut = fmock.reqs.filter((r) => r.method === 'PUT')[0];
  check('H3 同事端（从配置链接进入）分享弹层只保留「生成分享链接」板块：没有「生成一键配置链接」与「短链设置」，点「生成链接」直接 PUT 云端并得到 #s= 短链',
    !hUi.makeShown && !hUi.setupShown && hUi.createLabel === '生成链接' && hUi.meta === '' && hUi.tokenState === '' && hUi.tokenInput === ''
    && !!hPut && hPut.auth === `Bearer ${SETUP_TOKEN}` && hGen.url === `${baseRoot}#s=${hGen.share && hGen.share.id}`
    && /^[A-Za-z0-9]{10}$/.test((hGen.share && hGen.share.id) || '') && hGen.revokeHidden && hGen.meta === ''
    && hGen.token === SETUP_TOKEN && herrs.filter((e) => !/Failed to load resource/.test(e)).length === 0
    && hreqs.every((u) => !u.includes('github_pat_')),
    JSON.stringify({ urlLen: hGen.url.length, meta: hGen.meta, put: !!hPut, errs: herrs.slice(0, 2) }));

  // 格式不对的「配置链接」不能把垃圾写进 localStorage
  const hbadctx = await browser.newContext({ viewport: { width: 1024, height: 700 } });
  await installShortRoutes(hbadctx);
  const hbad = await hbadctx.newPage();
  await hbad.goto(`${baseRoot}#setup=not-a-token`, { waitUntil: 'domcontentloaded' });
  await hbad.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout: 90000 });
  const hBad = await hbad.evaluate(() => ({ token: localStorage.getItem('aurora.share.token'), pure: window.__AURORA__.getState().pure, applied: window.__AURORA__.setupLinkApplied() }));
  check('H4 伪造 / 格式错误的 #setup= 链接被忽略：不写 localStorage、不进入纯享模式',
    hBad.token === null && hBad.pure === false && hBad.applied === '',
    JSON.stringify(hBad));
  await hbadctx.close();
  await hctx.close();

  await browser.close();
  const passed = results.filter((r) => r.pass).length;
  console.log(`\nSUMMARY ${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 2);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
