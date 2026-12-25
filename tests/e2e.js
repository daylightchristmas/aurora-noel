/* eslint-disable no-console */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8137/index.html';
const SHOTS = path.resolve(__dirname, '../screenshots');
const FIX = path.resolve(__dirname, 'fixtures');
const CHROME = process.env.CHROME_PATH;
const ARGS = ['--ignore-gpu-blocklist', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];

const results = [];
let failures = 0;
function check(name, cond, detail = '') {
  const ok = !!cond;
  if (!ok) failures++;
  results.push({ name, ok, detail: String(detail).slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + String(detail).slice(0, 300) : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage(browser, opts = {}) {
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    isMobile: !!opts.isMobile,
    hasTouch: !!opts.hasTouch,
    userAgent: opts.ua,
    acceptDownloads: true,
    ...(opts.contextOpts || {}),
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[console.error] ${m.text()}`);
  });
  page.on('requestfailed', (r) => {
    const u = r.url();
    if (!u.includes('favicon')) errors.push(`[requestfailed] ${u} ${r.failure() && r.failure().errorText}`);
  });
  if (opts.init) await opts.init(context, page);
  return { context, page, errors };
}

async function waitReady(page, timeout = 45000) {
  await page.waitForFunction(() => window.__AURORA__ && window.__AURORA__.getState().ready, null, { timeout });
}
async function getState(page) {
  return page.evaluate(() => window.__AURORA__.getState());
}
async function waitTree(page, timeout = 16000) {
  // 进入页面默认停在 LOGO 散开态（不自动变形），需要树时先点一次按钮让它聚合成树
  const t = await page.evaluate(() => window.__AURORA__ && window.__AURORA__.getState().scatterTarget);
  if (t === 1) await page.click('#btnScatter');
  await page.waitForFunction(() => {
    const s = window.__AURORA__ && window.__AURORA__.getState();
    return s && s.scatterTarget === 0 && s.scatter < 0.02;
  }, null, { timeout });
}
async function blur(page) {
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
}
async function ensurePanelOpen(page) {
  const open = await page.evaluate(() => document.getElementById('panel').classList.contains('open'));
  if (!open) {
    await page.click('#btnSettings');
    await page.waitForFunction(() => document.getElementById('panel').classList.contains('open'));
    await sleep(550);
  }
}
async function ensurePanelClosed(page) {
  const open = await page.evaluate(() => document.getElementById('panel').classList.contains('open'));
  if (open) {
    await page.click('#btnPanelClose');
    await sleep(600);
  }
}
async function setRange(page, selector, value) {
  await page.evaluate(({ selector, value }) => {
    const el = document.querySelector(selector);
    el.value = String(value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, { selector, value });
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME || undefined, args: ARGS });
  const metrics = {};

  // ============================================================ A. DESKTOP
  console.log('\n=== A. 桌面端 (Chromium headless, 1440x900) ===');
  {
    const { context, page, errors } = await newPage(browser);
    const t0 = Date.now();
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitReady(page);
    metrics.readyMs = Date.now() - t0;
    check('A1 首屏加载并进入 ready', true, `${metrics.readyMs} ms`);

    let s = await getState(page);
    check('A2 默认配置正确', s.theme === 'aurora' && s.font === 'serif' && s.fontSize === 50 && s.particles === 24000,
      `theme=${s.theme} font=${s.font} size=${s.fontSize} particles=${s.particles} snow=${s.snow}`);

    await sleep(2200);
    s = await getState(page);
    const stayScatter = s.scatterTarget === 1 && s.scatter > 0.9;
    await waitTree(page);
    s = await getState(page);
    check('A3 进入页面保持 LOGO 散开界面不自动变形，点按钮后才聚合成树', stayScatter && s.scatterTarget === 0 && s.scatter < 0.02, `stay=${stayScatter} after=${s.scatter}`);
    await page.screenshot({ path: path.join(SHOTS, '01-desktop-tree.png') });

    // 鼠标旋转
    const v0 = (await getState(page)).view;
    await page.mouse.move(720, 600);
    await page.mouse.down();
    await page.mouse.move(920, 560, { steps: 14 });
    await page.mouse.up();
    await sleep(350);
    const v1 = (await getState(page)).view;
    check('A4 鼠标拖拽旋转视角', Math.abs(v1.theta - v0.theta) > 0.3, `theta ${v0.theta} → ${v1.theta}`);

    // 滚轮缩放
    await page.mouse.move(720, 500);
    await page.mouse.wheel(0, -600);
    await sleep(450);
    const v2 = (await getState(page)).view;
    check('A5 滚轮缩放', v2.zoom < 0.95, `zoom ${v1.zoom} → ${v2.zoom}`);

    await blur(page);
    await page.keyboard.press('r');
    await sleep(500);
    const v3 = (await getState(page)).view;
    check('A6 R 键重置视角', Math.abs(v3.theta - 0.16) < 0.02 && Math.abs(v3.zoom - 1) < 0.02, `theta=${v3.theta} zoom=${v3.zoom} elev=${v3.elev}`);

    // 按钮散开
    await page.click('#btnScatter');
    await page.waitForFunction(() => window.__AURORA__.getState().scatter > 0.9, null, { timeout: 12000 }).catch(() => {});
    s = await getState(page);
    check('A7 点击按钮 → 粒子散开', s.scatterTarget === 1 && s.scatter > 0.9, `scatter=${s.scatter}`);
    await page.screenshot({ path: path.join(SHOTS, '02-desktop-scattered.png') });

    // 空格键聚合（先移除焦点，确保走全局快捷键）
    await blur(page);
    await page.keyboard.press('Space');
    await waitTree(page);
    s = await getState(page);
    check('A8 空格键 → 重新聚合为树', s.scatterTarget === 0 && s.scatter < 0.05, `scatter=${s.scatter}`);
    await sleep(300);
    await page.screenshot({ path: path.join(SHOTS, '03-desktop-regathered.png') });

    // 面板
    await page.click('#btnSettings');
    await page.waitForFunction(() => document.getElementById('panel').classList.contains('open'));
    await sleep(650);
    const chipCount = await page.locator('.theme-chip').count();
    check('A9 定制面板可打开，包含 5 套主题', chipCount === 5, `chips=${chipCount}`);
    await page.screenshot({ path: path.join(SHOTS, '04-desktop-panel.png') });

    // 主题切换
    await page.click('.theme-chip[data-theme="rose"]');
    await sleep(700);
    s = await getState(page);
    check('A10 点击切换主题「粉色梦幻」', s.theme === 'rose', `theme=${s.theme}`);
    await page.screenshot({ path: path.join(SHOTS, '05-desktop-theme-rose.png') });

    // 文字 / 字体 / 字号 / 颜色
    await page.fill('#inputTo', '阿聪');
    await page.fill('#inputLine1', '愿极光替你披上新衣');
    await page.fill('#inputLine2', '圣诞快乐，得偿所愿');
    await page.selectOption('#selectFont', 'kai');
    await setRange(page, '#rangeSize', 64);
    await page.click('.swatch[data-color="#ffe2ad"]');
    await sleep(500);
    s = await getState(page);
    const dom = await page.evaluate(() => {
      const l1 = document.getElementById('line1');
      const cs = getComputedStyle(l1);
      return {
        eyebrow: document.getElementById('eyebrowText').textContent,
        line1: l1.textContent, line2: document.getElementById('line2').textContent,
        font: cs.fontFamily, size: cs.fontSize, color: cs.color, weight: cs.fontWeight,
      };
    });
    check('A11 自定义两行祝福 / 收礼对象实时生效',
      s.line1 === '愿极光替你披上新衣' && s.line2 === '圣诞快乐，得偿所愿' && dom.eyebrow.includes('阿聪'),
      `eyebrow="${dom.eyebrow}"`);
    check('A12 自定义字体 / 字号 / 颜色生效',
      dom.font.includes('KaiTi') && dom.size === '64px' && dom.color === 'rgb(255, 226, 173)' && s.color === '#ffe2ad',
      `font=${dom.font.split(',')[0]} size=${dom.size} color=${dom.color}`);

    // 超长文字自动缩小
    const longText = '圣诞快乐愿你被这世界温柔以待岁岁平安喜乐顺遂';
    await setRange(page, '#rangeSize', 80);
    await page.fill('#inputLine1', longText);
    await sleep(400);
    const fit = await page.evaluate(() => {
      const l1 = document.getElementById('line1');
      return { fs: parseFloat(getComputedStyle(l1).fontSize), sw: l1.scrollWidth, cw: document.getElementById('greeting').clientWidth - 28, text: l1.textContent };
    });
    check('A13 22 字长文本自动缩小保持单行', fit.text.length === 22 && fit.sw <= fit.cw + 1 && fit.fs < 80,
      `fontSize=${fit.fs}px scrollW=${fit.sw} maxW=${fit.cw}`);
    await page.fill('#inputLine1', '愿极光替你披上新衣');
    await page.fill('#inputLine2', '圣诞快乐，得偿所愿');
    await setRange(page, '#rangeSize', 64);
    await sleep(300);
    await ensurePanelClosed(page);
    await sleep(400);
    await page.screenshot({ path: path.join(SHOTS, '06-desktop-custom-typography.png') });

    // 主题回冰雪极光（键盘 1）
    await blur(page);
    await page.keyboard.press('1');
    await sleep(650);
    s = await getState(page);
    check('A14 数字键 1–5 切换主题', s.theme === 'aurora', `theme=${s.theme}`);

    // 照片挂饰
    await ensurePanelOpen(page);
    await page.setInputFiles('#inputPhoto', [path.join(FIX, 'photo1.jpg'), path.join(FIX, 'photo2.jpg')]);
    await sleep(1800);
    s = await getState(page);
    const thumbs = await page.locator('#photoThumbs .thumb').count();
    check('A15 上传 2 张照片 → 生成照片挂饰与缩略图', s.photos === 2 && thumbs === 2, `photos=${s.photos} thumbs=${thumbs}`);
    await ensurePanelClosed(page);
    await sleep(900);
    await page.screenshot({ path: path.join(SHOTS, '07-desktop-photo-ornaments.png') });

    // 刷新后照片 / 配置仍在（IndexedDB + localStorage）
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitReady(page);
    await page.waitForFunction(() => window.__AURORA__.getState().photos === 2, null, { timeout: 8000 }).catch(() => {});
    await waitTree(page);
    s = await getState(page);
    const thumbsAfter = await page.locator('#photoThumbs .thumb').count();
    check('A16 刷新后本机恢复照片与定制配置',
      s.photos === 2 && thumbsAfter === 2 && s.theme === 'aurora' && s.line1 === '愿极光替你披上新衣' && s.font === 'kai' && s.fontSize === 64 && s.to === '阿聪',
      `photos=${s.photos} theme=${s.theme} font=${s.font} size=${s.fontSize} to=${s.to}`);

    // 移除一张照片
    await ensurePanelOpen(page);
    await page.click('#photoThumbs .thumb-remove');
    await sleep(800);
    s = await getState(page);
    check('A17 移除照片挂饰', s.photos === 1 && (await page.locator('#photoThumbs .thumb').count()) === 1, `photos=${s.photos}`);

    // 音乐
    await page.setInputFiles('#inputMusic', path.join(FIX, 'music.wav'));
    await sleep(900);
    s = await getState(page);
    check('A18 上传背景音乐并显示播放器', s.music === 'music.wav' && s.musicPaused === true, `music=${s.music} paused=${s.musicPaused}`);
    await page.click('#btnMusicPlay');
    await sleep(800);
    s = await getState(page);
    check('A19 点击播放按钮 → 音乐播放', s.musicPaused === false, `paused=${s.musicPaused}`);
    await page.screenshot({ path: path.join(SHOTS, '08-desktop-panel-music.png') });
    await page.click('#btnMusic');
    await sleep(500);
    s = await getState(page);
    check('A20 顶栏音乐按钮暂停', s.musicPaused === true, `paused=${s.musicPaused}`);
    await page.click('#btnMusic');
    await sleep(600);
    s = await getState(page);
    check('A21 顶栏音乐按钮再次播放', s.musicPaused === false, `paused=${s.musicPaused}`);
    await page.click('#btnMusic');
    await sleep(300);
    await ensurePanelClosed(page);

    // 刷新后音乐恢复（暂停态）
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitReady(page);
    await page.waitForFunction(() => window.__AURORA__.getState().music === 'music.wav', null, { timeout: 8000 }).catch(() => {});
    s = await getState(page);
    check('A22 刷新后本机恢复音乐（保持暂停）', s.music === 'music.wav' && s.musicPaused === true, `music=${s.music} paused=${s.musicPaused}`);
    await waitTree(page);

    // PNG 导出
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('#btnSave')]);
    const pngPath = path.join(SHOTS, '09-export-from-button.png');
    await dl.saveAs(pngPath);
    const sizeKB = Math.round(fs.statSync(pngPath).size / 1024);
    check('A23 点击存图 → 下载 PNG', /^daylight-furniture-\d{8}-\d{6}\.png$/.test(dl.suggestedFilename()) && sizeKB > 100,
      `${dl.suggestedFilename()} · ${sizeKB} KB`);

    await blur(page);
    const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.keyboard.press('s')]);
    const png2 = path.join(SHOTS, '10-export-from-shortcut.png');
    await dl2.saveAs(png2);
    check('A24 S 键导出 PNG', fs.statSync(png2).size > 50000, `${dl2.suggestedFilename()} · ${Math.round(fs.statSync(png2).size / 1024)} KB`);

    // 分享链接
    await page.click('#btnShare');
    await page.waitForFunction(() => !document.getElementById('shareModal').hidden);
    await sleep(350);
    await page.screenshot({ path: path.join(SHOTS, '11-desktop-share-modal.png') });
    const shareUrl = await page.inputValue('#shareUrl');
    check('A25 生成分享链接（超短 hash：只写非默认字段，中文文案压缩，不再写 v=1 与默认主题/字号/颜色）', /font=kai/.test(shareUrl) && /size=64/.test(shareUrl) && /color=ffe2ad/.test(shareUrl) && /[#&]to=\*[A-Za-z0-9_-]+/.test(shareUrl) && !/[#&]v=1/.test(shareUrl) && !/theme=/.test(shareUrl) && !shareUrl.includes('ph='), shareUrl.slice(shareUrl.indexOf('#')));
    const noteVisible = await page.evaluate(() => { const el = document.querySelector('#shareModal .modal-note'); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    const shareUi = await page.evaluate(() => ({ create: document.getElementById('shortCreate').textContent, copy: document.getElementById('shortCopy').textContent }));
    check('A26 分享弹层已精简：去掉底部隐私说明，按钮为「生成链接 / 复制链接」', !noteVisible && shareUi.create === '生成链接' && shareUi.copy === '复制链接', JSON.stringify({ noteVisible, shareUi }));
    await page.click('#shareClose');

    // 新会话打开分享链接
    {
      const fresh = await newPage(browser);
      await fresh.page.goto(shareUrl, { waitUntil: 'domcontentloaded' });
      await waitReady(fresh.page);
      await waitTree(fresh.page);
      const rs = await getState(fresh.page);
      check('A27 分享链接在新会话完整还原配置',
        rs.theme === 'aurora' && rs.line1 === '愿极光替你披上新衣' && rs.line2 === '圣诞快乐，得偿所愿' && rs.to === '阿聪'
        && rs.font === 'kai' && rs.fontSize === 64 && rs.color === '#ffe2ad',
        JSON.stringify({ theme: rs.theme, line1: rs.line1, line2: rs.line2, to: rs.to, font: rs.font, size: rs.fontSize, color: rs.color }));
      check('A28 分享链接不携带照片与音乐', rs.photos === 0 && rs.music === null, `photos=${rs.photos} music=${rs.music}`);
      const title = await fresh.page.evaluate(() => ({
        l1: document.getElementById('line1').textContent,
        l2: document.getElementById('line2').textContent,
        eyebrow: document.getElementById('eyebrowText').textContent,
        fs: getComputedStyle(document.getElementById('line1')).fontSize,
        color: getComputedStyle(document.getElementById('line1')).color,
      }));
      check('A29 分享还原后的页面文字与样式一致',
        title.l1 === '愿极光替你披上新衣' && title.l2 === '圣诞快乐，得偿所愿' && title.eyebrow.includes('阿聪') && title.fs === '64px' && title.color === 'rgb(255, 226, 173)',
        JSON.stringify(title));
      await fresh.page.screenshot({ path: path.join(SHOTS, '12-desktop-share-restored.png') });
      check('A30 新会话无页面报错', fresh.errors.filter((e) => !/GL Driver|ReadPixels/.test(e)).length === 0, fresh.errors.join(' | '));
      await fresh.context.close();
    }

    // 查看模态
    await page.click('#btnSettings');
    await sleep(500);
    await page.click('.theme-chip[data-theme="oriental"]');
    await sleep(500);
    await page.click('.theme-chip[data-theme="cyber"]');
    await sleep(500);
    await ensurePanelClosed(page);
    await sleep(700);
    await page.screenshot({ path: path.join(SHOTS, '13-desktop-theme-cyber.png') });
    // 主题截图：gold / oriental
    await page.click('#btnSettings');
    await sleep(450);
    await page.click('.theme-chip[data-theme="gold"]');
    await sleep(600);
    await ensurePanelClosed(page);
    await sleep(500);
    await page.screenshot({ path: path.join(SHOTS, '14-desktop-theme-gold.png') });
    await page.click('#btnSettings');
    await sleep(450);
    await page.click('.theme-chip[data-theme="oriental"]');
    await sleep(600);
    await ensurePanelClosed(page);
    await sleep(500);
    await page.screenshot({ path: path.join(SHOTS, '15-desktop-theme-oriental.png') });

    // 性能采样（软件渲染环境，仅作相对参考）
    const fps = await page.evaluate(() => new Promise((resolve) => {
      let n = 0; const t0 = performance.now();
      function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else resolve(+(n / 2).toFixed(1)); }
      requestAnimationFrame(f);
    }));
    metrics.headlessFps = fps;
    console.log('INFO  headless 软件渲染 FPS ≈', fps);

    const realErrors = errors.filter((e) => !/GL Driver|ReadPixels|GPU stall/.test(e));
    check('A31 桌面主流程无 JS / 资源错误', realErrors.length === 0, realErrors.join(' | '));
    await context.close();
  }

  // ============================================================ B. GESTURE
  console.log('\n=== B. 手势识别 ===');
  {
    // B1: 分类器单元测试（合成关键点）
    const { context, page } = await newPage(browser);
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await waitReady(page);
    const cls = await page.evaluate(async () => {
      const mod = await import('./js/gestures.js');
      const P = (x, y, z = 0) => ({ x, y, z });
      const base = Array.from({ length: 21 }, () => P(0.5, 0.5, 0));
      // 拇指食指张开比「7」
      const open = base.map((p) => ({ ...p }));
      open[0] = P(0.5, 0.95);
      open[1] = P(0.40, 0.88); open[2] = P(0.33, 0.82); open[3] = P(0.27, 0.78); open[4] = P(0.21, 0.74);
      open[5] = P(0.45, 0.72); open[6] = P(0.44, 0.62); open[7] = P(0.43, 0.55); open[8] = P(0.42, 0.47);
      open[9] = P(0.50, 0.70); open[10] = P(0.50, 0.59); open[11] = P(0.50, 0.51); open[12] = P(0.50, 0.42);
      open[13] = P(0.55, 0.72); open[14] = P(0.56, 0.62); open[15] = P(0.57, 0.55); open[16] = P(0.58, 0.47);
      open[17] = P(0.60, 0.76); open[18] = P(0.62, 0.68); open[19] = P(0.64, 0.62); open[20] = P(0.66, 0.56);
      // 捏合 🤏（拇指尖与食指尖贴近）
      const pinch = base.map((p) => ({ ...p }));
      pinch[0] = P(0.5, 0.92);
      pinch[1] = P(0.44, 0.84); pinch[2] = P(0.46, 0.80); pinch[3] = P(0.48, 0.80); pinch[4] = P(0.49, 0.85);
      pinch[5] = P(0.45, 0.72); pinch[6] = P(0.46, 0.80); pinch[7] = P(0.47, 0.84); pinch[8] = P(0.48, 0.86);
      pinch[9] = P(0.50, 0.70); pinch[10] = P(0.50, 0.80); pinch[11] = P(0.50, 0.84); pinch[12] = P(0.50, 0.86);
      pinch[13] = P(0.55, 0.72); pinch[14] = P(0.55, 0.80); pinch[15] = P(0.54, 0.84); pinch[16] = P(0.53, 0.86);
      pinch[17] = P(0.59, 0.76); pinch[18] = P(0.59, 0.82); pinch[19] = P(0.58, 0.85); pinch[20] = P(0.57, 0.87);
      // 半开（拇指食指距离在中间区间）
      // 握拳（四指收拢，拇指贴在食指旁）
      const fist = base.map((p) => ({ ...p }));
      fist[0] = P(0.5, 0.92);
      fist[1] = P(0.44, 0.84); fist[2] = P(0.46, 0.80); fist[3] = P(0.48, 0.80); fist[4] = P(0.52, 0.80);
      fist[5] = P(0.45, 0.72); fist[6] = P(0.46, 0.80); fist[7] = P(0.47, 0.84); fist[8] = P(0.48, 0.86);
      fist[9] = P(0.50, 0.70); fist[10] = P(0.50, 0.80); fist[11] = P(0.50, 0.84); fist[12] = P(0.50, 0.86);
      fist[13] = P(0.55, 0.72); fist[14] = P(0.55, 0.80); fist[15] = P(0.54, 0.84); fist[16] = P(0.53, 0.86);
      fist[17] = P(0.59, 0.76); fist[18] = P(0.59, 0.82); fist[19] = P(0.58, 0.85); fist[20] = P(0.57, 0.87);
      // 标准「7」：只有食指伸直，其余三指收拢，拇指张开（拇食指距离中等）
      const seven = fist.map((p) => ({ ...p }));
      seven[4] = P(0.36, 0.80);
      seven[6] = P(0.46, 0.72); seven[7] = P(0.46, 0.66); seven[8] = P(0.45, 0.60);
      return { open: mod.classifyHand(open), pinch: mod.classifyHand(pinch), fist: mod.classifyHand(fist), seven: mod.classifyHand(seven) };
    });
    check('B1 手势分类器：张开手掌/比 7→open / 捏合/握拳→fist', cls.open === 'open' && cls.seven === 'open' && cls.pinch === 'fist' && cls.fist === 'fist', JSON.stringify(cls));
    await context.close();
  }

  {
    // B2: 假摄像头（无手）+ 本地模型加载
    const b2 = await chromium.launch({
      headless: true, executablePath: CHROME || undefined,
      args: [...ARGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    });
    const f = await newPage(b2);
    await f.page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await waitReady(f.page);
    await waitTree(f.page);
    await f.page.click('#btnGesture');
    await sleep(1500);
    const cardVisible = await f.page.evaluate(() => !document.getElementById('gestureCard').hidden);
    check('B2 开启手势：摄像头预览卡片出现', cardVisible);
    let badge = '';
    for (let i = 0; i < 40; i++) {
      badge = await f.page.locator('#gestureBadge').innerText();
      if (badge.includes('未检测到手') || badge.includes('散开') || badge.includes('聚合') || badge.includes('失败') || badge.includes('把一只手掌')) break;
      await sleep(1000);
    }
    const gs = await getState(f.page);
    check('B3 本地 MediaPipe 模型加载，摄像头流驱动识别循环（假视频无手）', gs.gestureOn === true && /未检测到手|把一只手掌|识别中/.test(badge), `badge="${badge}" gestureOn=${gs.gestureOn}`);
    await f.page.screenshot({ path: path.join(SHOTS, '16-desktop-gesture-preview.png') });
    await f.page.click('#btnGestureStop');
    await sleep(700);
    const gs2 = await getState(f.page);
    const cardHidden = await f.page.evaluate(() => document.getElementById('gestureCard').hidden);
    check('B4 关闭手势后释放摄像头与界面', gs2.gestureOn === false && cardHidden === true, `gestureOn=${gs2.gestureOn} cardHidden=${cardHidden}`);
    const realErr = f.errors.filter((e) => !/GL Driver|ReadPixels|GPU stall/.test(e));
    check('B5 手势流程无 JS 报错', realErr.length === 0, realErr.join(' | '));
    await b2.close();
  }

  {
    // B3: 权限被拒绝时的降级
    const { context, page } = await newPage(browser, {
      init: async (ctx) => {
        await ctx.addInitScript(() => {
          if (navigator.mediaDevices) {
            navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
          }
        });
      },
    });
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await waitReady(page);
    await waitTree(page);
    await page.click('#btnGesture');
    await sleep(1200);
    const toast = await page.locator('#toast').innerText();
    const gs = await getState(page);
    const cardHidden = await page.evaluate(() => document.getElementById('gestureCard').hidden);
    check('B6 摄像头被拒绝 → 明确提示并回退到鼠标/键盘/触控', gs.gestureOn === false && cardHidden && toast.includes('摄像头权限被拒绝'), `toast="${toast}"`);
    await page.screenshot({ path: path.join(SHOTS, '17-gesture-denied-fallback.png') });
    // 拒绝后其他控制仍可用
    await page.click('#btnScatter');
    await page.waitForFunction(() => window.__AURORA__.getState().scatter > 0.8, null, { timeout: 12000 }).catch(() => {});
    const s2 = await getState(page);
    check('B7 手势不可用时按钮散开仍正常', s2.scatterTarget === 1 && s2.scatter > 0.7, `scatter=${s2.scatter}`);
    await context.close();
  }

  // ============================================================ C. MOBILE
  console.log('\n=== C. 移动端模拟 (390x844, DPR 3, touch) ===');
  {
    const { context, page, errors } = await newPage(browser, {
      viewport: { width: 390, height: 844 }, dsf: 3, isMobile: true, hasTouch: true,
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    });
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await waitReady(page);
    await waitTree(page);
    const s0 = await getState(page);
    check('C1 移动端粒子数自动降档 + DPR 封顶', s0.particles === 10000 && s0.dpr <= 1.5, `particles=${s0.particles} dpr=${s0.dpr} canvas=${s0.size.join('x')}`);
    const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    check('C2 无横向溢出', overflow.sw <= overflow.iw, JSON.stringify(overflow));
    await page.screenshot({ path: path.join(SHOTS, '18-mobile-tree.png') });

    const client = await context.newCDPSession(page);
    const touch = async (type, points) => {
      await client.send('Input.dispatchTouchEvent', {
        type, touchPoints: points.map((p, i) => ({ x: p[0], y: p[1], id: p[2] || i + 1, radiusX: 4, radiusY: 4, force: 1 })),
      });
    };

    // 单指旋转
    const v0 = (await getState(page)).view;
    await touch('touchStart', [[200, 480]]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [[200 + i * 10, 480 - i * 2]]); await sleep(16); }
    await touch('touchEnd', []);
    await sleep(500);
    const v1 = (await getState(page)).view;
    check('C3 单指拖动旋转', Math.abs(v1.theta - v0.theta) > 0.2, `theta ${v0.theta} → ${v1.theta}`);

    // 双指捏合缩放
    await touch('touchStart', [[150, 480, 1], [240, 480, 2]]);
    for (let i = 1; i <= 8; i++) {
      await touch('touchMove', [[150 - i * 5, 480, 1], [240 + i * 5, 480, 2]]);
      await sleep(16);
    }
    await touch('touchEnd', []);
    await sleep(500);
    const v2 = (await getState(page)).view;
    check('C4 双指张开放大（zoom 减小）', v2.zoom < 0.9, `zoom ${v1.zoom} → ${v2.zoom}`);

    // 底部按钮散开
    await page.tap('#btnScatter');
    await page.waitForFunction(() => window.__AURORA__.getState().scatter > 0.85, null, { timeout: 12000 }).catch(() => {});
    let s = await getState(page);
    check('C5 移动端点击散开', s.scatterTarget === 1 && s.scatter > 0.85, `scatter=${s.scatter}`);
    await page.screenshot({ path: path.join(SHOTS, '19-mobile-scattered.png') });
    await page.tap('#btnScatter');
    await waitTree(page);

    // 面板
    await page.tap('#btnSettings');
    await page.waitForFunction(() => document.getElementById('panel').classList.contains('open'));
    await sleep(700);
    const box = await page.locator('#panel').boundingBox();
    check('C6 移动端面板为底部抽屉且不超出视口', box && box.x >= 0 && box.y > 100 && box.x + box.width <= 390.5 && box.y + box.height <= 844.5,
      JSON.stringify(box));
    await page.screenshot({ path: path.join(SHOTS, '20-mobile-panel.png') });
    const scrimShown = await page.evaluate(() => { const s = document.getElementById('panelScrim'); return !s.hidden && s.classList.contains('show'); });
    check('C7 移动端面板遮罩显示', scrimShown);

    await page.tap('.theme-chip[data-theme="gold"]');
    await sleep(700);
    await page.fill('#inputLine1', '圣诞快乐，阿聪');
    await page.fill('#inputLine2', '新年爆单，询盘不断');
    await setRange(page, '#rangeSize', 46);
    await page.tap('.swatch[data-color="#ffe2ad"]');
    await sleep(700);
    await page.screenshot({ path: path.join(SHOTS, '21-mobile-panel-gold.png') });
    await page.tap('#btnPanelClose');
    await sleep(800);
    await page.screenshot({ path: path.join(SHOTS, '22-mobile-gold.png') });
    s = await getState(page);
    check('C8 移动端切换主题与修改祝福生效', s.theme === 'gold' && s.line1 === '圣诞快乐，阿聪' && s.fontSize === 46, JSON.stringify({ theme: s.theme, l1: s.line1, fs: s.fontSize }));

    // 触控后横向溢出检查
    const ov2 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    check('C9 定制后仍无横向溢出', ov2.sw <= ov2.iw, JSON.stringify(ov2));

    const realErr = errors.filter((e) => !/GL Driver|ReadPixels|GPU stall/.test(e));
    check('C10 移动端流程无 JS 报错', realErr.length === 0, realErr.join(' | '));
    await context.close();

    // 小屏 360x640 快速检查
    const small = await newPage(browser, { viewport: { width: 360, height: 640 }, dsf: 2, isMobile: true, hasTouch: true });
    await small.page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await waitReady(small.page);
    await waitTree(small.page);
    await small.page.screenshot({ path: path.join(SHOTS, '23-mobile-small-360.png') });
    const b = await small.page.evaluate(() => {
      const btn = document.getElementById('btnScatter').getBoundingClientRect();
      const g = document.getElementById('greeting').getBoundingClientRect();
      return { btnBottom: btn.bottom, vh: innerHeight, greetTop: g.top, greetBottom: g.bottom, sw: document.documentElement.scrollWidth, iw: innerWidth };
    });
    check('C11 360x640 小屏布局可用（按钮/标题在视口内）', b.btnBottom <= b.vh && b.greetTop >= 0 && b.sw <= b.iw, JSON.stringify(b));
    await small.context.close();
  }

  // ============================================================ D. RESOURCE FAILURE
  console.log('\n=== D. 资源加载失败提示 ===');
  {
    const { context, page } = await newPage(browser);
    await context.route('**/vendor/three/three.module.js', (route) => route.abort());
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await sleep(2500);
    const st = await page.evaluate(() => ({
      err: document.getElementById('loader').classList.contains('is-error'),
      text: document.getElementById('loaderStatus').textContent,
      retryHidden: document.getElementById('loaderRetry').hidden,
      boot: window.__AURORA_BOOT__,
    }));
    check('D1 Three.js 资源加载失败 → 明确错误文案与重试按钮', st.err && st.retryHidden === false && /加载失败|失败|超时/.test(st.text), st.text);
    await page.screenshot({ path: path.join(SHOTS, '24-resource-failure.png') });
    // 恢复资源后点击重试
    await context.unroute('**/vendor/three/three.module.js');
    await page.click('#loaderRetry');
    await page.waitForLoadState('domcontentloaded');
    await waitReady(page);
    check('D2 点击重新加载 → 恢复正常', (await getState(page)).ready === true);
    await context.close();
  }

  // ============================================================ 汇总
  await browser.close();
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n==== SUMMARY: ${passed}/${results.length} passed, ${failures} failed ====`);
  const out = { time: new Date().toISOString(), base: BASE, metrics, passed, total: results.length, failures, results };
  fs.writeFileSync(path.resolve(__dirname, 'e2e-last-run.json'), JSON.stringify(out, null, 2));
  process.exit(failures ? 1 : 0);
})().catch((err) => {
  console.error('FATAL', err);
  process.exit(2);
});
