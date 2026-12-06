# 星辉典籍 · MVU 通用记录册 v1.3.5

通用 SillyTavern / TauriTavern 外挂状态栏与人物档案记录册扩展，提供高色差堆叠纸卡、3D 双面翻转私密档案、交互式 3D 羁绊星图、人物日记与评论、独立情感规则外挂世界书、双通道省 Token 注入，以及「观测者 v5.4」悬浮收纳适配。

## 安装方式

1. 解压压缩包中的 `st-chronicle-grimoire` 文件夹到 SillyTavern 扩展目录：
   `public/scripts/extensions/third-party/st-chronicle-grimoire`
2. 重启或刷新酒馆页面即可生效；升级时直接覆盖同名文件。
3. 也可直接用浏览器双击打开 `chronicle-grimoire-preview-v1.3.4.html` 离线预览全部界面与情感结算模拟器。

## 更新日志（v1.3.5）

- **彻底禁用正文与人设纯文本乱抓变量入库**：
  - 移除 `extractMVUUpdateFromST` 对聊天正文 `m.mes` 的 `<UpdateVariable>` / `<grimoire_update>` 扫描，MVU 同步仅读取宿主结构化变量（`stat_data` / `m.variables` / `TavernHelper`）。
  - 移除人设预设 `parseStructuredPersona` / `splitAppearanceSentences` 的正则切分入库与 `applyParsedPersonaToUser` 的自动回写循环，防止误抓与手动删除后复活。
  - 副 API / 主 API 正文提取通道默认拦截写入 `items` / `props` / `skills`（服饰 `clothing` 与自动补全不受影响）。
- **物品与技能严格区分与入库校验（`sanitizeInventoryEntry`）**：
  - 技能栏仅收录明确技能、功法法术、异能、专业技艺与天赋，拆分子标签（`主动技能` / `被动技能` / `功法法术` / `专业技艺` / `天赋`），剔除模糊的 `能力` / `特长` 字段。
  - 自动拦截体质体能、性格特点（如“口风严密”）、日常动作/生活习惯（如“长跑”“单手剥鸡蛋极快”）、弱点痛点（如“弱点：身高是绝对痛点”）以及场景噪音词/完整陈述句。
- **旧存档自动迁移清理（v13）**：刷新页面加载旧存档时，自动清除此前 `提取自人设预设` 及不符合规范的脏条目。

## 核心特性（v1.3.4 基础）

1. **双通道底层注入与省 Token 引擎**
   - 通过 `TavernHelper.eventMakeLast` / `SillyTavern.eventSource.makeLast` 拦截 `CHAT_COMPLETION_PROMPT_READY` 与 `GENERATE_AFTER_COMBINE_PROMPTS`（保留 `setExtensionPrompt` 兜底）。
   - 支持智能适配（`auto_adapt`）、历史 `<grimoire_update>` 与 `<UpdateVariable>` 剥离（Chat 与 Text Completion 双通道一致）、多模态消息全文本段处理、Assistant Prefill 避让、双通道 `@D` 深度零偏移与增量聊天标签隐藏。
2. **独立情感规则 · 外挂世界书（默认关闭 · 0 Token）**
   - 三套内置严格模板：**极简省流版（~465 tok，按需仅注待破锁契机）**、**铁律精算版**、**深度心理协奏版**，支持导出标准 SillyTavern 世界书 JSON。
   - 完整双向数学硬校验：恶感滞回封锁 + `N:1` 破冰累计、六道好感锁（50/60/70/80/90/100）、好感护盾、崩塌加速、双 90 病态癫狂 98 死锁（支持双向防误锁 / 单向连锁）、同性好感上限，以及离线 **🧮 情感结算模拟器**。
   - 内置 **防上一楼漏记补录（`lateRegistered`）** 与 **既有亲友基础好感（`isBaseline`）**，并明确 **夫妻 / 恋人等名分 ≠ 必然高好感**（须结合角色背景判定）。
3. **API 自动生成穿戴服饰 & 主 API 手动授权隔离**
   - 填入副 API 后，对未特别标注穿着（且非明确全裸）的角色自动生成合理穿戴服饰（逐件拆分含内衣/内裤/袜/鞋）；物品页提供 `✨ AI 补全服饰` 一键补齐。
   - 主 API 静默调用（同步、日记、评论、着装评价、服饰补全）严格校验手动解锁开关，并内置重入保护避免污染自身请求。
4. **防误触恢复默认 · 标签点击居中 · 楼层快照回滚**
   - 顶部书签栏、物品分类标签栏与角色切换条点击后自动平滑居中，不再跳回最左侧。
   - 所有拉条滑块、自定义文本/提示词、六道锁契机及羁绊编辑滑块均配备 **单项 `↺` 恢复默认**（修改后亮金高亮）与 **分区 `↺ 恢复本区默认`** 按钮；修复移动端拉条右侧数值被裁切的问题。
   - 自动保留最近 **8 份轻量化楼层快照**（剔除 base64 头像并在回滚时自动回填），支持重摇（Swipe）/ 删楼自动回溯基线与手动一键回滚。
