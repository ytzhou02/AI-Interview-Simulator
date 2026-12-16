// 生成 docs/RAG检索演示.html（内联 kb 数据，file:// 双击即可打开，无 CORS 问题）
const fs = require('fs');
const path = require('path');
// 兼容脚本位于仓库根目录或 scripts/ 两种位置：自动推导项目根
const ROOT = path.basename(__dirname) === 'scripts' ? path.resolve(__dirname, '..') : __dirname;
const KB_DIR = path.join(ROOT, 'data', 'rag');

const java = JSON.parse(fs.readFileSync(path.join(KB_DIR, 'kb_java_backend.json'), 'utf8'));
const web = JSON.parse(fs.readFileSync(path.join(KB_DIR, 'kb_web_frontend.json'), 'utf8'));
const chunks = [...java.chunks.map((c) => ({ ...c, role: 'java_backend' })), ...web.chunks.map((c) => ({ ...c, role: 'web_frontend' }))];

const dataJs = `window.KB_CHUNKS = ${JSON.stringify(chunks)};`;

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>RAG 知识库检索演示</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, "Microsoft YaHei", sans-serif; background: #0f172a; color: #e2e8f0; min-height: 100vh; padding: 32px 16px; }
  .wrap { max-width: 820px; margin: 0 auto; }
  h1 { font-size: 24px; margin-bottom: 6px; }
  .sub { color: #94a3b8; font-size: 13px; margin-bottom: 24px; }
  .search-box { display: flex; gap: 10px; margin-bottom: 20px; }
  input { flex: 1; padding: 14px 16px; border-radius: 10px; border: 1px solid #334155; background: #1e293b; color: #e2e8f0; font-size: 15px; outline: none; }
  input:focus { border-color: #38bdf8; }
  button { padding: 0 22px; border-radius: 10px; border: none; background: #38bdf8; color: #0f172a; font-weight: 700; font-size: 15px; cursor: pointer; }
  button:hover { background: #7dd3fc; }
  .examples { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 24px; }
  .chip { font-size: 12px; padding: 5px 12px; border-radius: 20px; background: #1e293b; border: 1px solid #334155; cursor: pointer; color: #cbd5e1; }
  .chip:hover { border-color: #38bdf8; color: #38bdf8; }
  .result-title { font-size: 14px; color: #94a3b8; margin-bottom: 12px; }
  .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 16px; margin-bottom: 12px; }
  .card.top1 { border-color: #38bdf8; box-shadow: 0 0 0 1px #38bdf8; }
  .card-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
  .rank { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 50%; background: #38bdf8; color: #0f172a; font-weight: 700; font-size: 13px; margin-right: 10px; }
  .card.top2 .rank { background: #fbbf24; }
  .card.top3 .rank { background: #a78bfa; }
  .cid { font-size: 12px; color: #94a3b8; }
  .role { font-size: 11px; padding: 2px 8px; border-radius: 6px; background: #334155; color: #cbd5e1; }
  .role.java_backend { background: #f59e0b; color: #1c1917; }
  .role.web_frontend { background: #10b981; color: #052e16; }
  .q { font-size: 16px; font-weight: 600; margin-bottom: 10px; line-height: 1.5; }
  .meta { display: flex; gap: 16px; font-size: 12px; color: #94a3b8; margin-bottom: 8px; flex-wrap: wrap; }
  .meta b { color: #38bdf8; }
  .kws { font-size: 12px; color: #fbbf24; }
  .preview { font-size: 12px; color: #cbd5e1; background: #0f172a; border-radius: 8px; padding: 10px; margin-top: 8px; line-height: 1.6; max-height: 90px; overflow: hidden; position: relative; }
  .preview::after { content: ''; position: absolute; bottom: 0; left: 0; right: 0; height: 30px; background: linear-gradient(transparent, #0f172a); }
  .empty { text-align: center; color: #64748b; padding: 40px; }
</style>
</head>
<body>
<div class="wrap">
  <h1>RAG 知识库检索演示</h1>
  <div class="sub">检索范围：Java 20 题 + Web 20 题（共 40 个 chunk） | 匹配：题库关键词 +5、主题 +3、字符重合 +1 | 候选人的真实提问就是这里的输入</div>
  <div class="search-box">
    <input id="q" placeholder="输入一个面试问题或候选人的回答，比如：对象怎么比较相等" />
    <button onclick="doSearch()">检索</button>
  </div>
  <div class="examples" id="examples"></div>
  <div class="result-title" id="rTitle"></div>
  <div id="results"></div>
</div>
<script>
${dataJs}
const STOP = new Set('的了是在和与吗呢啊怎么什为一个这那有没不都就也还会能可到从向把被让给对等吧呀哦嗯我你他她它要想会着过'.split(''));
function cleanChars(t){return new Set([...t].filter(c=>!STOP.has(c)&&c.trim()&&!/[\\s，。、？！：；""''（）()\\[\\]{}]/.test(c)));}
function score(question, chunk){
  let s=0; const hitKws=[];
  for(const kw of chunk.keywords){ if(kw && question.includes(kw)){ s+=5; hitKws.push(kw); } }
  if(question.includes(chunk.topic)){ s+=3; hitKws.push('主题:'+chunk.topic); }
  const qc=cleanChars(question), tc=cleanChars(chunk.text); let ov=0;
  for(const c of qc) if(tc.has(c)) ov++;
  s+=ov; return {s, hitKws, overlap:ov};
}
function doSearch(){
  const q=document.getElementById('q').value.trim();
  const box=document.getElementById('results'); const title=document.getElementById('rTitle');
  if(!q){ box.innerHTML='<div class="empty">输入问题后点检索</div>'; title.textContent=''; return; }
  const scored=KB_CHUNKS.map(c=>({c,...score(q,c)})).sort((a,b)=>b.s-a.s).slice(0,3);
  title.textContent='检索结果（top-3）：';
  box.innerHTML=scored.map((t,i)=>{
    const lines=t.c.text.split('\\n');
    const qLine=lines[0].replace(/^题目：/,'');
    const ansLine=(lines[2]||'').replace(/^参考答案：/,'').slice(0,120);
    const cls=i===0?'top1':i===1?'top2':'top3';
    return '<div class="card '+cls+'"><div class="card-head"><div><span class="rank">'+(i+1)+'</span><span class="cid">'+t.c.question_id+'</span></div><span class="role '+t.c.role+'">'+t.c.role+'</span></div>'+
      '<div class="q">'+qLine+'</div>'+
      '<div class="meta"><span>得分 <b>'+t.s+'</b></span><span>字符重合 '+t.overlap+'</span></div>'+
      '<div class="kws">命中：'+(t.hitKws.length?t.hitKws.join('、'):'无（靠字符重合）')+'</div>'+
      '<div class="preview">'+ansLine+'…</div></div>';
  }).join('');
}
const exs=['对象怎么比较相等才正确','HashMap 并发写入会有什么问题','Vue 的响应式是怎么实现的','跨域问题一般怎么解决','浏览器从输入网址到显示页面经历了什么','线程池的核心参数怎么设置'];
document.getElementById('examples').innerHTML='试试这些：'+exs.map(e=>'<span class="chip" onclick="document.getElementById(\\'q\\').value=\\''+e+'\\';doSearch();">'+e+'</span>').join('');
document.getElementById('q').addEventListener('keydown',e=>{if(e.key==='Enter')doSearch();});
</script>
</body>
</html>`;

fs.writeFileSync(path.join(ROOT, 'docs', 'RAG检索演示.html'), html, 'utf8');
console.log('✅ 已生成 docs/RAG检索演示.html（双击即可用浏览器打开）');
