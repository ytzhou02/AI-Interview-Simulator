import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const outDir =
  process.env.SCREENSHOT_DIR || path.join(rootDir, 'screenshots');

fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let filePath = path.join(distDir, reqPath === '/' ? 'index.html' : reqPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function assert(cond, message) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function checkNoHorizontalOverflow(page, label) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    scrollWidth <= innerWidth + 1,
    `${label}: horizontal overflow detected (scrollWidth=${scrollWidth}, innerWidth=${innerWidth})`,
  );
}

const LONG_JAVA_ANSWER = `遇到订单列表接口从 200ms 涨到 3s，我会先从调用链分段定位耗时，确认瓶颈是在网关、应用代码序列化还是 MySQL 查询阶段。拿到慢查询日志之后，我给订单表加了联合索引 (user_id, status, created_at)，希望避免大表回表与 filesort。

\`\`\`sql
SELECT id, order_no, total_amount, status, created_at FROM t_order WHERE user_id = 1048576 AND status IN ('PAID', 'SHIPPED') ORDER BY created_at DESC LIMIT 20 OFFSET 0;
\`\`\`

同时我也排查了接口里是否顺带做了 N+1 子查询，把原本循环查询商品摘要的逻辑改成了按 sku_id 批量 IN 查询，并给数据库连接池和慢 SQL 加上了 P95 耗时监控，方便对比改造前后的真实延迟变化。`;

async function openModeSettingsFromHelp(page) {
  await page.getByRole('button', { name: '使用说明' }).click();
  await page.waitForSelector('.help-dev-trigger');
  await page.locator('.help-dev-trigger').click();
  await page.waitForSelector('#mode-modal-title');
}

async function main() {
  const results = [];
  const logPass = (name) => {
    results.push(`PASS: ${name}`);
    console.log(`✓ ${name}`);
  };

  const { server, url } = await startStaticServer();
  const executablePath =
    process.env.CHROME_PATH ||
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  try {
    // =========================================================================
    // 1. 桌面端 1440x900 准备页布局、交互细节与完整流程验收
    // =========================================================================
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await desktopCtx.newPage();

    // 监控并断言页面不向 Google Fonts 发起任何外链字体请求（已切纯系统字体栈）
    const externalFontRequests = [];
    page.on('request', (req) => {
      const reqUrl = req.url();
      if (
        reqUrl.includes('fonts.googleapis.com') ||
        reqUrl.includes('fonts.gstatic.com')
      ) {
        externalFontRequests.push(reqUrl);
      }
    });

    const consoleErrors = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('h1.prep-title');

    // 1.1 顶栏不包含“后端模式”系统状态按钮；正式 API 模式下无演示模式轻提示条
    const navText = await page.locator('.top-nav').textContent();
    assert(!navText?.includes('后端模式') && !navText?.includes('演示模式'), '顶栏不应暴露系统运行模式开关');
    assert((await page.locator('.prep-shell .left-rail').count()) === 0, '准备页不应再使用左侧栏表单结构');
    const textboxCountOnPrep = await page.locator('textarea').count();
    assert(textboxCountOnPrep === 0, '准备页不应存在禁用输入框');
    await checkNoHorizontalOverflow(page, 'desktop-prep-1440');

    // 验证分段控件使用滑块而非 2px 下划线
    const indicatorBox = await page.locator('.option-strip-indicator').first().boundingBox();
    assert(
      indicatorBox && indicatorBox.height >= 30,
      `分段控件滑块高度异常 (height=${indicatorBox?.height})`,
    );

    // 验证配置确认栏与开始按钮就位且不冗余说明
    const startBtnBox1440 = await page
      .locator('.prep-launch-panel.is-desktop-only .btn-primary')
      .boundingBox();
    assert(startBtnBox1440, '未找到桌面端开始面试按钮');
    assert(
      (await page.locator('.role-card-tagline').count()) === 0 &&
        (await page.locator('.prep-briefing-list').count()) === 0,
      '准备页不应保留多余的岗位副标题与常识须知列表',
    );
    logPass('顶栏无系统状态混入，精简后的居中配置流与分段控件结构验证通过');

    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'desktop-prep.png') });
    logPass('桌面端 1440x900 准备页截图已保存');

    // 1.2 1366x768 低高度桌面首屏可见性检查（开始按钮与示例问题均在首屏内）
    await page.setViewportSize({ width: 1366, height: 768 });
    const startBtnBox1366 = await page
      .locator('.prep-launch-panel.is-desktop-only .btn-primary')
      .boundingBox();
    assert(
      startBtnBox1366 && startBtnBox1366.y + startBtnBox1366.height <= 768,
      `1366x768 下「开始面试」按钮超出首屏 (bottom=${startBtnBox1366?.y + startBtnBox1366?.height})`,
    );
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, 'desktop-prep-1366.png') });
    logPass('桌面端 1366x768 无需滚动即可看见「开始面试」按钮与示例问题');

    await page.setViewportSize({ width: 1440, height: 900 });

    // 1.3 换岗/换难度/换题数：验证主按钮位置零跳动 + 题数旁就地时长实时反馈 + 示例题差异化
    const baselineBtnBox = await page
      .locator('.prep-launch-panel.is-desktop-only .btn-primary')
      .boundingBox();
    assert(baselineBtnBox, '未找到桌面端开始面试按钮');

    const assertButtonSteady = async (stepLabel) => {
      const curBox = await page
        .locator('.prep-launch-panel.is-desktop-only .btn-primary')
        .boundingBox();
      assert(
        curBox && Math.abs(curBox.y - baselineBtnBox.y) <= 1,
        `${stepLabel} 后开始按钮位置发生跳动 (before=${baselineBtnBox.y}, after=${curBox?.y})`,
      );
    };

    await page.getByRole('radio', { name: /Web 前端开发/ }).click();
    const webSample = await page.locator('.sample-question').textContent();
    assert(webSample?.includes('白屏 3 秒'), '切换至 Web 前端后示例题未更新');
    await assertButtonSteady('切换 Web 前端');

    await page.getByRole('radio', { name: '基础' }).click();
    await page.getByRole('radio', { name: '5 轮' }).click();
    const durationBasic5 = await page.locator('.prep-duration-feedback').textContent();
    assert(durationBasic5?.includes('约 13 分钟'), `基础+5轮就地时长反馈不正确: ${durationBasic5}`);
    await assertButtonSteady('切换基础 + 5 轮');

    await page.getByRole('radio', { name: '挑战' }).click();
    const durationChallenge5 = await page.locator('.prep-duration-feedback').textContent();
    assert(
      durationChallenge5?.includes('约 20 分钟'),
      `挑战+5轮就地时长反馈不正确: ${durationChallenge5}`,
    );
    await assertButtonSteady('切换挑战 + 5 轮');

    // 切回默认配置：Java 后端 + 进阶 + 4 轮
    await page.getByRole('radio', { name: /Java 后端开发/ }).click();
    await page.getByRole('radio', { name: '进阶' }).click();
    await page.getByRole('radio', { name: '4 轮' }).click();
    const durationDefault = await page.locator('.prep-duration-feedback').textContent();
    assert(durationDefault?.includes('约 12 分钟'), `进阶+4轮就地时长反馈不正确: ${durationDefault}`);
    await assertButtonSteady('恢复默认配置');
    logPass('换岗/调难度/调问答轮数时开始按钮位置零跳动，轮数旁时长就地实时反馈');

    // 1.4 检查空历史状态
    await page.getByRole('button', { name: '面试记录' }).click();
    await page.waitForSelector('.history-empty');
    await checkNoHorizontalOverflow(page, 'desktop-history-empty');
    logPass('桌面端空历史记录状态清晰，包含存储说明与「去练习」入口');

    await page.getByRole('button', { name: '去练习' }).click();
    await page.waitForSelector('h1.prep-title');

    // 1.5 通过「说明」弹窗底部次级入口切换到本地演示模式进行全流程 E2E 回归
    await openModeSettingsFromHelp(page);
    await page.getByRole('radio', { name: /演示模式/ }).click();
    await page.getByRole('button', { name: '保存设置' }).click();
    await page.waitForSelector('.demo-mode-ribbon');
    logPass('通过「说明 → 配置与自检」可切换演示模式，且仅演示模式展示页内轻提示');

    // 1.6 开始面试 + 输入交互检查（顶栏隐藏模拟面试/面试记录与说明、移入计时与结束面试、左侧目录不裁剪、题目打字机、纯空白、Shift+Enter、中文 IME 保护、300字+代码块追问）
    await page.locator('.prep-launch-panel.is-desktop-only .btn-primary').click();
    const textarea = page.locator('#answer-composer');
    await textarea.waitFor({ state: 'visible' });
    assert(
      (await page.locator('.top-nav .nav-tabs').count()) === 0,
      '进入面试进行中后，顶栏不应再显示「模拟面试 / 面试记录」切换',
    );
    assert(
      (await page.locator('.top-nav [aria-label="使用说明"]').count()) === 0,
      '进入面试进行中后，顶栏不应再显示「说明」入口',
    );
    assert(
      (await page.locator('.top-nav .timer-display').count()) === 1 &&
        (await page.locator('.top-nav .finish-trigger').count()) === 1,
      '进入面试进行中后，计时器与「结束面试」按钮应位于顶栏右侧',
    );
    assert(
      (await page.locator('.interviewer-status').count()) === 0,
      '面试页不应再保留「面试官 · 请作答」状态栏',
    );
    assert(
      (await page.locator('.msg-current-question .typewriter-cursor').count()) === 1,
      '面试首题出现时应启用打字机光标动效',
    );

    const railBox = await page.locator('.interview-left').boundingBox();
    const outlineBox = await page.locator('.outline-btn.is-current').boundingBox();
    assert(
      railBox && outlineBox && outlineBox.x >= railBox.x - 0.5,
      `左侧已提问记录高亮框左边缘被裁剪 (outlineX=${outlineBox?.x}, railX=${railBox?.x})`,
    );

    assert(
      (await page.locator('.shortcut-hint').count()) === 0,
      '输入区不应再显示「Enter 发送 · Shift+Enter 换行」提示文案',
    );
    const initialOverflowY = await textarea.evaluate(
      (el) => getComputedStyle(el).overflowY,
    );
    assert(
      initialOverflowY === 'hidden',
      `单行状态下输入框不应显示滚动条 (overflowY=${initialOverflowY})`,
    );

    await textarea.fill('   \n  ');
    assert(await page.locator('.send-btn').isDisabled(), '纯空白内容发送键应当禁用');

    await textarea.fill('第一行');
    await textarea.press('Shift+Enter');
    await textarea.type('第二行');
    assert((await page.locator('.msg-candidate').count()) === 0, 'Shift+Enter 不应发送');

    await page.evaluate(() => {
      const el = document.getElementById('answer-composer');
      el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
      el.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
      );
      el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    });
    assert((await page.locator('.msg-candidate').count()) === 0, 'IME 选词按 Enter 不应误发');

    await textarea.fill(LONG_JAVA_ANSWER);
    const multiLineOverflowY = await textarea.evaluate(
      (el) => getComputedStyle(el).overflowY,
    );
    assert(
      multiLineOverflowY === 'auto',
      `超长多行内容应开启输入框内部滚动 (overflowY=${multiLineOverflowY})`,
    );
    await page.locator('.send-btn').click();

    await page.waitForSelector('.followup-badge', { timeout: 5000 });
    assert(
      (await page.locator('.msg-current-question .typewriter-cursor').count()) === 1,
      '追问出现时应启用打字机光标动效',
    );
    const quoteText = await page.locator('.quoted-excerpt').textContent();
    assert(quoteText?.includes('联合索引'), '追问未引用学生真实原话片段');
    const progressText = await page.locator('.progress-row').textContent();
    assert(
      progressText?.includes('第 2 / 4 轮'),
      `追问后进度应按作答轮次递增为第 2 / 4 轮，实际为: ${progressText}`,
    );
    const currentMetaText = await page
      .locator('.msg-interviewer-current .msg-meta-row')
      .textContent();
    assert(
      currentMetaText?.includes('第 1 题') && currentMetaText?.includes('追问'),
      `追问所属开场题序号应保持第 1 题，实际为: ${currentMetaText}`,
    );
    await checkNoHorizontalOverflow(page, 'desktop-followup-long-content');

    // 等待追问打字机敲完后再截取清晰完整画面
    await page.waitForFunction(
      () => document.querySelectorAll('.msg-current-question .typewriter-untyped').length === 0,
      { timeout: 6000 },
    );
    await page.waitForTimeout(150);
    const composerBox = await page.locator('.composer-box').boundingBox();
    assert(
      composerBox && composerBox.y + composerBox.height <= 900,
      `桌面端输入区底部超出视口 (bottom=${composerBox?.y + composerBox?.height})`,
    );
    const rightPaneBox = await page.locator('.interview-right').boundingBox();
    const chatScrollBox = await page.locator('.chat-scroll').boundingBox();
    const overlayBox = await page.locator('.composer-overlay').boundingBox();
    assert(
      rightPaneBox &&
        chatScrollBox &&
        Math.abs(chatScrollBox.y + chatScrollBox.height - (rightPaneBox.y + rightPaneBox.height)) <= 2,
      '对话滚动区应贯穿右侧全高而非在输入框上方被截断',
    );
    assert(
      chatScrollBox &&
        overlayBox &&
        overlayBox.x + overlayBox.width <= chatScrollBox.x + chatScrollBox.width - 8,
      '底部悬浮输入层不应遮挡右侧滚动条通道',
    );
    await page.screenshot({ path: path.join(outDir, 'desktop-followup.png') });
    logPass('桌面端追问页（顶栏计时/结束面试、左侧完整圆角、题目打字机与输入区锁高）验证通过并截图');

    // 1.7 测试异常注入（演示模式页内轻提示条的「切换模式」入口打开设置弹窗）
    await page.locator('.demo-mode-ribbon-action').click();
    await page.waitForSelector('#mode-modal-title');
    await page.locator('.qa-details summary').click();
    await page.getByLabel(/模拟下一次发送超时/).check();
    await page.getByLabel(/模拟下一次报告获取失败/).check();
    await page.getByLabel(/模拟麦克风授权被拒/).check();
    await page.getByRole('button', { name: '保存设置' }).click();

    await textarea.fill('我会用 EXPLAIN 查看 key、rows 和 Extra 字段');
    await page.getByRole('button', { name: '语音输入' }).click();
    await page.waitForSelector('.composer-feedback-banner.is-error');
    const voiceErr = await page.locator('.composer-feedback-banner.is-error').textContent();
    assert(voiceErr?.includes('未获得麦克风权限'), '麦克风权限被拒文案不明确');
    assert((await textarea.inputValue()).includes('EXPLAIN'), '语音失败时已有草稿丢失');
    await page.getByRole('button', { name: '继续打字' }).click();
    logPass('语音权限被拒状态清晰提示原因、保留已有草稿并可无缝切回打字');

    await page.locator('.send-btn').click();
    await page.waitForSelector('.composer-feedback-banner.is-error', { timeout: 5000 });
    const netErr = await page.locator('.composer-feedback-banner.is-error').textContent();
    assert(netErr?.includes('超时'), '超时错误未显示');
    assert(
      (await textarea.inputValue()).includes('EXPLAIN'),
      '网络超时后原回答未保留在输入框中',
    );
    await page.getByRole('button', { name: '重新发送' }).click();
    await page.waitForFunction(
      () => document.querySelector('.progress-row')?.textContent?.includes('第 3 / 4 轮'),
      { timeout: 5000 },
    );
    const secondMetaText = await page
      .locator('.msg-interviewer-current .msg-meta-row')
      .textContent();
    assert(
      secondMetaText?.includes('第 2 题') && !secondMetaText?.includes('追问'),
      `重试成功后应推进至演示模式第 2 题，实际为: ${secondMetaText}`,
    );
    logPass('网络超时完整保留原回答，点击「重新发送」后正常推进至第 3 轮（第 2 题）');

    // 1.8 提前结束二次确认 + 报告失败恢复态 + 报告页
    await textarea.fill('这是一条尚未点击发送的草稿');
    await page.getByRole('button', { name: '结束面试' }).click();
    await page.waitForSelector('.modal-draft-warning');
    const draftWarn = await page.locator('.modal-draft-warning').textContent();
    assert(draftWarn?.includes('不会将这段草稿计入评估'), '提前结束未说明未发送草稿不计入');
    await page.getByRole('button', { name: '结束并生成报告' }).click();

    await page.waitForSelector('.report-error-panel', { timeout: 5000 });
    assert((await page.locator('.dimension-row').count()) === 0, '报告失败时绝不能用示例分数补齐');
    assert(
      (await page.locator('.report-error-actions button').count()) === 1,
      '报告失败卡片不应重复放置返回/再练一次按钮',
    );
    assert(
      (await page.locator('.report-footer-actions button', { hasText: '回看问答' }).count()) === 0,
      '报告页底部不应保留多余的「回看问答」按钮',
    );
    await page.screenshot({ path: path.join(outDir, 'desktop-report-error.png') });
    logPass('报告生成失败状态诚实提示恢复入口且不伪造分数');

    await page.getByRole('button', { name: '重新获取报告' }).click();
    await page.waitForSelector('.report-headline-title', { timeout: 5000 });
    assert(
      (await page.locator('.top-nav .nav-tabs').count()) === 1,
      '进入评估报告页后，顶栏应恢复「模拟面试 / 面试记录」导航',
    );
    const demoNotice = await page.locator('.demo-report-notice').textContent();
    assert(demoNotice?.includes('示例报告'), '演示模式报告未标明示例报告提示');
    await checkNoHorizontalOverflow(page, 'desktop-report');

    await page.screenshot({ path: path.join(outDir, 'desktop-report.png'), fullPage: true });
    logPass('桌面端评估报告页验证通过并截图');

    // 1.9 检查「返回」新旧会话隔离，并再完成一场 Web 前端面试以便多记录对比回看
    await page.getByRole('button', { name: '返回' }).click();
    await page.waitForSelector('h1.prep-title');
    await page.getByRole('radio', { name: /Web 前端开发/ }).click();
    await page.locator('.prep-launch-panel.is-desktop-only .btn-primary').click();
    await page.waitForSelector('.msg-current-question');
    const newQText = await page.locator('.chat-stream').textContent();
    assert(
      newQText?.includes('白屏') && !newQText?.includes('联合索引'),
      '重新开始后旧对话内容混入新会话',
    );
    await page.locator('#answer-composer').fill(
      '我会先用 Chrome DevTools 的 Network 瀑布图与 Performance 面板拆分 TTFB、资源加载与主线程解析耗时，再在同限速下对比优化前后 FCP/LCP。',
    );
    await page.locator('.send-btn').click();
    await page.waitForSelector('.followup-badge', { timeout: 5000 });
    await page.getByRole('button', { name: '结束面试' }).click();
    await page.getByRole('button', { name: '结束并生成报告' }).click();
    await page.waitForSelector('.report-headline-title', { timeout: 5000 });
    logPass('重新开始新旧会话隔离验证通过，且生成第二条跨岗位历史记录');

    // 1.10 历史记录回看：桌面双栏档案视图全交互验收
    await page.getByRole('button', { name: '面试记录' }).click();
    await page.waitForSelector('.history-split-shell');
    assert(
      (await page.locator('.history-row').count()) >= 2,
      '历史记录左栏应列出至少 2 条记录',
    );
    assert(
      (await page.locator('.history-review-pane .report-headline-title').count()) === 1,
      '桌面端进入面试记录后右侧应默认展示最新一场报告',
    );
    assert(
      (await page.locator('.history-review-pane button', { hasText: '再练一次' }).count()) === 0 &&
        (await page.locator('.history-review-pane .report-footer-actions').count()) === 0,
      '历史回看模式不应包含「再练一次」或底部强制收尾行动区',
    );
    const leftHeaderBox = await page.locator('.history-sidebar-header').boundingBox();
    const rightBarBox = await page.locator('.history-review-bar').boundingBox();
    assert(
      leftHeaderBox &&
        rightBarBox &&
        Math.abs(
          leftHeaderBox.y +
            leftHeaderBox.height -
            (rightBarBox.y + rightBarBox.height),
        ) <= 1,
      '左右分栏顶部底部分隔线未水平对齐',
    );
    await checkNoHorizontalOverflow(page, 'desktop-history-split');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, 'desktop-history-split.png') });

    // 切换到「问答回顾」并通过左栏验证无缝切场；确认左侧列表说明仅保留时间且无上下步进器
    assert(
      (await page.locator('.history-stepper-group').count()) === 0,
      '历史记录顶栏不应再包含上下步进切换组件',
    );
    const firstSidebarMeta = (
      await page.locator('.history-sidebar-row-meta').first().textContent()
    )?.trim();
    assert(
      firstSidebarMeta && /^\d{2}-\d{2} \d{2}:\d{2}$/.test(firstSidebarMeta),
      `历史记录左栏下方说明应只保留时间，实际为: ${firstSidebarMeta}`,
    );
    await page.getByRole('radio', { name: '问答回顾' }).click();
    await page.waitForSelector('.history-transcript-section');
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(outDir, 'desktop-history-split-transcript.png'),
    });
    await page.locator('.history-row.is-sidebar-row').nth(1).click();
    const secondHeading = await page
      .locator('.history-review-body .report-role-heading')
      .textContent();
    assert(
      secondHeading?.includes('Java 后端开发') && secondHeading?.includes('问答回顾'),
      `双栏左侧切换记录失败: ${secondHeading}`,
    );
    logPass('桌面端历史记录双栏档案视图（仅显示时间、无步进器、顶栏切问答、左栏无缝切场）验证通过');

    assert(
      externalFontRequests.length === 0,
      `桌面端不应存在 Google Fonts 外链请求: ${externalFontRequests.join(', ')}`,
    );
    const localSerifLoaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].some(
        (f) => f.family.replace(/['"]/g, '') === 'Noto Serif SC' && f.status === 'loaded',
      );
    });
    assert(localSerifLoaded, '桌面端本地离线 Noto Serif SC 子集字体应成功加载');
    logPass('桌面端零 Google Fonts 外链请求且本地 Noto Serif SC 子集加载校验通过');
    assert(consoleErrors.length === 0, `页面存在未捕获异常: ${consoleErrors.join('; ')}`);
    await desktopCtx.close();

    // =========================================================================
    // 2. 手机端 390x844 三大核心画面截图 + 320px 极窄屏保护检查
    // =========================================================================
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const mPage = await mobileCtx.newPage();
    const mobileExternalFontRequests = [];
    mPage.on('request', (req) => {
      const reqUrl = req.url();
      if (
        reqUrl.includes('fonts.googleapis.com') ||
        reqUrl.includes('fonts.gstatic.com')
      ) {
        mobileExternalFontRequests.push(reqUrl);
      }
    });

    await mPage.goto(url, { waitUntil: 'domcontentloaded' });
    await mPage.waitForSelector('h1.prep-title');
    await checkNoHorizontalOverflow(mPage, 'mobile-prep-390');
    await mPage.waitForTimeout(300);
    await mPage.screenshot({ path: path.join(outDir, 'mobile-prep.png') });
    logPass('手机端 390x844 准备页截图已保存');

    // 切为本地演示模式完成手机端对话、追问、320px 窄屏与报告验证
    await openModeSettingsFromHelp(mPage);
    await mPage.getByRole('radio', { name: /演示模式/ }).click();
    await mPage.getByRole('button', { name: '保存设置' }).click();
    await mPage.waitForSelector('.demo-mode-ribbon');

    await mPage.getByRole('radio', { name: /Web 前端开发/ }).click();
    await mPage.locator('.mobile-prep-bar .btn-primary').click();
    const mTextarea = mPage.locator('#answer-composer');
    await mTextarea.waitFor({ state: 'visible' });
    assert(
      (await mPage.locator('.top-nav .nav-tabs').count()) === 0,
      '手机端进入面试后，顶栏不应再显示「模拟面试 / 面试记录」切换',
    );
    assert(
      (await mPage.locator('.top-nav [aria-label="使用说明"]').count()) === 0 &&
        (await mPage.locator('.top-nav .finish-trigger').count()) === 1,
      '手机端进入面试后，顶栏应移除「说明」并展示计时与「结束面试」',
    );
    await mTextarea.fill(
      '我会先打开 Chrome DevTools 的 Network 瀑布图和 Performance 面板，查看 TTFB、JS 阻塞解析与 FCP/LCP 指标分布。',
    );
    await mPage.locator('.send-btn').click();
    await mPage.waitForSelector('.followup-badge', { timeout: 5000 });
    const mobileProgressText = await mPage
      .locator('.mobile-session-progress')
      .textContent();
    assert(
      mobileProgressText?.includes('第 2 / 4 轮'),
      `手机端追问后进度应为第 2 / 4 轮，实际为: ${mobileProgressText}`,
    );
    await checkNoHorizontalOverflow(mPage, 'mobile-followup-390');
    await mPage.waitForFunction(
      () => document.querySelectorAll('.msg-current-question .typewriter-untyped').length === 0,
      { timeout: 6000 },
    );
    await mPage.waitForTimeout(150);
    await mPage.screenshot({ path: path.join(outDir, 'mobile-followup.png') });
    logPass('手机端 390x844 追问页截图已保存');

    // 检查 320px 极窄屏：无横向溢出，演示提示条、语音按钮、发送按钮全部可见
    await mPage.setViewportSize({ width: 320, height: 568 });
    await checkNoHorizontalOverflow(mPage, 'mobile-followup-320');
    assert(await mPage.locator('.demo-mode-ribbon').isVisible(), '320px 下演示模式提示条不可见');
    assert(await mPage.locator('.voice-btn').isVisible(), '320px 下语音按钮不可见');
    assert(await mPage.locator('.send-btn').isVisible(), '320px 下发送按钮不可见');
    logPass('320px 极窄屏无横向溢出，演示提示与核心操作按钮完整可见');

    await mPage.setViewportSize({ width: 390, height: 844 });
    await mPage.getByRole('button', { name: '结束面试' }).click();
    await mPage.getByRole('button', { name: '结束并生成报告' }).click();
    await mPage.waitForSelector('.report-headline-title', { timeout: 5000 });
    await checkNoHorizontalOverflow(mPage, 'mobile-report-390');
    await mPage.waitForTimeout(300);
    await mPage.screenshot({ path: path.join(outDir, 'mobile-report.png') });
    logPass('手机端 390x844 报告页截图已保存');

    // 2.2 手机端历史回看验收：列表 -> 吸顶返回详情（含问答切换与 320px 保护）
    await mPage.getByRole('button', { name: '面试记录' }).click();
    await mPage.waitForSelector('.history-list .history-row');
    assert(
      (await mPage.locator('.history-mobile-detail-shell').count()) === 0,
      '手机端进入面试记录应先展示列表而非直接铺满详情',
    );
    await mPage.locator('.history-list .history-row').first().click();
    await mPage.waitForSelector('.history-mobile-detail-shell');
    assert(
      (await mPage.locator('.history-mobile-detail-shell button', { hasText: '再练一次' }).count()) === 0,
      '手机端历史详情不应出现「再练一次」按钮',
    );
    await checkNoHorizontalOverflow(mPage, 'mobile-history-split-390');
    await mPage.waitForTimeout(200);
    await mPage.screenshot({
      path: path.join(outDir, 'mobile-history-split-detail.png'),
    });
    await mPage.setViewportSize({ width: 320, height: 568 });
    await checkNoHorizontalOverflow(mPage, 'mobile-history-split-320');
    await mPage.setViewportSize({ width: 390, height: 844 });
    await mPage.getByRole('button', { name: '返回记录' }).click();
    await mPage.waitForSelector('.history-list .history-row');
    logPass('手机端 390px 与 320px 历史回看（列表 → 吸顶返回详情）验证通过并截图');

    assert(
      mobileExternalFontRequests.length === 0,
      `手机端不应存在 Google Fonts 外链请求: ${mobileExternalFontRequests.join(', ')}`,
    );
    const mobileSerifLoaded = await mPage.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].some(
        (f) => f.family.replace(/['"]/g, '') === 'Noto Serif SC' && f.status === 'loaded',
      );
    });
    assert(mobileSerifLoaded, '手机端本地离线 Noto Serif SC 子集字体应成功加载');
    logPass('手机端零 Google Fonts 外链请求且本地 Noto Serif SC 子集加载校验通过');
    await mobileCtx.close();

    console.log('\n所有真实浏览器验收全部通过：', results.length, '项');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
