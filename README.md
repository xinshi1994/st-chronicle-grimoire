# 星辉典籍 · MVU 通用记录册 (Chronicle Grimoire) v1.0.3

适用于 **SillyTavern（酒馆）** 与 **TauriTavern（手机端 / 电脑端）** 的通用角色扮演资料记录册插件，支持 **MVU 变量模式**、**副 API 精准检索模式** 与 **混合模式**，可在任意角色卡与世界观中自动读取：
- 角色卡设定（description / personality / scenario / system_prompt）
- 聊天正文（可调读取最近 N 层）
- 思维链 CoT（自动识别 `reasoning` 字段与 `<thinking>` / `<thought>` / `<think>` / `<cot>` 标签）
- 世界书 World Info（支持角色卡内嵌 `character_book`、聊天绑定世界书与全局启用世界书）
- `{{user}}` 人设设定与头像

---

## v1.0.3 更新说明

- **TauriTavern 启动时序适配**：自动等待 `window.__TAURITAVERN__.ready` 与 `APP_READY` 信号，并加入上下文与扩展抽屉懒加载兜底监听，避免手机端启动慢时偶发未挂载或事件未绑定。
- **手机端 / 电脑端双端悬浮位置独立记忆**：分别记录窄屏（≤720px）与宽屏（>720px）的拖拽坐标，跨端同步配置或横竖屏切换不再错位；适配刘海屏 / 底部导航栏安全区。
- **副 API 跨域与网络错误友好提示**：直连失败时直接提示排查 Base URL、网络或中转站 CORS 策略。

---

## 核心特性

1. **漂浮自动翻页悬浮书（可拖拽）**
   - 正交 3D 严格对齐的深蓝宝石切面 + 象牙白硬壳 + 四角立体鎏金护角（无封皮光纹与书脊星星）。
   - 柔和漂浮特效 + **每 3.5 秒 SVG SMIL 贝塞尔自动翻页**（可在设置中心调整间隔/尺寸/开关或上传自定义封皮）。
2. **顶部插入式书签标签**
   - **角色档案**：堆叠式人物卡片，第 1 张固定为 `{{user}}`，切页时前一张动态滑出窗口。女性身体档案顺序：**面容 / 脸 → 身材 / 曲线 → 足部 → 胸部 → 臀部 → 穴 / 私密 → 生理状态**；男性：**面容 / 脸 → 身材 / 体格 → 鸡巴 / 私密 → 生理状态**。
   - **物品记录**：同款堆叠人物卡动效，记录服饰 / 物品 / 道具 / 技能，支持一键切换 **仅记录 `{{user}}`** 或 **全角色记录**。
   - **羁绊星图**：纯净交互式 **3D 宇宙星图**，支持拖拽旋转、滚轮/双指缩放、点击星核聚焦与双环鎏金准星、点空白返回全星图；下方展示现实关系、好感/恶感双进度条与第一人称心理评价/吐槽。
   - **人物日记**：**仅在用户主动点击时生成**，支持多选情绪基调与自定义方向，默认约 500 字（250–1000 字可调），支持置顶、复制与删除。
   - **设置中心**：4 套主题配色、字体/字号/缩放与宽度、悬浮书特效、MVU / 副 API / 混合模式切换、数据源勾选、JSON 导出/导入。

---

## 安装方法

### 方式一：TauriTavern / SillyTavern 通过 Git 仓库安装（手机 + 电脑双端最推荐）
1. 在 GitHub、GitLab 或 Gitee 新建一个**公开（Public）**仓库（如 `st-chronicle-grimoire`）。
2. 解压 `st-chronicle-grimoire-v1.0.3.zip`，将 **`st-chronicle-grimoire` 文件夹内的所有文件** 上传到仓库根目录（确保 `manifest.json` 和 `index.js` 直接在根目录，不要多套一层文件夹）。
3. 在 TauriTavern / SillyTavern 中进入 **扩展 → 安装扩展**，粘贴仓库 HTTPS 地址即可安装。
4. 以后在电脑端粘贴**同一个链接**即可安装；后续有新版本时，更新仓库文件后在两端点击「更新扩展」即可同步。

### 方式二：本地手动放入目录（无需建仓库）
将解压后的 `st-chronicle-grimoire` 文件夹整体复制到对应目录后重启：
- **TauriTavern 个人目录**：`data/default-user/extensions/st-chronicle-grimoire/`
- **TauriTavern 全局目录**：`data/extensions/third-party/st-chronicle-grimoire/`
- **标准 SillyTavern**：`SillyTavern/public/scripts/extensions/third-party/st-chronicle-grimoire/`

### 方式三：浏览器独立预览
无需安装，直接用手机或电脑浏览器打开压缩包内的 `preview.html` 即可体验完整界面与动效。
