# 星辉典籍 · MVU 通用记录册 v1.4.0（A 档稳固版）

通用 SillyTavern / TauriTavern 外挂状态栏与人物档案记录册扩展，100% 兼容 `v1.3.x` 旧存档与原有界面样式，重点加固数据源一致性、防串台、防丢草稿、副 API 链路容错与诊断取证能力。

## 安装与升级

1. 解压压缩包中的 `st-chronicle-grimoire` 文件夹到 SillyTavern 扩展目录：
   `public/scripts/extensions/third-party/st-chronicle-grimoire`
2. 升级时直接覆盖同名文件（旧版聊天存档与设置完全保留）。
3. 刷新或重启酒馆页面即可生效。

## v1.4.0（A 档稳固版）更新日志

### 1. 三个独立数据源开关 & 修复气泡「假收录」
- **① 读取宿主 MVU 变量（`stat_data` · 默认开）**：升级为三级权威读取链（`Mvu.getMvuData` → `TavernHelper` 最新楼层 → 逆序取最近一条含 `stat_data` 的楼层），不再把最近 8 层旧变量合并，彻底防止已删键从旧楼层“复活”。
- **② 解析专属 `<grimoire_update>` 协议块（默认开）**：修复 `v1.3.5` 注入了规则却跳过解析的断裂问题；仅解析显式 `<grimoire_update>...</grimoire_update>` 标签，绝不扫描裸正文或 `<details>`。
- **③ 允许副/主 API 写入物品 / 道具 / 技能（默认关）**：需要纯文字卡记录物品/技能时可手动开启，写入仍强制经过 `sanitizeInventoryEntry` 严苛分类过滤；服饰穿戴与自动补全不受影响。
- **气泡微条真实校验**：按 `_processedMvuHashes` 真实核对入库状态——已入库显示「✦ 星辉典籍已收录」，未入库显示「○ 待同步典籍增量（点击同步）」，关闭解析时显示「○ 检测到典籍标签（标签解析已关）」。
- **反向覆写同步最新楼层**：`overrideHostBondVariables` 现同步回写最新 AI 楼层的 `m.variables[swipe_id].stat_data` 与 `TavernHelper` 最新楼层变量。
- **镜像识别收口**：`extractMvuDataDeep` 去除硬编码旧版本号清单，统一只认 `_cgMirror === true`。

### 2. 五维归属锁（防异步串台覆盖）
- 异步同步开始前捕获 `{ chatId, floor, swipeId, msgSig, revision, generation }` 令牌，提交前严格核验。
- 同步期间切换聊天、切换 Swipe 分支、删楼、编辑楼层或重置记录册时，晚到响应自动作废并写入日志备注，绝不覆写新聊天存档。

### 3. 编辑弹窗按 ID 认领（防后台自动同步丢草稿）
- 角色编辑、添加物品、编辑羁绊、着装概览编辑与日记添加评论弹窗，保存时均按 `id` 从当前最新 `data.characters` 重新定位写入，后台自动同步不再导致手改静默丢失。

### 4. 副 API 工业级链路 + 命名预设
- **直连优先 + 自动降级酒馆转发**：默认浏览器直连，遇 CORS / 网络异常自动降级走 `TavernHelper.generateRaw` 转发并弹窗提醒（修改地址或重开关「直连接口」自动重置）。
- **Base URL 自动补 `/v1`**（末尾加 `#` 可跳过补全）。
- **SSE 流式输出 + `reasoning_content` 占满检测**：默认 `maxTokens` 抬高至 `16000`（上限 `131072`，老配置已有值不强改）。
- **接受闸原样重试**：默认失败重试 2 次（最多 3 轮），原样重发不回喂坏输出；仅在接口截断/网络/结构错误时重试，纯文字非 JSON 直接判致命省额度。
- **9 级 JSON 抢救解析（`json-rescue.js`）**：去思考标签 / 去围栏 / 剥元信息前缀 / 去工具调用文本信封 / 跳过冒号值位 `{` / 宽松无视引号切分 / 剥思考字段（重置 `lastIndex`）/ 转义裸控制符 / 修复字符串内裸半角双引号。
- **真实对话探针测试**与**接口命名预设**（一键保存 / 加载 / 删除）。
- 修复「立即检索」临时篡改 `settings.recordMode` 的隐患，改为 `triggerSync(reason, { forceMode })` 参数化。

### 5. 新增「📜 日志诊断」页（消除假红灯）
- 展示最近一次同步的完整请求、原始输出、**每次重试 `attempts[]` 完整原文（绝不截断）**、**情感硬校验逐条拦截明细**、插件控制台捕获，以及一键「复制脱敏报错发给助手」。
- 重试恢复成功自动清空红灯 `error` 仅记备注；用户手动中断记备注不冒充失败；新一轮同步彻底隔离上一轮日志（按聊天保留最近 8 份）。

### 6. 跨端细节与设置防误冲
- 全部 6 处原生 `window.confirm()` 替换为美观内联确认弹窗（适配移动端 WebView / TauriTavern）。
- 全部剪贴板复制统一走 `copyTextSafe()`（优先父窗口 `clipboard` → `execCommand` 降级）。
- 设置写回升级为「基线 + 递归 Diff 局部合并」，防止多标签页互冲或误覆写 API Key。
- 视口尺寸增加 `100dvw / 100dvh` 兜底，补齐 `prefers-reduced-motion` 减少动效守卫，兼容 `__floatingDockNative.api` 收纳坞契约。

## 模块清单

- `manifest.json` — ST 扩展清单（`v1.4.0`）
- `host.js` — 统一宿主抽象层、五维归属锁、剪贴板与收纳坞契约
- `json-rescue.js` — 9 级容错 JSON 抢救解析链
- `sub-api-client.js` — 副 API 双通路客户端、接受闸重试、探针与诊断日志
- `data-engine.js` — 核心状态引擎、MVU 三级读取链、衣橱互斥与情感状态机
- `prompts.js` — 提示词与情感规则外挂世界书模板
- `book-widget.js` — 复古哑光皮质 3D 悬浮书与开合动画
- `star-map.js` — 交互式 3D 羁绊星图
- `index.js` — 主界面渲染、交互与事件挂载
- `style.css` — 4 套双色分层主题与响应式样式
