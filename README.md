# 星辉典籍 · MVU 通用记录册 v1.2.7

通用 SillyTavern / TauriTavern MVU 状态栏与人物档案记录册扩展，完整保留防污染读取与 `{{user}}` 人设预设唯一优先逻辑。

## v1.2.7 更新内容

1. **修复打开并关闭记录册后 SillyTavern 卡屏/无法点击的严重问题**
   - **根因 1（CSS 隐形层拦截点击）**：原 `.cg-card-front` 与 `.cg-deck-card.is-flipped .cg-card-back` 带有 `pointer-events: auto`，在 CSS 中子元素 `pointer-events: auto` 会覆盖父容器 `.cg-overlay` 的 `pointer-events: none`，且关闭后 `.cg-overlay` 未切换为 `display: none`，导致透明纸卡继续在 `z-index: 9990` 吞掉全屏点击。现已改为：
     * `.cg-overlay` 未打开时默认 `display: none; visibility: hidden; pointer-events: none;`
     * `.cg-overlay:not(.is-open), .cg-overlay:not(.is-open) * { pointer-events: none !important; }`
     * `.cg-card-front` / `.cg-card-back` 的 `pointer-events: auto` 严格限定在 `.cg-overlay.is-open` 下
     * 关闭过渡期间立即移除 `backdrop-filter`，避免移动端 WebView / Tauri 合成层卡死
   - **根因 2（跨窗口 `performance.now()` 时钟不一致）**：在酒馆助手 iframe 中运行 `window.top.requestAnimationFrame` 时，修复了 `book-widget.js` 与 `star-map.js` 的时间戳基准，并为开/合书动画与 `close()` 增加独立超时兜底 watchdog，确保 `#cg-book-flip-stage`、`isClosing` 与悬浮书状态 100% 释放。
   - **根因 3（残留弹窗与焦点）**：关闭记录册时自动清理任何未关闭的 `.cg-submodal-backdrop` 与下拉菜单，并失焦内部控件以归还酒馆页面交互焦点。
2. **移除所有「婴幼儿须记纸尿布」提示与相关规则**
   - 随身名录「穿着服饰」缺漏提醒条精简为 `（未穿请标真空/裸足/赤脚）`。
   - 同步清理角色编辑器、添加条目弹窗、槽位下拉、段落描写、MVU 规范与副 API 提示词中的纸尿布/婴幼儿字样。
3. **支持星辉典籍多方式收纳（不挡聊天界面）**
   - **贴边书签收纳条**：点击记录册顶栏 `⇥ 收纳`、点击悬浮书角落微缩收纳标、或将悬浮书拖至屏幕最左/最右边缘松手（支持开关），即可收拢为紧贴边缘的纤细复古皮质半透明书签条（宽 24px，带状态光点）。
     * 单击书签条直接打开记录册（关闭后保持收纳态不乱弹）
     * 上下拖动可自由调整停靠高度并独立保存
     * 向屏幕内侧横向拖出（> 34px）或点击顶栏 `⇤ 放出` 可随时恢复完整悬浮书
   - **完全隐藏模式**：可在「设置中心 → 悬浮书设置」选择 `完全隐藏`，彻底不占屏幕。
   - **酒馆原生扩展菜单集成**：自动注册 `#extensionsMenu`（输入框旁魔法棒菜单）入口与扩展设置抽屉快捷按钮，完美兼容第三方酒馆收纳球/顶栏收纳插件及酒馆助手快捷按钮。
