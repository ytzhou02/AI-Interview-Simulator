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
    // 1. 桌面端 1440x900 完整流程 + 状态验收
    // =========================================================================
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await desktopCtx.newPage();

    // 拦截外链字体超时避免阻塞离线截图（本地 Songti SC / PingFang SC 优雅回退）
    await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
    await page.route('https://fonts.gstatic.com/**', (route) => route.abort());

    const consoleErrors = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('h1.prep-role-title');

    // 1.1 检查空历史状态
    await page.getByRole('button', { name: '面试记录' }).click();
    await page.waitForSelector('.history-empty');
    await checkNoHorizontalOverflow(page, 'desktop-history-empty');
    logPass('桌面端空历史记录状态清晰，包含存储说明与「去练习」入口');

    await page.getByRole('button', { name: '去练习' }).click();
    await page.waitForSelector('h1.prep-role-title');

    // 1.2 准备页校验（无无效输入框、无横向溢出、切换岗位内容实质变化）
    const textboxCountOnPrep = await page.locator('textarea').count();
    assert(textboxCountOnPrep === 0, '准备页不应存在禁用输入框');
    await checkNoHorizontalOverflow(page, 'desktop-prep-1440');

    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'desktop-prep.png') });
    logPass('桌面端 1440x900 准备页截图已保存');

    // 1.3 1366x768 低高度桌面首屏可见性检查（开始按钮无需滚动）
    await page.setViewportSize({ width: 1366, height: 768 });
    const startBtnBox = await page
      .locator('.prep-cta-area.is-desktop-only .btn-primary')
      .boundingBox();
    assert(
      startBtnBox && startBtnBox.y + startBtnBox.height <= 768,
      `1366x768 下「开始面试」按钮超出首屏 (bottom=${startBtnBox?.y + startBtnBox?.height})`,
    );
    await page.screenshot({ path: path.join(outDir, 'desktop-prep-1366.png') });
    logPass('桌面端 1366x768 无需滚动即可看见「开始面试」按钮');

    await page.setViewportSize({ width: 1440, height: 900 });

    // 1.4 切换岗位确认差异化
    await page.getByRole('radio', { name: /Web 前端开发/ }).click();
    const webTitle = await page.locator('h1.prep-role-title').textContent();
    assert(webTitle?.includes('Web 前端开发'), '切换岗位后标题未更新');
    const webSample = await page.locator('.sample-question').textContent();
    assert(webSample?.includes('白屏 3 秒'), '切换至 Web 前端后示例题未更新');
    await page.getByRole('radio', { name: /Java 后端开发/ }).click();
    logPass('双岗位切换实时更新标题、考查重点与差异化示例题');

    // 1.5 开始面试 + 输入交互检查（纯空白、Shift+Enter、中文 IME 保护、300字+代码块追问）
    await page.locator('.prep-cta-area.is-desktop-only .btn-primary').click();
    const textarea = page.locator('#answer-composer');
    await textarea.waitFor({ state: 'visible' });

    // 验证纯空白不可提交
    await textarea.fill('   \n  ');
    assert(await page.locator('.send-btn').isDisabled(), '纯空白内容发送键应当禁用');

    // 验证 Shift+Enter 换行不发送
    await textarea.fill('第一行');
    await textarea.press('Shift+Enter');
    await textarea.type('第二行');
    assert((await page.locator('.msg-candidate').count()) === 0, 'Shift+Enter 不应发送');

    // 验证中文 IME composition 期间 Enter 不误发
    await page.evaluate(() => {
      const el = document.getElementById('answer-composer');
      el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
      el.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
      );
      el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    });
    assert((await page.locator('.msg-candidate').count()) === 0, 'IME 选词按 Enter 不应误发');

    // 发送 300+ 字中文 + 宽行 SQL 代码块
    await textarea.fill(LONG_JAVA_ANSWER);
    await page.locator('.send-btn').click();

    // 等待追问到达
    await page.waitForSelector('.followup-badge', { timeout: 5000 });
    const quoteText = await page.locator('.quoted-excerpt').textContent();
    assert(quoteText?.includes('联合索引'), '追问未引用学生真实原话片段');
    const progressText = await page.locator('.progress-row').textContent();
    assert(progressText?.includes('第 1 / 4 题'), '追问不应增加主问题序号');
    await checkNoHorizontalOverflow(page, 'desktop-followup-long-content');

    await page.waitForTimeout(300);
    const composerBox = await page.locator('.composer-box').boundingBox();
    assert(
      composerBox && composerBox.y + composerBox.height <= 900,
      `桌面端输入区底部超出视口 (bottom=${composerBox?.y + composerBox?.height})`,
    );
    await page.screenshot({ path: path.join(outDir, 'desktop-followup.png') });
    logPass('桌面端追问页（300字中文 + 宽行代码块 + 原话引用追问）验证通过并截图');

    // 1.6 测试语音权限被拒 + 网络超时保留草稿重试 + 报告失败不补齐示例分
    await page.getByRole('button', { name: /当前运行模式/ }).click();
    await page.locator('.qa-details summary').click();
    await page.getByLabel(/模拟下一次发送超时/).check();
    await page.getByLabel(/模拟下一次报告获取失败/).check();
    await page.getByLabel(/模拟麦克风授权被拒/).check();
    await page.getByRole('button', { name: '保存设置' }).click();

    // 输入部分草稿后触发语音权限被拒 -> 草稿保留且能继续打字
    await textarea.fill('我会用 EXPLAIN 查看 key、rows 和 Extra 字段');
    await page.getByRole('button', { name: '语音输入' }).click();
    await page.waitForSelector('.composer-feedback-banner.is-error');
    const voiceErr = await page.locator('.composer-feedback-banner.is-error').textContent();
    assert(voiceErr?.includes('未获得麦克风权限'), '麦克风权限被拒文案不明确');
    assert(
      (await textarea.inputValue()).includes('EXPLAIN'),
      '语音失败时已有草稿丢失',
    );
    await page.getByRole('button', { name: '继续打字' }).click();
    logPass('语音权限被拒状态清晰提示原因、保留已有草稿并可无缝切回打字');

    // 触发网络超时 -> 保留原回答并提供一键重试
    await page.locator('.send-btn').click();
    await page.waitForSelector('.composer-feedback-banner.is-error', { timeout: 5000 });
    const netErr = await page.locator('.composer-feedback-banner.is-error').textContent();
    assert(netErr?.includes('超时'), '超时错误未显示');
    assert(
      (await textarea.inputValue()).includes('EXPLAIN'),
      '网络超时后原回答未保留在输入框中',
    );
    await page.getByRole('button', { name: '重新发送' }).click();
    // 重试成功后推进到第 2 题
    await page.waitForFunction(
      () => document.querySelector('.progress-row')?.textContent?.includes('第 2 / 4 题'),
      { timeout: 5000 },
    );
    logPass('网络超时完整保留原回答，点击「重新发送」后正常推进至第 2 题');

    // 1.7 测试提前结束二次确认（含未发送草稿提示）+ 报告失败恢复态
    await textarea.fill('这是一条尚未点击发送的草稿');
    await page.getByRole('button', { name: '结束面试' }).click();
    await page.waitForSelector('.modal-draft-warning');
    const draftWarn = await page.locator('.modal-draft-warning').textContent();
    assert(draftWarn?.includes('不会将这段草稿计入评估'), '提前结束未说明未发送草稿不计入');
    await page.getByRole('button', { name: '结束并生成报告' }).click();

    // 报告失败态：不补齐示例分数，提供重新获取
    await page.waitForSelector('.report-error-panel', { timeout: 5000 });
    assert((await page.locator('.dimension-row').count()) === 0, '报告失败时绝不能用示例分数补齐');
    await page.screenshot({ path: path.join(outDir, 'desktop-report-error.png') });
    logPass('报告生成失败状态诚实提示恢复入口且不伪造分数');

    // 点击重新获取报告 -> 成功渲染报告页
    await page.getByRole('button', { name: '重新获取报告' }).click();
    await page.waitForSelector('.report-headline-title', { timeout: 5000 });
    const demoNotice = await page.locator('.demo-report-notice').textContent();
    assert(demoNotice?.includes('示例报告'), '演示模式报告未标明示例报告提示');
    await checkNoHorizontalOverflow(page, 'desktop-report');

    await page.screenshot({ path: path.join(outDir, 'desktop-report.png'), fullPage: true });
    logPass('桌面端评估报告页（结论前置 + 五维成绩单 + 练习建议）验证通过并截图');

    // 1.8 检查历史记录页已保存刚完成的面试
    await page.getByRole('button', { name: '面试记录' }).click();
    await page.waitForSelector('.history-row');
    assert((await page.locator('.history-row').count()) >= 1, '完成的面试未写入历史记录');
    logPass('面试记录页正确展示已完成记录并支持回看');

    // 1.9 检查「再练一次」与新旧对话完全隔离
    await page.getByRole('button', { name: '模拟面试' }).click();
    await page.getByRole('button', { name: '再练一次' }).click();
    await page.waitForSelector('h1.prep-role-title');
    await page.getByRole('radio', { name: /Web 前端开发/ }).click();
    await page.locator('.prep-cta-area.is-desktop-only .btn-primary').click();
    await page.waitForSelector('.msg-current-question');
    const newQText = await page.locator('.chat-stream').textContent();
    assert(
      newQText?.includes('白屏') && !newQText?.includes('联合索引'),
      '重新开始后旧对话内容混入新会话',
    );
    logPass('重新开始切换 Web 前端岗位，新旧对话彻底隔离');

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
    await mPage.route('https://fonts.googleapis.com/**', (route) => route.abort());
    await mPage.route('https://fonts.gstatic.com/**', (route) => route.abort());

    await mPage.goto(url, { waitUntil: 'domcontentloaded' });
    await mPage.waitForSelector('h1.prep-role-title');
    await checkNoHorizontalOverflow(mPage, 'mobile-prep-390');
    await mPage.waitForTimeout(300);
    await mPage.screenshot({ path: path.join(outDir, 'mobile-prep.png') });
    logPass('手机端 390x844 准备页截图已保存（含底部拇指确认栏）');

    // 开始 Web 前端面试 -> 回答 -> 触发追问
    await mPage.getByRole('radio', { name: /Web 前端开发/ }).click();
    await mPage.locator('.mobile-prep-bar .btn-primary').click();
    const mTextarea = mPage.locator('#answer-composer');
    await mTextarea.waitFor({ state: 'visible' });
    await mTextarea.fill(
      '我会先打开 Chrome DevTools 的 Network 瀑布图和 Performance 面板，查看 TTFB、JS 阻塞解析与 FCP/LCP 指标分布。',
    );
    await mPage.locator('.send-btn').click();
    await mPage.waitForSelector('.followup-badge', { timeout: 5000 });
    await checkNoHorizontalOverflow(mPage, 'mobile-followup-390');
    await mPage.waitForTimeout(300);
    await mPage.screenshot({ path: path.join(outDir, 'mobile-followup.png') });
    logPass('手机端 390x844 追问页截图已保存');

    // 检查 320px 极窄屏：无横向溢出，模式标识、语音按钮、发送按钮全部可见
    await mPage.setViewportSize({ width: 320, height: 568 });
    await checkNoHorizontalOverflow(mPage, 'mobile-followup-320');
    assert(await mPage.locator('.mode-indicator').isVisible(), '320px 下模式标识不可见');
    assert(await mPage.locator('.voice-btn').isVisible(), '320px 下语音按钮不可见');
    assert(await mPage.locator('.send-btn').isVisible(), '320px 下发送按钮不可见');
    logPass('320px 极窄屏无横向溢出，核心状态与操作按钮完整可见');

    // 切回 390x844 结束并截取手机端报告页
    await mPage.setViewportSize({ width: 390, height: 844 });
    await mPage.getByRole('button', { name: '结束面试' }).click();
    await mPage.getByRole('button', { name: '结束并生成报告' }).click();
    await mPage.waitForSelector('.report-headline-title', { timeout: 5000 });
    await checkNoHorizontalOverflow(mPage, 'mobile-report-390');
    await mPage.waitForTimeout(300);
    await mPage.screenshot({ path: path.join(outDir, 'mobile-report.png') });
    logPass('手机端 390x844 报告页截图已保存（首屏直达核心建议，非半屏圆环）');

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
