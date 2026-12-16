// RAG 知识库生成脚本：questions_*.json → kb_*.json
// 输入：data/questions_java_backend.json、data/questions_web_frontend.json（只读，不改）
// 输出：data/rag/kb_java_backend.json、data/rag/kb_web_frontend.json（7 字段，一题一块，text 拼接）
// 同时执行 8 项校验

const fs = require('fs');
const path = require('path');

// 兼容脚本位于仓库根目录或 scripts/ 两种位置：自动推导项目根
const ROOT = path.basename(__dirname) === 'scripts' ? path.resolve(__dirname, '..') : __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const KB_DIR = path.join(DATA_DIR, 'rag');

function buildChunk(q, rolePrefix, index) {
  const num = String(index + 1).padStart(3, '0');
  const keywordsLine = q.keywords.join('、');
  const followUps = (q.follow_up || []).map((f, i) => `${i + 1}. ${f}`).join('；');
  const text = [
    `题目：${q.question}`,
    `关键词：${keywordsLine}`,
    `参考答案：${q.reference_answer}`,
    `追问：${followUps}`,
  ].join('\n');
  return {
    id: `${rolePrefix}_kb_${num}`,
    question_id: q.id,
    type: q.type,
    topic: q.topic,
    difficulty: q.difficulty,
    keywords: q.keywords,
    text,
  };
}

function generate(inputFile, role, rolePrefix, outputFile) {
  const raw = fs.readFileSync(inputFile, 'utf8');
  const data = JSON.parse(raw); // 校验1：能解析（抛错即失败）
  const chunks = data.questions.map((q, i) => buildChunk(q, rolePrefix, i));
  const out = { role, chunks };
  fs.writeFileSync(outputFile, JSON.stringify(out, null, 2), 'utf8');
  return { data, out };
}

// ---------- 8 项校验 ----------
const EXPECTED_FIELDS = ['id', 'question_id', 'type', 'topic', 'difficulty', 'keywords', 'text'];

function validate(out, inputData, role) {
  const results = [];
  const pass = (name, detail = '') => results.push({ name, ok: true, detail });
  const fail = (name, detail = '') => results.push({ name, ok: false, detail });

  // 2. role 正确
  out.role === role ? pass('role 正确', `role=${out.role}`) : fail('role 错误', `期望 ${role} 实际 ${out.role}`);

  // 3. chunks 数量 = 20
  out.chunks.length === 20 ? pass('chunks 数量=20', `${out.chunks.length}`) : fail('chunks 数量', `${out.chunks.length}`);

  // 输入 id 集合（校验5用）
  const inputIds = new Set(inputData.questions.map((q) => q.id));
  const inputMap = new Map(inputData.questions.map((q) => [q.id, q]));

  let fieldBad = 0, idBad = 0, textBad = 0, kwBad = 0;
  let minLen = Infinity, maxLen = 0;

  for (const c of out.chunks) {
    // 4. 恰好 7 字段，字段名一致
    const keys = Object.keys(c);
    if (keys.length !== 7 || JSON.stringify(keys.sort()) !== JSON.stringify([...EXPECTED_FIELDS].sort())) {
      fieldBad++;
    }
    // 5. question_id 在输入存在
    if (!inputIds.has(c.question_id)) idBad++;
    // 7. keywords 非空
    if (!Array.isArray(c.keywords) || c.keywords.length === 0) kwBad++;
    // 6. text 包含 reference_answer 原文 + 全部 follow_up 原文
    const src = inputMap.get(c.question_id);
    if (src) {
      if (!c.text.includes(src.reference_answer)) { textBad++; continue; }
      for (const fu of src.follow_up) {
        if (!c.text.includes(fu)) { textBad++; break; }
      }
    }
    // 8. text 长度
    const len = c.text.length;
    if (len < minLen) minLen = len;
    if (len > maxLen) maxLen = len;
  }

  fieldBad === 0 ? pass('每 chunk 恰好 7 字段且字段名一致') : fail('字段数/字段名', `${fieldBad} 个不通过`);
  idBad === 0 ? pass('question_id 都能在输入题库找到') : fail('question_id 缺失', `${idBad} 个`);
  textBad === 0 ? pass('text 完整包含参考答案+全部追问原文') : fail('text 内容缺失', `${textBad} 个`);
  kwBad === 0 ? pass('keywords 均非空') : fail('keywords 为空', `${kwBad} 个`);
  pass('text 长度 min/max', `min=${minLen}, max=${maxLen}`);

  return { results, minLen, maxLen };
}

// ---------- 主流程 ----------
fs.mkdirSync(KB_DIR, { recursive: true });
const jobs = [
  { input: path.join(DATA_DIR, 'questions_java_backend.json'), role: 'java_backend', prefix: 'java', output: path.join(KB_DIR, 'kb_java_backend.json') },
  { input: path.join(DATA_DIR, 'questions_web_frontend.json'), role: 'web_frontend', prefix: 'web', output: path.join(KB_DIR, 'kb_web_frontend.json') },
];

console.log('========== 生成 ==========');
for (const job of jobs) {
  const { data, out } = generate(job.input, job.role, job.prefix, job.output);
  const { results, minLen, maxLen } = validate(out, data, job.role);
  console.log(`\n--- ${job.role} ---`);
  console.log(`输出: ${job.output}`);
  console.log(`chunks: ${out.chunks.length}`);
  let allOk = true;
  for (const r of results) {
    const tag = r.ok ? '✅' : '❌';
    console.log(`  ${tag} ${r.name}${r.detail ? '  (' + r.detail + ')' : ''}`);
    if (!r.ok) allOk = false;
  }
  console.log(`  text 长度: min=${minLen}, max=${maxLen}`);
  console.log(`  总体: ${allOk ? '全部通过' : '存在失败'}`);
}

console.log('\n========== 抽查第一个 chunk ==========');
const j0 = JSON.parse(fs.readFileSync(jobs[0].output, 'utf8')).chunks[0];
console.log(JSON.stringify(j0, null, 2));
