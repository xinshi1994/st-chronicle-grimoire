# 星辉典籍 · MVU 通用记录册 v2.1.1（热修加载问题）

在 `v2.0.0`（A+B+C 完全体）基础上，针对实测截图反馈完成 **5 项定向修复与增强**（+1 项衣橱部位误判 Bug 修复），100% 兼容旧存档与设置。

## 安装与覆盖升级

1. 解压压缩包中的 `st-chronicle-grimoire` 文件夹到 SillyTavern 扩展目录：
   `public/scripts/extensions/third-party/st-chronicle-grimoire`
2. 直接覆盖同名文件并 **强刷酒馆页面（`Ctrl+F5`）**；已有聊天中的 `User` 占位名、重复 `与「未知」初遇`、`未公开` 占位词将在加载时自动清理归一。

## v2.1.1 热修说明

- **修复扩展无法加载 / 复选框置灰不可点击的严重语法错误**：修复 `prompts.js` 中 `DEFAULT_SUB_API_SYSTEM_PROMPT` 模板字符串内第 188–197 行 56 处未转义的反引号 `` ` `` 导致的 `SyntaxError`（该错误会导致 TauriTavern / SillyTavern 导入模块失败并卡在「正在加载第三方扩展」）。
- **正则转义加固**：将 `data-engine.js` 中 6 处正则内的 `{{user}}` 规范转义为 `\{\{user\}\}`，提升移动端 WebView 兼容性。

## v2.1.0 更新日志

1. **主角实名优先（修复读成 `User`）**：
   - `resolvePlayerName()` 升级为 5 级解析链：人设预设正文 `姓名` → SillyTavern `powerUserSettings.personas` 映射表 → `ctx.name1` / DOM `#your_name` → 最近用户消息发送者名 → 中文头像文件名兜底；只要存在真实姓名就跳过 `User / user / 你 / 旅者` 等占位词。
   - 未修改的旧版提取提示词自动平滑升级；`mergePatchIntoData` 与 `ensureUserFirstAndNormalized` 自动将占位名升级为主角实名。
2. **以典籍好恶感为准自动校正角色卡自带变量**：
   - `emotion.overrideHostVars` 现**默认开启**（且无需开启全套情感规则即可独立生效），同步、镜像写入与编辑羁绊时自动把典籍好恶感回写到 `chatMetadata.variables.stat_data`、最新 AI 楼层 `m.variables[swipe_id].stat_data` 及 `TavernHelper` 聊天/楼层变量。
   - 若某 NPC 尚无 `NPC → 主角` 羁绊，自动回退使用 `主角 → NPC` 羁绊进行校正；递归深度提升至 8 层，兼容 `[数值, "说明"]` 与 `{ value / 当前 }` 封装结构。
   - 注入 `<grimoire_state>` 时附带权威对齐提示，引导主 AI 同步修正卡内变量；**✦ 羁绊星图** 顶栏新增 **`⇄ 校正卡内好感`** 一键按钮。
3. **清理 `命运的邂逅` 中的「未知 / User / 冲突主角」重复条目**：
   - 提示词明确禁止双主角混录与输出 `未知 / User`，要求同一对象只保留 1 条初遇。
   - `mergePatchIntoData` 与 `ensureUserFirstAndNormalized`（旧档加载自动清洗）统一将 `未知 / 未知名 / User / 你 / 冲突主角` 归一到唯一主角实名，并按 `targetName` 与 `roast` 自动去重（`bonds` 与 `partners` 同步去重归一）。
4. **穿着服饰变化同步到正文（默认关闭省 Token）**：
   - 新增独立开关 **`着装变化同步正文`（`inject.outfitToStory`）**，可在 **设置中心 → 典籍注入与省 Token** 或 **❖ 物品记录 → 当前着装概览** 顶栏一键切换。
   - 开启后记录玩家在衣橱中的穿戴/脱下/套装切换事件（`_pendingOutfitEvents`），在下一轮主 AI 生成时注入 `<grimoire_outfit_sync>` 引导自然写出脱衣/换装互动（实际发送后自动消费一次性动作提示，保留最新实时着装）。
   - **顺带修复衣橱部位误判 Bug**：修复 `黑色过膝长裙` 因含“过膝”被 `inferItemSlot` 误标为「袜类」并与丝袜互斥的问题。
5. **背面私密档案全量 NSFW 自动补全（除私密对象外不留空）**：
   - `partners`（私密对象与行房记录）保持真实性铁律（无实际性关系必为 `[]`，次数为精确正整数）。
   - 其余 `preferences`、`weaknesses`、`scent` 及对应性别 `body` 全部位，要求 AI 按 **NSFW 成人向感官与性特征** 补全（有设定照设定扩展，无设定自主原创补全，严禁留空、严禁写「未公开 / 暂无 / 保密」或「晕血 / 喜欢安静 / SAN值」等日常 SFW 词）。
   - 新增 **`autoCompletePrivateProfileViaApi`** 与开关 `subApi.autoGenPrivateNsfw`（默认开）；**私密档案背面右上角**与**编辑私密弹窗**新增 **`✦ AI补全私密`** 一键按钮（无 API 时编辑弹窗提供基础 NSFW 模板兜底）。
   - 兼容将模型误输出在顶层旧 `body` 中的 `nakedFull / breasts / nipples / hips / vagina / anus / feet / penis / scrotum` 自动迁入 `privateProfile.body`。
