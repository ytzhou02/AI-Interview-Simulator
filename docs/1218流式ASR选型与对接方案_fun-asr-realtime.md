# 流式 ASR 模型选型结论与前后端对接方案（`fun-asr-realtime`）

> 日期：2026-12-18 ｜ 整理人：蒋中天 ｜ 关联提案：`1217语音方案升级建议_后端实时流式ASR.md`
> 说明：本文档包含两部分——① **模型选型理由与实测数据**（回答「为什么选阿里云百炼 `fun-asr-realtime`」）；② **`WS /api/asr/stream` 前后端对接技术约定草案**（供后端林臻昊、队长周宇涛评审确认后同步入 `docs/接口约定.md` 再开工，**本文档不改动项目现有代码**）。
>
> **评审结论（2026-12-18，周宇涛）**：技术选型与实测数据采纳，但**本期不接入**，归档为下期迭代起点。原因：①现有语音证据链（12/17 Windows 6 份 + macOS 10 份）基于 Web Speech API，换链路需整体重做，12/19 前来不及；②后端 `asr_proxy.py` + 前端三模块 + 6 条验收用例的工期与 12/19 录屏、12/20 冻结冲突；③`WS` 通道不套 `{code,msg,data}`，需先在 `docs/接口约定.md` 写明例外、`ASR_*` 错误码与三个超时，属契约变更；④演示现场依赖外网直连 `dashscope.aliyuncs.com`。本期语音仍走 Web Speech + 前端三项优化（自动续听、断句标点、停止后延迟收尾）。降级设计见第八节。

---

## 一、模型选型结论与实测依据

### 1.1 最终选型

- **平台**：阿里云百炼（DashScope / Model Studio）
- **模型**：`fun-asr-realtime`（同平台备选：`paraformer-realtime-v2`，仅改环境变量 `ASR_MODEL` 即可无痛切换）
- **Key 状态**：已创建并完成真实链路验证（走按量付费，约 ¥1.20/小时，开发 + 实测 + 答辩总费用仅数元，单次测试 Key 项目结束后可直接删除/轮换）

### 1.2 平台横向对比（为什么选阿里云百炼）

| 对比项 | 阿里云百炼（DashScope） | 火山引擎（豆包流式 2.0） | 讯飞开放平台（RTASR） |
|---|---|---|---|
| **协议与 FastAPI 接入成本** | **最低**：标准 `Bearer` 鉴权 + JSON 控制帧 + 裸 PCM 二进制帧；项目现有 `uvicorn[standard]` 已自带 `websockets`，**零新增重依赖** | **偏高**：私有二进制分帧协议（4 字节 Header + 长度 + 载荷），需手写编解码与 `Resource ID` 映射，联调踩坑成本高 | **中等**：需 `APPID + APIKey` 做 MD5 + HMAC-SHA1 签名拼 URL，解析嵌套 JSON |
| **国内直连稳定性** | 高（华北2 北京国内节点直连） | 高（国内节点直连） | 高（国内节点直连） |
| **参考单价（按量）** | 极低：`fun-asr-realtime` 约 ¥1.20/小时；`paraformer-realtime-v2` 约 ¥0.86/小时 | 较低：约 ¥0.8–1.0/小时 | 偏贵：小时长包约 ¥9.9/小时 |
| **适配本项目结论** | **首选**（开发风险最低、成本低、换模型只需改 1 个参数） | 次选（协议封装偏重） | 不推荐（价格偏高且英文术语混说弱于新一代模型） |

### 1.3 同平台双模型 10 分钟实测对比（为什么选 `fun-asr-realtime`）

为保证公平，使用同一套独立脚本（不改项目代码），将同一段 **16kHz / 16-bit / 单声道 PCM** 音频以 5 倍速平滑流式推流，先后接入 `paraformer-realtime-v2` 与 `fun-asr-realtime`（统一传 `language_hints=["zh", "en"]` 模拟真实面试不手动切语言场景）。

#### 测试样本
1. **中文长语音（600.0 秒，约 2,508 字）**：标准中文长篇播报（`BV1vb4y1t77y` `00:00–10:00`）
2. **英文长语音（600.0 秒，约 7,100 字符）**：真实英文演讲，含大量历史/政治专有名词（`BV137HD6JErv` `00:00–10:00`）

#### 实测指标对比

| 评估维度 | `paraformer-realtime-v2` | `fun-asr-realtime` | 实测结论 |
|---|---|---|---|
| **中文 600s 延迟**（建连 / 首字 / 结束收尾） | `566ms` / `298ms` / **`21,226ms`** | `355ms` / `210ms` / **`151ms`** | **`fun-asr` 完胜**：长流收尾仅 0.15s，`paraformer` 缓冲堆积达 21.2s |
| **英文 600s 延迟**（建连 / 首字 / 结束收尾） | `243ms` / `1,238ms` / `154ms` | `731ms` / `1,434ms` / `275ms` | `paraformer` 略快 0.2–0.5s，两者均满足实时交互 |
| **中文断句与标点** | 逗号 81 / 句号 53 / 冒号 0 / 引号 0；**3 处硬破词** | 逗号 97 / 句号 42 / 冒号 1 / 引号 2 对；**0 处破词** | **`fun-asr` 完胜**：标点更丰富，无中途断词 |
| **英文断句自然度** | 逗号 41 / **句号 139**（碎句严重） | 逗号 73 / 句号 78（句子连贯完整） | **`fun-asr` 明显更自然** |
| **专有名词与同音词准度** | 中文与英文均出现多处同音误识 | 中文同音词与英文生僻专有名词明显更准 | **`fun-asr` 明显更准** |
| **双语提示下串语稳定性** | **0 次**把英文误翻中文 | **4 处**把英文人名/短语翻成中文 + 5 个中文句号 | **`paraformer` 语种锁定更稳**（见下方风险缓解） |

#### 关键原文实锤摘录
- **中文破词与同音字**：
  - `paraformer` 出现 3 处中途硬断词：`中国特色社会。主义。`、`推向2。是1世纪。`、`推进了中华。民族`；同音错词：`体质保证`（原文「体制保证」）。
  - `fun-asr` 上述全部正确连贯，且能自动输出冒号与双引号（如 `向世界庄严宣告：`、`围绕“什么是社会主义、怎样建设社会主义”`）；全篇 2,509 字仅见 1 处漏字（`执政能建设` 漏 `力`）。
- **英文专有名词与语义纠错**：
  - `Greece` → `paraformer` 错成 **`Grease`**；`fun-asr` 正确 `Greece`。
  - `Plutarch` → `paraformer` 错成 **`blutart`**；`fun-asr` 正确 `Plutarch`。
  - `dull the senses` / `what stands behind me` / `marking us out` / `All of that is true` → `paraformer` 分别错成 `doll` / `would stand` / `Marking aside` / 漏掉 `true`；`fun-asr` 全部准确。
- **已知边界与缓解措施（客观记录）**：
  1. `fun-asr-realtime` 在纯英文长演讲 + `language_hints=["zh", "en"]` 条件下，出现 4 处将英文翻成中文（如 `Marco Rubio` → `马可·卢比奥`、`to the ends of the earth` → `to the ends.的地球`）。**应对**：本项目以**中文为主、夹杂英文技术术语**，联调验收时专门用 Java/Web 中英混说技术句验证；同时因架构支持 `ASR_MODEL` 环境变量切换，若实测发现特定术语串语，也可一键切回 `paraformer-realtime-v2` 或关闭/调整 `language_hints`，零返工。
  2. 两款模型返回的相邻英文句之间均不带前导空格（如 `guests.The`），**前端拼句逻辑需在英文/标点边界自动补空格**。

---

## 二、总体约束与不变量（严守团队纪律）

1. **三不动**：
   - 不改动现有 4 个业务接口（`GET /api/health`、`POST /api/interviews`、`POST /api/interviews/{session_id}/messages`、`POST /api/interviews/{session_id}/report`）；
   - 不改动报告固定 8 字段（`scores` 五维 + `highlights` / `weaknesses` / `suggestions`，无 `overallScore`）；
   - 不改动题库 `data/questions_*.json` 与检索知识库 `data/rag/kb_*.json`。
2. **仅增量新增 1 条 WebSocket 路由**：`WS /api/asr/stream`（纯音频转写代理通道，与会话状态 `SESSIONS` 解耦，不读写题库与大模型对话）。
3. **前端既有交互契约不变**：
   - 转写结果**只写入输入框**，候选人可随时编辑修正技术词；
   - 输入框**已有草稿绝不被覆盖**（追加拼接）；
   - **停止录音不等于提交**，停止后等待尾句 finalize 并聚焦回输入框；
   - **可降级**：演示模式（`VITE_APP_MODE=demo`）或后端未配置 `ASR_API_KEY` / 服务不可用时，不阻塞打字作答（且保留明确提示）。

---

## 三、架构与数据流

```text
浏览器前端（React + AudioWorklet）
  │  1. WS 握手：ws://127.0.0.1:8000/api/asr/stream
  │  2. 发送 JSON {"type":"start", ...}
  │  3. 收到 {"type":"ready"} 后，每 ~100ms 发 3200B 二进制 PCM (16kHz/16bit/mono)
  │  4. 点击停止发 {"type":"stop"}，等待 {"type":"done"} 后关闭
  ▼
FastAPI 后端（backend/asr_proxy.py 独立模块，main.py 仅挂载路由）
  │  - 持有 ASR_API_KEY（绝不暴露给浏览器）
  │  - 校验 Origin 白名单、限制单次时长（防忘关烧钱）
  │  - 以 proxy=None 直连阿里云百炼 WebSocket，双向异步转发
  ▼
阿里云百炼 DashScope（wss://dashscope.aliyuncs.com/api-ws/v1/inference）
  │  - 模型：fun-asr-realtime
  │  - 返回实时 partial（临时文本）与 final（句终带标点文本）
```

---

## 四、`WS /api/asr/stream` 协议约定（拟同步 `docs/接口约定.md`）

### 4.1 连接地址与校验

- **路径**：`WS /api/asr/stream`
- **本地地址**：`ws://127.0.0.1:8000/api/asr/stream`（前端根据 `VITE_API_BASE_URL` 将 `http://`→`ws://`、`https://`→`wss://` 自动转换，不新增前端环境变量）
- **Origin 校验**：后端检查请求头 `Origin`（若存在），仅放行 `http://localhost:5173` 与 `http://127.0.0.1:5173`（与现有 CORS 保持一致；无 `Origin` 头的本地 CLI 测试脚本放行）。

### 4.2 前端 → 后端消息

1. **启动任务（JSON 文本帧，建连后首条发送）**
```json
{
  "type": "start",
  "sample_rate": 16000,
  "format": "pcm",
  "language_hints": ["zh", "en"]
}
```
> 字段均可缺省，后端默认按 `sample_rate=16000`、`format="pcm"`、`language_hints=["zh", "en"]` 处理。

2. **音频数据（Binary 二进制帧）**
- 收到后端 `ready` 后开始发送；
- 固定格式：**16000Hz、16-bit 有符号小端（`pcm_s16le`）、单声道**；
- 推荐分片：每 `100ms` 一帧（`3200` 字节），允许 `40ms–200ms`（单帧上限 `64KB`）。

3. **正常停止（JSON 文本帧）**
```json
{ "type": "stop" }
```
- 通知后端不再发送音频，但**保持连接等待尾句 finalize**，收到后端 `done` 后再关闭。

4. **立即取消（JSON 文本帧，可选）**
```json
{ "type": "cancel" }
```
- 用于用户主动取消或页面卸载；后端立即关闭上游连接并释放资源（前端直接断开 WS 也按取消处理）。

### 4.3 后端 → 前端消息（全部为 JSON 文本帧）

| `type` | 示例 | 含义与前端动作 |
|---|---|---|
| `ready` | `{"type": "ready", "model": "fun-asr-realtime"}` | 上游 `task-started` 成功；前端切换至 `listening` 态并开始推送 PCM |
| `partial` | `{"type": "partial", "text": "我会先用 EXPLAIN"}` | 当前句识别中的临时文本（覆盖当前未固化尾部，不覆盖已有草稿和已固化句） |
| `final` | `{"type": "final", "text": "我会先用 EXPLAIN 看执行计划。"}` | 当前句已定稿（带标点）；前端将其固化进已提交转写缓存并清空临时尾部 |
| `done` | `{"type": "done"}` | 上游 `task-finished`，所有尾句已吐完；前端聚焦输入框、结束监听（**不自动提交**） |
| `error` | `{"type": "error", "code": "ASR_NOT_CONFIGURED", "message": "后端未配置语音识别密钥，请直接打字回答。"}` | 发生错误；前端保留当前草稿、展示 `message`，并切回可打字状态 |

### 4.4 统一错误码约定

| `code` | 触发场景 | 建议 `message` |
|---|---|---|
| `ASR_NOT_CONFIGURED` | 后端未配置 `ASR_API_KEY`（且无 `DASHSCOPE_API_KEY`） | 后端未配置语音识别服务，已有草稿已保留，请直接打字回答。 |
| `ASR_UPSTREAM_FAILED` | 百炼建连失败、鉴权失败、账户欠费或上游 `task-failed` | 语音识别服务当前不可用，已有草稿已保留，请重试或改用打字。 |
| `ASR_TIMEOUT` | 上游启动超时（15s）、单次录音超过时长上限（180s）或停止收尾超时（8s） | 语音转写超时已自动停止，已有草稿已保留，请继续编辑或重试。 |
| `ASR_INVALID_FRAME` | 前端未先发 `start` 或参数非法 | 语音数据格式异常，请重试或改用打字。 |

---

## 五、后端实现指引（林臻昊）

### 5.1 依赖与环境变量

- **Python 依赖**：**无需新增任何依赖**！`backend/requirements.txt` 已有 `fastapi>=0.115,<1` 和 `uvicorn[standard]>=0.30,<1`（已内置 `websockets`）。
- **环境变量**（配置于 `backend/.env`，严禁提交真实 Key；同步在 `backend/.env.example` 补充占位项）：
```env
# 语音流式识别（可选：不配置时仅语音流接口返回 ASR_NOT_CONFIGURED，不影响文字面试与 4 个业务接口）
ASR_API_KEY=replace_me
ASR_MODEL=fun-asr-realtime
ASR_WS_URL=wss://dashscope.aliyuncs.com/api-ws/v1/inference
```
> 后端读取顺序建议：`os.getenv("ASR_API_KEY") or os.getenv("DASHSCOPE_API_KEY")`。

### 5.2 模块边界（推荐结构）

- 新增 `backend/asr_proxy.py`：封装百炼 DashScope WebSocket 客户端与双向转发协程（单一职责，约 150 行）；
- `backend/main.py` 仅新增 1 个路由入口 `@app.websocket("/api/asr/stream")`，调用 `asr_proxy.handle_asr_stream(websocket)`，**不改动现有 4 个接口代码**。

### 5.3 关键对接细节与实测避坑清单

以下 5 点均已在 12/18 实测脚本中验证，直接避坑：

1. **必须传 `proxy=None`（重大环境坑！）**：
   `websockets 17.x` 默认 `proxy=True`，若本机开启了 Clash / 系统 SOCKS 代理，会直接报错 `connecting through a SOCKS proxy requires python-socks`。连接百炼国内接口必须写：
   ```python
   websockets.connect(
       ws_url,
       additional_headers={"Authorization": f"Bearer {api_key}"},
       proxy=None,
       open_timeout=15,
       close_timeout=10,
   )
   ```
   > 注意：`websockets >= 14` 参数名为 `additional_headers`（不再是旧版 `extra_headers`）。
2. **`run-task` 与 `finish-task` 均必须包含 `"payload": {"input": {}}`**：
   - `task_id` 使用 `uuid.uuid4().hex`（32 位无连字符）；
   - 启动帧：
     ```json
     {
       "header": { "action": "run-task", "task_id": "<uuid_hex>", "streaming": "duplex" },
       "payload": {
         "task_group": "audio",
         "task": "asr",
         "function": "recognition",
         "model": "fun-asr-realtime",
         "parameters": { "format": "pcm", "sample_rate": 16000, "language_hints": ["zh", "en"] },
         "input": {}
       }
     }
     ```
   - 必须**先收到上游 `event == "task-started"`** 后再向前端发 `ready` 并开始转发 PCM，不可抢发音频帧。
   - 结束帧（收到前端 `stop` 后发送）：
     ```json
     {
       "header": { "action": "finish-task", "task_id": "<uuid_hex>", "streaming": "duplex" },
       "payload": { "input": {} }
     }
     ```
3. **解析上游 `result-generated`**：
   - 取 `sentence = data["payload"]["output"]["sentence"]`；
   - **过滤心跳**：`if sentence.get("heartbeat"): continue`；
   - `sentence.get("sentence_end") == True` → 发前端 `{"type": "final", "text": text}`；否则发 `{"type": "partial", "text": text}`；
   - 收到 `event == "task-finished"` → 发前端 `{"type": "done"}` 并正常关闭。
4. **费用与资源保护**：
   - 单次 WS 会话设置最大时长上限（建议 `180` 秒），超时自动发送 `finish-task` 并通知前端 `ASR_TIMEOUT`，防止用户忘关麦一直计费；
   - 前端异常断开（`WebSocketDisconnect`）时，`finally` 中必须立即关闭上游百炼连接，不泄漏协程与连接。
5. **不暴露上游原始异常细节**：上游 `task-failed` 详情仅写入后端 `logging.warning`，返回给前端统一使用友好中文提示 + `ASR_UPSTREAM_FAILED`。

---

## 六、前端实现指引（蒋中天）

### 6.1 模块拆分

保持 `useVoiceInput` 对外契约（`UseVoiceInputReturn`）与 UI 交互不变，内部拆清两层低耦合模块：

1. **`frontend/src/audio/pcmRecorder.ts`**（麦克风采集 + 16kHz PCM 重采样）：
   - 使用 `navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } })`；
   - 通过 `AudioContext` + `AudioWorkletNode`（以 Blob URL 或独立 worker 加载，避免 Vite 打包路径问题）将浏览器原始采样率（常见 48kHz / 44.1kHz）线性重采样为 **16kHz Float32 → Int16LE PCM**，每攒够 `1600` 采样点（`100ms` / `3200` 字节）回调输出一个 `ArrayBuffer`；
   - 错误映射保持既有分类：`NotAllowedError` / `PermissionDeniedError` → `permission_denied`；`NotFoundError` / `DevicesNotFoundError` → `audio-capture` 提示；无 `mediaDevices` / `AudioContext` → `unsupported`。
2. **`frontend/src/api/asrStreamClient.ts`**（WS 客户端）：
   - 由 `baseUrl` 推导 `ws(s)://<host>/api/asr/stream`；
   - 封装 `connectAndStart()`、`sendAudioChunk(buf)`、`stopAndWaitDone(timeoutMs = 3000)`、`cancel()`；
   - 负责建连超时（10s）与停止收尾超时（3s），确保不会卡死在监听态。
3. **`frontend/src/hooks/useVoiceInput.ts`**（编排与降级）：
   - `VITE_APP_MODE === 'api'` 且浏览器支持 `getUserMedia` + `WebSocket` → 优先走流式 ASR；
   - 若后端返回 `ASR_NOT_CONFIGURED` 或 WS 握手失败 → 保留已有草稿、展示明确降级提示，候选人可直接打字（演示模式 `demo` 默认仍走原有逻辑，不强依赖后端）；
   - **拼句与空格规则**：`mergeDraft(baseDraft, committed + partial)` 在「英文/数字/英文句末标点 `.!?,` + 英文字母/数字」边界自动补 1 个空格，解决实测发现的英文句间粘连问题；
   - **停止收尾**：点击「停止」后立即停止麦克风采集并发送 `stop`，等后端 `done`（最多 3 秒兜底）将最后半句 `partial` 转为完整 `final` 写入输入框，再切回 `idle` 并聚焦输入框，**绝不自动提交**。

---

## 七、分阶段联调与验收清单（供周宇涛留存验收）

### 7.1 推进顺序（严格遵守团队纪律）
1. **群内确认**：周宇涛确认放开新增 `WS /api/asr/stream` 并同步 `docs/接口约定.md`；林臻昊确认后端排期与 `backend/asr_proxy.py` 实现；
2. **代码同步**：所有人先 `git pull --rebase` 拉齐最新 `main`；
3. **后端单测验证**：后端起服务后，可用本地脚本连 `ws://127.0.0.1:8000/api/asr/stream` 单独验证转发、停流收尾与无 Key 降级；
4. **前后端联调 & 真机实测**（重点补全中英混说技术词实测）：
   - **用例 1（中英混说主流程）**：Chrome + Edge + Firefox（若环境允许）下，真人语音回答 3 轮（包含 `EXPLAIN`、`-Xms256m`、`ConcurrentHashMap`、`useEffect` 等技术词）→ 边说边出字、自动带标点、可手改 → 3 轮正常出五维报告，4 个原接口全程 200；
   - **用例 2（停止收尾边界）**：说完尾句立刻点「停止」，验证最后 2–3 个字能完整 finalize 落入输入框且**不自动提交**；
   - **用例 3（已有草稿不覆盖）**：输入框先打半句，再语音补充，原草稿完整保留且拼接自然；
   - **用例 4（无 Key 降级）**：后端清空 `ASR_API_KEY` 重启，前端点语音触发 `ASR_NOT_CONFIGURED` 友好提示、草稿保留，切文字走完 3 轮出报告；
   - **用例 5（权限拒绝 / 断网）**：拒绝麦克风权限或停止后端后点语音，前端提示明确、草稿保留、可继续打字；
   - **用例 6（费用保护）**：前端异常刷新/关闭页面，后端日志确认上游百炼连接已立即关闭无残留。
5. **提交纪律**：显式路径 `git add <files>`，严禁提交 `.env` 与测试 Key。

---

## 八、降级设计：连不上上游时回退 Web Speech（下期，本期未实施）

> 背景：12/18 评审时提出「若连不上 `dashscope.aliyuncs.com` 就回退 Web Speech API」。结论是思路成立，但只能作为下期设计要点，本期不实现——它不减少前端采集与分帧的工作量，反而把前端状态机从两条路径扩到三条，冻结前风险高于收益。

### 8.1 四条设计约束

1. **降级信号只能由后端给出**：浏览器只连本地 `ws://127.0.0.1:8000/api/asr/stream`，前端无法直接探测后端到 `dashscope` 的连通性，因此必须由后端用 `ASR_NOT_CONFIGURED`（未配 Key）与 `ASR_UPSTREAM_FAILED`（建连失败/鉴权失败/欠费/上游 `task-failed`）两个错误码表达。
2. **只在建连阶段判定，一次性回退**：`start` 发出后 15 秒内拿不到 `ready` 才回退到 Web Speech；一旦收到 `ready` 就不再回退，避免「前半句流式、后半句浏览器识别」的拼接。
3. **回退要清空中间态并明示**：丢弃已收到的 `partial`，在界面上提示「已切换到浏览器识别」，不要让用户或评委以为仍在走流式。
4. **拼句规则冲突要处理**：流式链路在英文/数字边界自动补空格，Web Speech 不补；回退后须按 Web Speech 的规则走，避免空格与标点混用。

### 8.2 覆盖边界（关键）

该降级**只覆盖 dashscope 单点故障**：Key 未配置、账号欠费、域名被限、上游服务异常。

**它救不了整体断网**——Web Speech 本身也依赖外网（Chrome 走 Google 服务、Edge 走微软服务），12/17 已实测「断外网触发 `network` 错误」那一分支。因此演示现场若整体网络不可用，两条语音链路同时失效，最终兜底仍是文字输入。

### 8.3 下期实施顺序

1. 先在 `docs/接口约定.md` 落地 `WS /api/asr/stream` 章节（含 `{code,msg,data}` 例外声明、4 个 `ASR_*` 错误码、15s/180s/8s 三个超时）；
2. 后端实现 `asr_proxy.py` 并单独验证转发、`stop` 收尾、无 Key 降级三条；
3. 前端接入 `pcmRecorder` + `asrStreamClient`，再补 8.1 的四条降级约束；
4. 按第七节 6 条用例跑验收，并**同步重做语音证据链**（旧 Web Speech 证据失效，需新链路完整取证）。
