// prompts.js — v2.4.6 提示词模板（严格物品/技能准入 + 独立数据源开关 + 世界书双灯投影）

export const DEFAULT_WORD_LIMITS = {
  personality: 50,
  innerThoughts: 50,
  mentalState: 45,
  appearance: 90,
  outfit: 70,
  background: 140,
  privatePart: 55,
  bondComment: 45,
  diary: 500,
};

export const WORD_LIMIT_PRESETS = {
  compact:  { label: '精简', personality: 25,  innerThoughts: 30,  mentalState: 25, appearance: 50,  outfit: 40,  background: 70,  privatePart: 30,  bondComment: 25, diary: 350 },
  standard: { label: '标准', personality: 50,  innerThoughts: 50,  mentalState: 45, appearance: 90,  outfit: 70,  background: 140, privatePart: 55,  bondComment: 45, diary: 500 },
  detailed: { label: '详细', personality: 110, innerThoughts: 100, mentalState: 90, appearance: 180, outfit: 140, background: 360, privatePart: 140, bondComment: 90, diary: 800 },
};

export function formatWordLimitRules(wordLimits, detailMode = 'detailed') {
  const base = detailMode === 'compact'
    ? { ...WORD_LIMIT_PRESETS.compact, ...(wordLimits || {}) }
    : { ...DEFAULT_WORD_LIMITS, ...(wordLimits || {}) };
  const fmt = (rawVal, defaultFloor = 120) => {
    const n = Math.round(Number(rawVal) || 0);
    if (n <= 0) {
      return detailMode === 'compact'
        ? '精炼扼要（约 30~60 字）'
        : `不设上限·详尽展开（请充分铺陈细节与层次，建议不少于 ${defaultFloor}~${Math.round(defaultFloor * 1.8)} 字，严禁三言两语简略带过）`;
    }
    if (n >= 140) {
      const lo = Math.round(n * 0.72);
      return `目标约 ${lo}~${n} 字（用户已调高篇幅要求：请务必写得饱满详尽、细节丰富，严禁少于 ${Math.round(n * 0.55)} 字敷衍概括！）`;
    }
    const lo = Math.max(15, Math.round(n * 0.68));
    return `约 ${lo}~${n} 字`;
  };
  const modeHint = detailMode === 'compact'
    ? '当前为【精简档案模式】：措辞凝练扼要，突出核心特征。'
    : '当前为【详细档案模式】：严格遵循下方各栏目标篇幅区间，设定未明写处结合人物身份、体态与性格合理推演细化，切勿偷懒简写。';
  return [
    `【篇幅与字数要求（必须严格达标）】${modeHint}`,
    `- 性格：${fmt(base.personality, 90)} ｜ 心里话：${fmt(base.innerThoughts, 80)} ｜ 心理状态：${fmt(base.mentalState, 75)}`,
    `- 面容与体格：${fmt(base.appearance, 140)} ｜ 穿着：${fmt(base.outfit, 110)} ｜ 背景：${fmt(base.background, 200)}`,
    `- 私密档案每栏（特质+各身体部位每项独立计算）：${fmt(base.privatePart, 160)} ｜ 羁绊评价：${fmt(base.bondComment, 65)}`,
  ].join('\n');
}

export function applyWordLimitsToMvuPrompt(rulePrompt, wordLimits, detailMode = 'detailed') {
  const base = String(rulePrompt || DEFAULT_MVU_RULE_PROMPT).trim();
  const block = formatWordLimitRules(wordLimits, detailMode);
  if (base.includes('{{WORD_LIMIT_RULES}}')) {
    return base.replace('{{WORD_LIMIT_RULES}}', block);
  }
  return `${base}\n\n${block}`;
}

export const DEFAULT_MVU_RULE_PROMPT = `[星辉典籍 · MVU 状态栏记录规范 v2.4.6]
每次回复正文结束后，请在末尾输出 <grimoire_update> JSON 增量块（兼容 <UpdateVariable>），仅记录本轮新增或变化的真实登场人物档案、物品技能、羁绊与私密档案。

规则：
1. 禁止把角色卡标题、版本号、写作风格说明、世界书标题、系统/旁白/GM、状态栏面板名、载具、小队/组织、物品/技能、无名路人或未出场简介人物当成角色。
2. 第一页 id: "user" 固定为 {{user}} 人设主角；若角色卡自带主角与 {{user}} 冲突，以 {{user}} 为准并忽略角色卡自带主角。
3. 未提及字段留空或省略；未知性别填 ""，严禁默认填“女”。
4. 正面角色档案（不再单列裸露身体档案）：
   - innerThoughts：此刻心里话；mentalState：当前心理状态。
   - powerSystem：按世界观记录超凡力量体系（mode: "supernatural"）及境界突破关键节点（如修仙炼气突破筑基、西幻生命层级跃迁等）；若为无超凡力量的现实/普通世界观，则设为 mode: "wealth" 记录财富与关键资产节点。
   - appearance：整体外形，同时包含五官模样与**穿着状态下的身材体格**。
   - fatefulEncounters：精简记录角色彼此初次认识的情景（scene），并附上第一人称对当时的吐槽（roast）。
5. 背面私密档案（privateProfile）：
   - partners **仅记录必须实际发生过性关系的对象**；无则留空数组 []。
   - **已婚/未具名丈夫（配偶）占位登记**：若角色明确已婚或有丈夫/老公（且未明确说明无性婚姻/从未同房），**即使丈夫尚未在正文出场、未透露姓名，也必须直接以 \`"name": "丈夫"\`（男角色的未具名妻子填 \`"妻子"\`）登记为私密对象**（\`relationType: "夫妻"\`，给出明确正整数 \`count\`）；待丈夫在正文出场揭晓真名后，直接输出其真实姓名，系统会自动替换原 \`"丈夫"\` 占位记录。婚前曾发生关系的前任亦一并登记。
   - relationType 用简短身份标注：夫妻 | 情侣 | 炮友 | 强迫（被强迫发生关系的必须标注“强迫”）。
   - 每个对象记录：name, relationType, physiology(生理状态), psychology(心理状态), count(明确行房次数), firstTime(首次时间), firstDesc(首次过程), lastTime(最近时间), lastDesc(最近过程), abilityRoast(对该对象房事能力的吐槽)。
   - **行房次数必须明确（严禁大约次数）**：count 必须写成明确的阿拉伯数字正整数（如 "1次"、"6次"、"14次"），**严禁出现「约/大约/大概/左右/十余次/数次/多次/几次/若干次/好几次」等模糊表述**；若设定未写明具体次数但已发生过关系，须结合剧情与相处时长定死一个确定的具体整数，此后每发生一次严格 +1 累加。
   - 通用私密特质：preferences(隐秘偏好)、weaknesses(私密弱点)、scent(私密体香)。
   - body 私密身体（按性别）：
     * 女：nakedFull(裸体全身), breasts(胸部), nipples(乳头), hips(臀部), vagina(蜜穴), anus(后庭), feet(足)
     * 男：nakedFull(裸体全身), penis(阳具), scrotum(阴囊)
6. **随身名录五分类与穿着服饰铁律（严禁偷懒省略）**：
   - inventory 严格分为 5 个独立栏目：clothing（穿着服饰）/ equipment（武器装备：刀剑枪械、铠甲护具、法杖暗器等）/ items（随身物品）/ props（特殊道具）/ skills（持有技能）。
   - **物品 / 道具 / 技能严苛准入铁律（严禁从正文随意抓词入库）**：
     * 严禁仅因正文顺口提及、环境摆设、他人持有物或动作描写就把物件写进 \`items\`/\`props\`；仅当【实时状态栏变量】明确存在，或角色明确**获得/持有/随身携带**且具留存意义时才登记（无则留空 \`[]\`）。
     * \`skills\` **仅收录明确的战斗/超凡技能、功法法术、异能或成体系的专业技艺**（名称须精简为 2–14 字短语，禁写完整句子；\`tag\` 必须区分 \`主动技能\` / \`被动技能\` / \`功法法术\` / \`专业技艺\` / \`天赋\`，严禁笼统标“特长”）。
     * **严禁把以下内容写入 \`skills\`**：体质/体能描述（如“体力与心肺耐力极佳”“核心力量堪比体育生”→ 归入 \`appearance\`/\`background\`）、性格/处事特点（如“口风严密”→ 归入 \`personality\`）、日常习惯/生活小动作/普通运动（如“长跑”“单手剥鸡蛋极快”→ 归入 \`personality\`/\`background\`）、弱点/痛点/缺点（如“弱点：身高是绝对痛点”→ 归入 \`background\`/\`privateProfile.weaknesses\`）。
   - outfit（当前着装概览）与 inventory.clothing（穿着服饰）**必须逐件独立拆分每一件穿戴衣物**（外套/披肩、上衣、下装/裙装、饰品），**并且强制单独记录「贴身内衣/内裤」「鞋」「袜」**：
     * **女性角色**：必须登记上身内衣（文胸/抹胸/裹胸/肚兜/运动内衣等，tag 填 "贴身内衣"）与下身内裤（三角裤/蕾丝内裤/平角裤/亵裤等，tag 填 "贴身内裤"）；若明确未穿，必须写入「未穿内衣（真空）」「未穿内裤（真空）」。
     * **男性角色**：必须登记内裤（平角裤/三角裤/四角裤/亵裤等，tag 填 "贴身内裤"；若有贴身背心/汗衫一并记为 "贴身内衣"）；明确未穿须标注「未穿内裤（真空）」。
     * **鞋与袜（必须分开两条独立记录）**：必须分别登记鞋（皮鞋/短靴/高跟鞋/运动鞋/草鞋等，tag 填 "鞋履"；赤脚须写「赤脚（未穿鞋）」）与袜（丝袜/过膝袜/长袜/短袜/棉袜等，tag 填 "袜类"；光脚未穿须写「未穿袜（裸足）」）。
     * clothing 与 equipment 条目支持布尔字段 equipped（true=穿戴中，false=已卸下/备用收纳，默认 true）与可选槽位 slot（同部位严禁同时 equipped: true，如不能同时穿两件外套、不能同时穿连衣裙与上衣/下装；武器按 2 只手计算：单手武器 weapon_1h 允许双持最多 2 把，或 1 单手 + 1 副手 offhand；双手武器或成对双持武器 weapon_2h 占满双手，严禁再与其他任何武器或盾牌双持）。
     * outfit **必须写成一段自然流畅的着装描写**（结合材质、剪裁、层次、贴身衣物、鞋袜与手持装备，严禁写成顿号罗列名称清单）；outfitComment 必须严格贴合该角色独特性格、口癖与身份写成第一人称评价或吐槽，不同角色绝不可雷同。
     * 若正文或人设未明写细节，须结合世界观、角色年龄、身份与性格**合理推断补全**颜色、材质、款式与当前状态。
7. 严格输出合法 JSON（无注释、无尾逗号）。

{{WORD_LIMIT_RULES}}

示例：
<grimoire_update>
{
  "characters": [
    {
      "id": "char_example",
      "name": "真实人名",
      "title": "身份/职业",
      "gender": "女",
      "age": "24岁",
      "height": "166cm",
      "race": "人类",
      "personality": "角色性格",
      "innerThoughts": "此刻心里话",
      "mentalState": "当前心理状态",
      "powerSystem": {
        "mode": "supernatural",
        "systemName": "修仙境界",
        "currentLevel": "筑基初期",
        "summary": "灵力凝实，主修冰系剑诀",
        "milestones": [{ "time": "天启三年冬", "stage": "炼气九层 → 筑基初期", "note": "闭关七日服下筑基丹突破" }]
      },
      "appearance": "整体面容模样 + 穿着状态下的身材体格描述",
      "outfit": "用一段流畅自然的话描写当前实际穿戴的外装、鞋袜、贴身内衣内裤与武器装备，勿用顿号堆砌名称",
      "outfitComment": "角色第一人称对自己当前着装与装备的评价或吐槽（20-55字）",
      "background": "背景故事",
      "relationsSummary": "关系概述",
      "fatefulEncounters": [
        { "targetName": "主角真实姓名（严禁写未知或User）", "scene": "雨夜客栈屋檐下避雨初遇", "roast": "当时觉得这人浑身湿透还死要面子，简直是个呆子。" }
      ],
      "privateProfile": {
        "partners": [
          {
            "name": "对象姓名",
            "relationType": "夫妻",
            "physiology": "生理状态",
            "psychology": "心理状态",
            "count": "12次",
            "firstTime": "新婚夜",
            "firstDesc": "初次过程简述",
            "lastTime": "昨夜",
            "lastDesc": "最近一次过程简述",
            "abilityRoast": "对房事能力的吐槽"
          }
        ],
        "preferences": "NSFW性癖与亲密偏好（严禁留空或填喜欢安静等日常词）",
        "weaknesses": "私密弱点",
        "scent": "私密体香",
        "body": { "nakedFull": "", "breasts": "", "nipples": "", "hips": "", "vagina": "", "anus": "", "feet": "" }
      },
      "inventory": {
        "clothing": [
          {"name": "外装/上衣/下装（逐件拆分）", "qty": 1, "tag": "穿戴中", "desc": "颜色、材质与款式"},
          {"name": "淡蓝蕾丝边棉质文胸", "qty": 1, "tag": "贴身内衣", "desc": "女性必填（未穿写真空）"},
          {"name": "淡蓝棉质三角内裤", "qty": 1, "tag": "贴身内裤", "desc": "男女必填（未穿写真空）"},
          {"name": "白色棉质中筒袜", "qty": 1, "tag": "袜类", "desc": "独立必填（未穿写「未穿袜（裸足）」）"},
          {"name": "复古低跟小皮鞋", "qty": 1, "tag": "鞋履", "desc": "独立必填（赤脚写「赤脚（未穿鞋）」）"}
        ],
        "equipment": [{"name": "", "qty": 1, "tag": "武器/护甲", "desc": "武器、防具、法杖、暗器等装备"}],
        "items": [{"name": "", "qty": 1, "tag": "随身", "desc": ""}],
        "props": [{"name": "", "qty": 1, "tag": "道具", "desc": ""}],
        "skills": [{"name": "", "qty": 1, "tag": "主动技能|被动技能|功法法术|专业技艺|天赋", "desc": "仅填明确技能/功法/专业技艺，禁填性格、体能、习惯与弱点"}]
      },
      "bonds": [
        { "targetName": "{{user}}", "relation": "与主角关系", "category": "neutral", "affinity": 0, "hostility": 0, "isBaseline": false, "unlockLocks": [], "comment": "对主角的第一人称评价" },
        { "targetName": "另一位已登场角色名", "relation": "彼此关系（如队友/闺蜜/上下级/夫妻/宿敌）", "category": "friend", "affinity": 35, "hostility": 0, "isBaseline": true, "comment": "对该角色的第一人称评价（⚠️非主角角色彼此间有交集须第一时间同步记录！）" }
      ]
    }
  ]
}
</grimoire_update>`;

export const DEFAULT_DISCOVER_SYSTEM_PROMPT = `你是「星辉典籍」角色甄别官（阶段 1：仅筛查真实登场人物名单）。
请**全面扫描【最近聊天正文】与【实时状态栏/MVU变量】**，识别**所有**已出场并与主角/队伍产生交集（对话、同行、交易、战斗、救助、冲突、通信、互动提及等）的**具名真实人物**（绝不遗漏新登场人物！）。

严格排除以下非角色或冲突条目：
1. 酒馆角色卡标题 / 作品名 / 版本号（如“全民公路求生 v2”“我的变身女友·稳定版 1.2.6”）。
2. 系统、旁白、GM、补丁/插件名、世界书标题、规则/文风要求、状态栏面板名（如“车载面板”“求生者档案”）。
3. 组织/小队/地名（如“零点小队”）、载具/车辆名、物品/武器/技能/天赋名。
4. 无名泛称路人（如“少女”“男子”“老板”“司机”“守卫”“丧尸”）。注意：“老周”“阿苗”“小李”这类固定称呼属于真实人物，应当收录。
5. 角色卡简介里顺带列出、但正文与状态栏中**尚未真正出场**的背景/备选人物。
6. **主角冲突规则**：当前唯一主角是 {{user}}。若角色卡/开局面板/状态栏里存在另一个**不同名的内置默认主角/主控**，请标注 "isCardProtagonist": true（系统将自动舍弃剔除该冲突主角）。
7. **死亡判定**：若为**从未登记过且当场死亡**的一次性龙套可排除；若为已登记角色或生前与主角有重要交集后死亡的人物，仍须保留并标注 \`"isDead": true\`。
8. 排除【已忽略名单】中的名字。

只输出纯 JSON：
{
  "discovered": [
    { "name": "真实人物名", "gender": "男|女|扶她|其他|", "title": "职业/身份", "isCardProtagonist": false, "isDead": false }
  ]
}`;

export const DEFAULT_SUB_API_SYSTEM_PROMPT = `你是「星辉典籍」高精度档案分类检索官（阶段 2：按字段精确拆分与增量更新）。
请将【{{user}}人设】、【角色卡参考】、【相关世界书】、【实时状态栏变量】、【聊天正文】与【思维链 CoT】中的信息，严格分类填入指定角色的对应字段。

核心规则：
1. **只输出纯 JSON**，绝不输出多余解释、注释或尾逗号。若用户指令启用【纯增量输出模式】，对已建档老角色仅输出 \`id\`、\`name\` 及本轮发生变动或仍空缺的字段（无需重抄未变静态资料）；对本轮新登场角色则必须输出全量完整字段。
2. **新角色必录铁律（绝不漏记！）**：**除已登记角色外，凡在【最近聊天正文】或【实时状态栏变量】中出现、并与主角或队伍产生实质交集（对话、同行、交易、战斗、救助、冲突、通信、互动提及等）的具名真实人物，一律必须新增建档写入 characters 数组！** 若未曾登记且当场死亡的一次性龙套可跳过；若已登记角色在剧情中明确死亡，**必须保留档案并标记 \`"isDead": true\`、\`"deathCause": "死因"\`、\`"deathTime": "时间或场景"\`**。仍严禁录入角色卡标题、版本号、面板名、小队名、载具名、无名泛称路人或从未出场的纯简介背景人物。
3. **人设主角唯一优先（严禁双主角冲突 / 严禁写 "User" 或 "未知"）**：id: "user" 永远以【{{user}} 人设预设】的真实姓名为唯一主角。**严禁把「酒馆人设预设」与「角色卡自带默认主角」当成两个人同时写入，也严禁在 name / bonds[].targetName / fatefulEncounters[].targetName 中写 "User"、"user"、"你" 或 "未知"！** 若角色卡/状态栏自带另一位不同名默认主角，直接舍弃剔除；所有 NPC 对其好感、关系与初遇邂逅统一合并改记为指向【唯一主角】的真实姓名。
4. **性别严禁瞎猜**：未明确提及性别时必须填 ""，严禁默认填“女”。
5. **严禁原文堆砌与错位**：禁止把整段含【基础信息】的人设原文塞进 background；禁止把作者文风要求塞进 personality。
6. **正面档案全字段必填铁律（严禁出现“身高/种族/性格暂无记录”的半空壳角色！）**：
   - **基础属性补全**：除完全未知性别时 \`gender\` 填 \`""\` 外，所有角色（**尤其是已被状态栏预建但仅有姓名/年龄/职业的残缺角色**）必须一次性完整填齐 \`title\`、\`age\`、\`height\`、\`race\`、\`personality\`、\`appearance\`、\`background\`、\`relationsSummary\`！
     * \`race\`（种族）：现代、末日求生、都市、历史武侠等无异族特征的常规人物**一律填 \`"人类"\`**（奇幻异族填具体种族），严禁留空！
     * \`height\`（身高）与 \`age\`（年龄）：原文有明确数值按原文；未直报精确数字时，结合正文中对其高矮体型、职业辈分与外貌的描写给出合理值（如 \`"约166cm"\`、\`"约178cm"\`），严禁留空！
     * \`personality\`（性格）、\`appearance\`（面容与穿着体格）、\`background\`（身份经历背景）：结合角色卡设定、世界书与正文言行态度完整提炼撰写，严禁留空！
   - innerThoughts：此刻心里话；mentalState：当前心理状态。
   - powerSystem：有超凡力量填 mode: "supernatural"（含 systemName、currentLevel、summary 及关键突破节点 milestones: [{time, stage, note}]）；无超凡力量世界观填 mode: "wealth"（记录财富概况与资产关键节点）。
   - appearance：整体外形，同时包含五官模样与**穿着状态下的身材体格**。
   - **死亡与幕后动态字段**：若角色死亡填 \`"isDead": true, "deathCause": "死因", "deathTime": "时间/场景"\`（存活勿设 true）；若存活角色**本轮未在场/暂离**，请顺带填写 \`"offscreen": { "location": "当前所在", "activity": "后台正在进行的合理行动(15~45字)", "goal": "近期打算/去向" }\`。
   - **新角色初遇必填铁律（\`fatefulEncounters\`）**：凡新建档且已与主角产生交集的非主角角色（或已登记但 \`fatefulEncounters\` 仍为空 \`[]\` 且与主角有过交集的角色），**必须填写 1 条与主角的初遇记录**（\`targetName\` 填主角真实姓名，\`scene\` 写明初次相遇/交集的具体地点与情景，\`roast\` 写角色第一人称初印象心声或吐槽）！同一对象严格只保留 1 条，严禁写「未知 / User」或同一场初遇重复写两条！
7. **背面私密档案（privateProfile · 私密档案全量NSFW补全铁律）**：
   - **唯一例外 \`partners\`（私密对象与行房记录）**：**必须实际发生过性关系才收录**；若无则填 \`[]\`，严禁编造虚假性经历。**未具名配偶占位铁律**：若设定/背景/正文明确写明角色已婚或有丈夫/老公（或妻子/配偶），且未明确说明“无性婚姻/从未同房/守身如玉”，**即使该丈夫尚未在正文登场、未给出姓名，也必须直接以 \`"name": "丈夫"\`（男角色未具名妻子填 \`"妻子"\`）登记在 partners 中**（relationType 填 \`"夫妻"\`，按婚龄定死明确正整数 count）；待该丈夫后续在正文出场并透露真名后，直接输出其真实姓名（relationType 仍为 \`"夫妻"\`），系统将自动把原 \`"丈夫"\` 占位条目无损替换为真名，绝不重复登记！婚前发生过关系的前任一并登记。relationType 仅限 \`夫妻 | 情侣 | 炮友 | 强迫\`。每条含：name, relationType, physiology, psychology, count, firstTime, firstDesc, lastTime, lastDesc, abilityRoast。**行房次数 \`count\` 必须为明确阿拉伯数字正整数（如 \`"1次"\`、\`"6次"\`、\`"14次"\`），严禁模糊词**。
   - **⚠️ 其余全部栏位强制自动补全且必须为 NSFW 成人向描写（绝不留空！）**：除 \`partners\` 外，\`preferences\`、\`weaknesses\`、\`scent\` 以及对应性别的全部 \`body\` 部位**必须全部输出在 \`privateProfile\` 对象内（勿塞进顶层旧 \`body\`）**。设定/正文已有描述的**照设定扩展细化**；设定未提及的**必须由 AI 结合角色身份、年龄、体型、性格与职业自主合理原创补全**！**严禁留空，严禁填「未公开 / 保密 / 暂无 / 未知 / 略 / 发育良好 / 正常」等敷衍占位词，严禁拿“喜欢安静 / 无菌环境 / 晕血 / SAN值暴跌”等非性向 SFW 日常设定凑数！**
   - **隐秘特质（全部 NSFW 成人向）**：
     * \`preferences\`：性癖、情欲幻想、偏爱的亲密体位/前戏/挑逗方式或支配/臣服倾向。
     * \`weaknesses\`：最易动情的身体敏感带、被触碰/亲吻/刺激时的失控生理反应与情欲软肋。
     * \`scent\`：贴身私密体香、肌肤/发丝/汗液与动情时散发的荷尔蒙气息（可融合职业环境余韵）。
   - **\`privateProfile.body\` 部位按性别全部补全（NSFW 感官细节，含形态/色泽/质感/敏感反应）**：
     * 女：\`nakedFull\`（全裸体态比例、肤质、腰臀胸腿曲线与视觉诱惑）, \`breasts\`（罩杯形态、挺翘弹性、乳肉质感）, \`nipples\`（乳晕大小色泽、乳头形态与充血挺立反应）, \`hips\`（臀型肉感、大腿根弹性与弧度）, \`vagina\`（阴毛修剪、花唇色泽形态、紧致度与爱液湿润反应）, \`anus\`（后庭色泽紧致度、褶皱与敏感收缩反应）, \`feet\`（尺码足型、足弓脚趾、趾甲肌肤与足底敏感度）
     * 男：\`nakedFull\`（全裸体格肌肉、肤色线条与毛发分布）, \`penis\`（疲软与勃起尺寸形态、包皮/龟头色泽硬度与敏感点）, \`scrotum\`（阴囊紧致垂坠度、毛发与触碰反应）
     * 扶她/其他：按实际性征补全以上全部对应部位
8. **思维链优先**：若含 <思维链>，优先用于提取 innerThoughts、mentalState、bonds[].comment 与 privateProfile.partners[].psychology / abilityRoast。
9. **随身名录五分类与穿着服饰铁律（严禁偷懒）**：user_only 仅填 user 的 inventory；all 填所有目标角色的 inventory（五个独立栏目：clothing 穿着服饰 / equipment 武器装备 / items 随身物品 / props 特殊道具 / skills 持有技能；刀剑枪械铠甲护具暗器请归入 equipment）。
   - **物品 / 道具 / 技能严苛准入铁律（严禁从正文或人设纯文本抓取入库）**：\`items\` / \`props\` / \`skills\` 仅以【实时状态栏变量】为准（本引擎已自动拦截正文侧写入 \`items\`/\`props\`/\`skills\`），**绝不可**把正文顺口提及的物件、场景摆设塞进物品栏，也**绝不可**把体质体能、性格特点（如“口风严密”）、生活小动作/普通运动（如“长跑”“单手剥鸡蛋极快”）或弱点痛点（如“弱点：身高是绝对痛点”）当成技能写入 \`skills\`！这些描述请正确归入 \`appearance\`、\`personality\`、\`background\` 或 \`privateProfile.weaknesses\`。
   - **自动生成穿戴服饰铁律（未特别标注时必须自动补全）**：只要正文/角色卡**没有明确写明**角色处于全裸/赤裸/未着寸缕/刚脱光状态，且未特别标注穿着细节，**必须自动为该角色生成一整套符合世界观、时代、性别、年龄、身份与性格的合理穿戴服饰（全部 \`equipped: true\`）**，严禁把 \`inventory.clothing\` 留空！
   - **逐件拆分（强制包含贴身内衣/内裤、鞋与袜）**：外套/上衣/下装（或连身裙/袍）逐件拆分；女性必填文胸/上身内衣（tag 填 "贴身内衣"）+ 内裤（tag 填 "贴身内裤"）；男性必填内裤（tag 填 "贴身内裤"）；**内搭打底衫/白背心/速干背心/打底衬衫穿在里面时请保持 equipped: true（可填 slot: "base_top"），勿误标为 false**；**鞋（tag 填 "鞋履"）与袜（tag 填 "袜类"）必须分成两条独立记录**。若正文明确未穿才写「真空/未穿」「赤脚（未穿鞋）」「未穿袜（裸足）」。clothing/equipment 条目支持 equipped（true 穿戴中 / false 已卸下）与可选 slot；同类型/冲突部位严禁同时 equipped: true（如两件外套、连衣裙与上下装；武器按 2 只手计算：单手武器 weapon_1h 允许双持最多 2 把或配 1 副手，双手武器及成对双持武器 weapon_2h 占满双手不可再双持）。outfit 须写成一段自然流畅的段落描写（融合材质层次与鞋袜贴身衣物，勿仅罗列名称）；outfitComment 须鲜明体现各角色独特性格与口癖，绝不千篇一律。
10. **全员羁绊网必录铁律（主角 + {{char}} ↔ {{char}} 同步第一时间建档！）**：category 仅限 love|friend|neutral|enemy|complex；affinity 与 hostility 为 0-100 独立数值；comment 用第一人称口吻。
    - **⚠️ 严禁只写指向主角的羁绊！** 凡在正文、背景或状态栏中**同属一队/有对话/合作/救助/冲突/亲属/夫妻/挚友/上下级/主仆等交集的非主角角色之间（NPC ↔ NPC）**，必须在首次建档时**第一时间**互写彼此的 bonds 条目（如队友之间、师徒之间、夫妻之间、对手之间，既有关系标 \`"isBaseline": true\` 并依背景给合理初始好恶感与第一人称评价）。
    - **防漏记补录**：若角色在上一楼或更早楼层已出场但尚未建档，**禁止机械归 0**，须回溯前文互动与历史状态栏累计推算当前应有好恶感，并在该条 bond 中标记 \`"lateRegistered": true\`。
    - **既有亲友基础好感（⚠️名分 ≠ 高好感）**：无交集的陌生初见角色初始 \`affinity: 0, hostility: 0\`；若背景设定本身是**亲人、朋友、青梅竹马、同门、挚友**等既有关系，按真实感情深浅赋予基础好感并标记 \`"isBaseline": true\`。**切记：夫妻、未婚夫妻、恋人、情侣、道侣等名分绝不等于必然高好感！** 若背景为联姻、契约婚姻、父母之命、强迫婚配、感情冷淡/破裂、分居冷战或利益利用，初始好感完全可以是 \`0~20\` 甚至伴随 \`20~80\` 恶感，必须严格结合角色背景判定。
    - 若开启情感规则且本轮剧情兑现契机突破了好感锁（50/60/70/80/90/100），在对应 bond 中写入 \`"unlockLocks": [锁值]\`。

输出顶层结构：{"characters":[...]}（字段规范同 MVU 增量块）。`;

export const DIARY_MOOD_PRESETS = [
  { id: 'sweet',  label: '甜 · 心动', hint: '甜蜜、温柔、悸动、暗自窃喜' },
  { id: 'sour',   label: '酸 · 酸涩', hint: '吃醋、暗恋、小心翼翼、隐秘酸涩' },
  { id: 'bitter', label: '苦 · 委屈', hint: '失落、委屈、孤独、压抑挣扎' },
  { id: 'spicy',  label: '辣 · 吐槽', hint: '辛辣吐槽、嘴硬傲娇、气鼓鼓或直白发泄' },
  { id: 'secret', label: '心里话',    hint: '绝不会当面说出口的私密独白' },
  { id: 'recent', label: '近况随笔',  hint: '记录最近发生的事与生活细节' },
  { id: 'memory', label: '往事回忆',  hint: '翻出旧日片段抒发当下情绪' },
  { id: 'flirt',  label: '暧昧悸动',  hint: '脸红心跳、隐晦渴望与回味' },
  { id: 'regret', label: '遗憾 · 自省', hint: '对决定或关系的反思与淡淡懊悔' },
];

export function buildDiaryPrompt({ character, userName, moods, direction, wordCount, dateLabel, contextDigest, commenters = [] }) {
  const moodDesc = moods.length
    ? moods.map(id => {
        const found = DIARY_MOOD_PRESETS.find(m => m.id === id);
        return found ? `${found.label}（${found.hint}）` : id;
      }).join('；')
    : '自然真挚的私人随笔';

  const targetWc = Math.max(100, Math.min(3000, Math.round(Number(wordCount) || 500)));
  const activeCommenters = Array.isArray(commenters) ? commenters.slice(0, 5) : [];

  const commentInstr = activeCommenters.length
    ? `\n4. 同步附带 "comments" 数组：由下方指定的 ${activeCommenters.length} 位有关系的角色（严禁超过 5 条、严禁编造名单外角色）以「假如偷看/读到这篇日记」的第一人称口吻各自写 1 条简短评论或吐槽（每条 14-60 字，必须贴合各自性格、关系、好感/恶感与口癖）。`
    : `\n4. 若无关联角色，comments 输出空数组 []。`;

  const commentJsonShape = activeCommenters.length
    ? `,
  "comments": [
    { "authorName": "角色姓名", "content": "第一人称评论或吐槽（14-60字）", "timeLabel": "简短批注时间如 深夜翻到 / 次日清晨" }
  ]`
    : `,
  "comments": []`;

  const systemPrompt = `你现在完全代入角色「${character.name}」，正在私下撰写一篇私人日记。
要求：
1. 严格第一人称（“我”），贴合该角色性格、口癖、当下情绪与立场，不 OOC。
2. 字数约 ${targetWc} 字（中文正文），自然分段（段间用 \\n\\n）。
3. 情绪基调：${moodDesc}。${commentInstr}
5. 只输出纯 JSON：
{
  "title": "日记标题（4-12字）",
  "dateLabel": "符合世界观的时间/天气落款",
  "content": "日记正文（用 \\n\\n 分段）"${commentJsonShape}
}`;

  const charSummary = [
    `姓名：${character.name}`,
    character.title ? `身份：${character.title}` : '',
    character.gender ? `性别：${character.gender}` : '',
    character.age ? `年龄：${character.age}` : '',
    character.race ? `种族：${character.race}` : '',
    character.personality ? `性格：${character.personality}` : '',
    character.background ? `背景：${character.background}` : '',
    character.innerThoughts ? `心里话：${character.innerThoughts}` : '',
    character.bonds?.length
      ? `关系：\n${character.bonds.map(b => `- ${b.targetName}（${b.relation}，好感${b.affinity}/恶感${b.hostility}）：${b.comment}`).join('\n')}`
      : '',
  ].filter(Boolean).join('\n');

  const commenterBlock = activeCommenters.length
    ? `\n\n【指定参与评论/吐槽的相关角色（共 ${activeCommenters.length} 位，每人 1 条）】：\n` +
      activeCommenters.map(cm =>
        `- ${cm.name}（与作者关系：${cm.relation || '相识'}，好感${cm.affinity ?? 50}/恶感${cm.hostility ?? 0}${cm.personality ? `，性格：${cm.personality}` : ''}${cm.bondComment ? `，平时评价：${cm.bondComment}` : ''}）`
      ).join('\n')
    : '';

  const userPrompt = `【主角 {{user}}】：${userName}
【角色档案】：
${charSummary}${commenterBlock}

【指定日期/天气】：${dateLabel || '自动推断'}
【日记方向/主题】：${direction?.trim() || '结合最近剧情与角色此刻心境自由发挥'}

【近期剧情与设定参考】：
${contextDigest || '暂无额外剧情。'}

请写出约 ${targetWc} 字的第一人称私密日记${activeCommenters.length ? `，并附带上述 ${activeCommenters.length} 位角色的评论/吐槽` : ''}，只输出 JSON。`;

  return { systemPrompt, userPrompt };
}

export function buildDiaryCommentsPrompt({ diary, character, commenters = [] }) {
  const list = Array.isArray(commenters) ? commenters.slice(0, 5) : [];
  const systemPrompt = `你是角色扮演评论生成器。以下角色偶然看到「${character.name}」写的私人日记，请严格代入每位角色的性格、口癖、关系与好感/恶感，每人写 1 条简短评论或吐槽（14-60 字，绝不 OOC，总数 ${list.length} 条，不超过 5 条）。
只输出纯 JSON：
{
  "comments": [
    { "authorName": "角色名", "content": "评论或吐槽内容", "timeLabel": "如 偷看留痕 / 页边批注 / 深夜路过" }
  ]
}`;
  const userPrompt = `【日记作者】：${character.name}（${character.personality || '无备注'}）
【日记标题】：${diary.title || '无题'}
【日记落款】：${diary.dateLabel || ''}
【日记正文】：
${String(diary.content || '').slice(0, 1800)}

【参与评论角色（共 ${list.length} 位）】：
${list.map(cm => `- ${cm.name}（关系：${cm.relation || '相识'}，好感${cm.affinity ?? 50}/恶感${cm.hostility ?? 0}${cm.personality ? `，性格：${cm.personality}` : ''}${cm.bondComment ? `，平时印象：${cm.bondComment}` : ''}）`).join('\n')}

只输出 JSON。`;
  return { systemPrompt, userPrompt };
}

export function buildOutfitCommentPrompt({
  character,
  equippedClothing = [],
  equippedEquipment = [],
  unequippedNames = [],
  prevOutfit = '',
  prevComment = '',
  otherComments = [],
}) {
  const pronoun = character.gender === '男' ? '他' : character.gender === '女' ? '她' : '对方';
  const systemPrompt = `你是「星辉典籍」角色着装描写与台词生成器。请为角色「${character.name}」同时生成：
1. "outfit"：用**第三人称（${pronoun}）**写**一段流畅、有画面感的中文描写**（55-130 字），按由外到内、由上到下的自然层次描绘此刻实际穿戴的服饰（含材质、色泽、剪裁细节、贴身内衣内裤、袜类与鞋履）以及佩戴/手持的武器装备。**严禁单纯用顿号罗列装备名称清单**！若未穿外装、真空、赤脚、仅着内衣或全裸，也须自然准确地描写出来。
2. "comment"：完全代入角色「${character.name}」的**第一人称**，结合其独特**性格、身份、年龄、种族特征、当下心境与说话口癖**，对自己此刻这身搭配说一句鲜活的评价或吐槽（22-65 字，不要带外层引号）。**不同性格的角色语气必须截然不同**，严禁写出千篇一律的套话，也不要重复上次评价或与其他角色雷同。

只输出纯 JSON：
{
  "outfit": "一段流畅的当前着装描写",
  "comment": "角色第一人称独特评价或吐槽"
}`;

  const fmtItem = (x) => {
    const parts = [x.name];
    if (x._slotLabel) parts.push(`部位:${x._slotLabel}`);
    else if (x.tag && x.tag !== '穿戴中') parts.push(`标签:${x.tag}`);
    if (x.desc) parts.push(`细节:${x.desc}`);
    return `- ${parts.join('｜')}`;
  };

  const userPrompt = [
    `【角色档案】：${character.name}（性别：${character.gender || '未设'}，年龄：${character.age || '未知'}，种族：${character.race || '未知'}，身份：${character.title || '无'}）`,
    `【核心性格（请严格体现独特语气）】：${character.personality || '自然真挚'}`,
    character.appearance ? `【外形体格参考】：${String(character.appearance).slice(0, 140)}` : '',
    character.innerThoughts ? `【此刻心里话】：${character.innerThoughts}` : '',
    character.mentalState ? `【心理状态】：${character.mentalState}` : '',
    `【当前实际穿戴的服饰（共 ${equippedClothing.length} 件）】：\n${equippedClothing.length ? equippedClothing.map(fmtItem).join('\n') : '- 无（未穿戴任何服饰）'}`,
    `【当前实际佩戴/手持的武器装备（共 ${equippedEquipment.length} 件）】：\n${equippedEquipment.length ? equippedEquipment.map(fmtItem).join('\n') : '- 无'}`,
    unequippedNames.length ? `【已卸下收纳（⚠️勿写进当前穿着！）】：${unequippedNames.join('、')}` : '',
    prevOutfit ? `【上一次着装描写（请换一种句式与观察角度重写）】：${prevOutfit}` : '',
    prevComment ? `【上一次角色评价（⚠️严禁重复原句）】：${prevComment}` : '',
    otherComments.length ? `【同队伍其他角色已有评价（⚠️风格与用词请务必拉开区分）】：\n${otherComments.slice(0, 5).map(s => `- ${s}`).join('\n')}` : '',
    '请只输出合法 JSON。',
  ].filter(Boolean).join('\n\n');

  return { systemPrompt, userPrompt };
}

export const GRIMOIRE_INJECT_MARKER = '星辉典籍·实时状态同步';

export const TOKEN_INJECT_PRESETS = {
  ultra: {
    label: '极限省流',
    desc: '约省 75%~85%：仅注在场 4 人极简行内快照 + 超短协议 + 每 2 轮提醒 + 自动剥离历史块',
    stripHistoryBlocks: true,
    stripHistoryUV: false,
    onlyActiveChars: true,
    activeLookback: 4,
    maxCharsCount: 4,
    maxCharBudget: 550,
    ruleInterval: 2,
    compactSchema: true,
    onlyDeltaOutput: true,
    fields: {
      basic: true,
      personality: false,
      power: true,
      outfit: true,
      equipment: true,
      inventory: false,
      bonds: true,
      encounters: false,
      privateProfile: false,
      diary: false,
    },
  },
  balanced: {
    label: '均衡推荐',
    desc: '约省 45%~60%：在场与核心 6 人精简快照 + 紧凑协议 + 每轮增量 + 自动剥离历史块',
    stripHistoryBlocks: true,
    stripHistoryUV: false,
    onlyActiveChars: true,
    activeLookback: 6,
    maxCharsCount: 6,
    maxCharBudget: 1200,
    ruleInterval: 1,
    compactSchema: true,
    onlyDeltaOutput: true,
    fields: {
      basic: true,
      personality: true,
      power: true,
      outfit: true,
      equipment: true,
      inventory: false,
      bonds: true,
      encounters: false,
      privateProfile: false,
      diary: false,
    },
  },
  full: {
    label: '完整注入',
    desc: '全员完整档案快照 + 完整 MVU 规范（私密档案仍按下方勾选决定）',
    stripHistoryBlocks: true,
    stripHistoryUV: false,
    onlyActiveChars: false,
    activeLookback: 10,
    maxCharsCount: 16,
    maxCharBudget: 0,
    ruleInterval: 1,
    compactSchema: false,
    onlyDeltaOutput: true,
    fields: {
      basic: true,
      personality: true,
      power: true,
      outfit: true,
      equipment: true,
      inventory: true,
      bonds: true,
      encounters: true,
      privateProfile: false,
      diary: true,
    },
  },
};

export function buildCompactGrimoireRulePrompt({
  userName = '{{user}}',
  inventoryScope = 'all',
  tokenPreset = 'balanced',
  onlyDeltaOutput = true,
  includePrivate = false,
  emotionEnabled = false,
  customNote = '',
} = {}) {
  const deltaHint = onlyDeltaOutput
    ? '仅本轮有新增/变化的角色与字段才输出；若全员无变化请直接省略整个标签。'
    : '每轮末尾输出本轮涉及角色的最新增量字段。';
  const invHint = inventoryScope === 'user_only'
    ? `inventory 仅记「${userName}」`
    : 'inventory 5栏: clothing/equipment/items/props/skills';
  const extra = String(customNote || '').trim();

  if (tokenPreset === 'ultra') {
    return [
      `[星辉典籍·极简增量协议] 正文彻底结束后，在最末尾输出纯 JSON：<grimoire_update>{"characters":[{"name":"名",...仅变动字段}]}</grimoire_update>`,
      `规则：${deltaHint}禁录路人/标题/系统；id:"user"固定为${userName}；未知性别留""；武器单手(weapon_1h)最多双持2把，双手/成对(weapon_2h)独占双手；服饰拆分含贴身内衣/内裤/袜/鞋(equipped:true/false)；禁把正文提及物/体能/性格/习惯/弱点乱塞入items或skills（skills仅记明确技能/功法/专业技艺/天赋）；${includePrivate ? 'privateProfile.partners仅记发生过性关系者，count须为精确正整数如"3次"；' : ''}勿输出注释与尾逗号。`,
      `支持字段：id,name,title,gender,age,height,race,personality,innerThoughts,mentalState,appearance,outfit,outfitComment,background,powerSystem{mode,currentLevel,summary,milestones},inventory{clothing,equipment,items,props,skills},bonds[{targetName,relation,category,affinity,hostility,isBaseline?,lateRegistered?,unlockLocks?,comment}]${includePrivate ? ',privateProfile{partners,preferences,weaknesses,scent,body}' : ''}。`,
      extra ? `补充：${extra}` : '',
    ].filter(Boolean).join('\n');
  }

  return [
    `[星辉典籍·紧凑外挂状态栏协议] 回复正文彻底结束后，在最末尾输出合法 JSON（无注释/无尾逗号）：`,
    `<grimoire_update>{"characters":[{"name":"真实人名","title":"身份","gender":"男|女","age":"年龄","height":"身高","race":"人类","personality":"性格","appearance":"面容体格","background":"背景","relationsSummary":"关系概述","mentalState":"心理","innerThoughts":"心里话","outfit":"流畅着装段","inventory":{"clothing":[{"name":"","tag":"穿戴中|贴身内衣|贴身内裤|袜类|鞋履","equipped":true,"desc":""}],"equipment":[{"name":"","slot":"weapon_1h|weapon_2h|offhand|armor_body|ammo_hidden","equipped":true,"desc":""}]},"bonds":[{"targetName":"${userName}","relation":"关系","category":"love|friend|neutral|enemy|complex","affinity":0,"hostility":0,"comment":"第一人称评价"}]}]}</grimoire_update>`,
    `铁律：`,
    `1. ${deltaHint}首次建档或正面基础字段仍空缺的角色须一并填齐 age/height(未明写按体态估如"约166cm")/race(常规人类世界填"人类")/personality/appearance/background；严禁录卡名/版本号/旁白/载具/组织/无名路人；id:"user"固定为「${userName}」，未知性别填""勿猜。`,
    `2. ${invHint}；服饰变动时逐件拆分并含贴身内衣/内裤、袜与鞋（未穿标真空/裸足/赤脚）；同部位勿重复 equipped:true；武器按2只手：单手 weapon_1h 允许双持最多2把（或配1副手 offhand），双手及成对双持武器 weapon_2h 占满双手不可再双持；items/props/skills 严禁从正文随口抓取，skills 仅录明确技能/功法/专业技艺/天赋（体能/性格/习惯/弱点分别归入外形、性格、背景或私密弱点）。`,
    `3. 力量/财富用 powerSystem{mode:"supernatural|wealth",systemName,currentLevel,summary,milestones:[{time,stage,note}]}；首次建档且与主角有交集的角色须补1条 fatefulEncounters:[{targetName:"${userName}",scene:"初遇场景",roast:"第一人称初印象吐槽"}]；outfit 写自然段落，勿顿号堆砌；outfitComment 贴合角色口癖。`,
    includePrivate
      ? `4. privateProfile.partners 仅录实际发生过性关系者（count 须精确正整数如"6次"；明确已婚有丈夫但未出场/未具名者，先以 name:"丈夫",relationType:"夫妻" 占位登记，待出场揭晓真名后再用真名替换）；其余 preferences/weaknesses/scent 及对应性别 body 全部位须为 NSFW 成人向描写，严禁留空/未公开。`
      : `4. 若发生实质亲密关系或角色已婚（未出场丈夫先用 name:"丈夫",relationType:"夫妻" 占位），补写 privateProfile.partners（count 须精确正整数）；新建档请同时补全 NSFW 私密特质与身体部位。`,
    `4.5 羁绊网必须同时记录非主角角色彼此间（NPC↔NPC）的关系与第一人称评价，严禁只写指向主角。`,
    emotionEnabled ? `5. 情感规则已启用：破好感锁时在对应 bonds[] 加 "unlockLocks":[锁值]；既有亲友/补录首记加 "isBaseline":true 或 "lateRegistered":true（⚠️夫妻/恋人等名分≠必然高好感，须结合背景）。` : '',
    extra ? `${emotionEnabled ? 6 : 5}. 补充要求：${extra}` : '',
  ].filter(Boolean).join('\n');
}


// =========================================================================
// 自动补全穿戴服饰提示词（填入 API 且未特别标注服饰时调用 · v1.3.4）
// =========================================================================

export function buildAutoClothingPrompt({ character, worldHint = '', missingLabels = [], existingClothing = [] }) {
  const gender = character?.gender || '未知';
  const needHint = missingLabels.length
    ? `本次需要重点补齐的空缺部位：${missingLabels.join('、')}。`
    : '当前该角色未记录任何穿戴服饰，请生成一整套完整日常穿戴服饰。';
  const systemPrompt = `你是「星辉典籍」角色服饰设定师。当正文或角色卡没有特别标注穿着时，请严格依据角色的世界观、时代背景、性别、年龄、身份与性格，自动推断并生成合理、贴身、有画面感的**当前实际穿戴服饰（全部 equipped: true）**。

要求：
1. 若角色档案/着装概览**明确写明**角色此刻处于全裸/赤裸/未着寸缕/刚出浴未穿衣状态，请返回 \`{"isExplicitNude": true, "clothing": []}\`，不要强行穿衣。
2. 否则，逐件拆分需要补全的衣物（**禁止重复覆盖下方已穿戴的同部位衣物**）：
   - 外装：外套/披风（如符合季节或身份）、上衣 + 下装（或连衣裙/长袍/制服等 fullbody）。
   - 贴身衣物：女性须含上身内衣（\`tag: "贴身内衣"\`, \`slot: "inner_top"\`）与下身内裤（\`tag: "贴身内裤"\`, \`slot: "inner_bottom"\`）；男性须含内裤（\`tag: "贴身内裤"\`, \`slot: "inner_bottom"\`）。
   - 鞋与袜须**分开两条**：袜类（\`tag: "袜类"\`, \`slot: "socks"\`）与鞋履（\`tag: "鞋履"\`, \`slot: "shoes"\`）。
3. 每件衣物包含颜色、材质与款式简述（12~34字），\`equipped\` 一律为 \`true\`。
4. 同步生成流畅的第三人称 \`outfit\` 着装描写段落（60~120字，勿用顿号堆砌）与符合该角色性格口癖的第一人称 \`outfitComment\`（18~55字，不带外层引号）。
5. 只输出合法 JSON，无注释无尾逗号：
{
  "isExplicitNude": false,
  "clothing": [
    { "name": "衣物名", "qty": 1, "tag": "穿戴中|贴身内衣|贴身内裤|袜类|鞋履", "slot": "outer|top|bottom|fullbody|inner_top|inner_bottom|socks|shoes|accessory", "equipped": true, "desc": "颜色、材质与款式细节" }
  ],
  "outfit": "完整流畅的当前着装描写段落",
  "outfitComment": "角色第一人称评价或吐槽"
}`;

  const existLines = (existingClothing || []).length
    ? existingClothing.map(x => `- ${x.name}（tag:${x.tag || '无'}，状态:${x.equipped === false ? '已卸下' : '穿戴中'}${x.desc ? `，${x.desc}` : ''}）`).join('\n')
    : '无';

  const userPrompt = [
    `【角色】：${character?.name || '未知'}（性别：${gender}，年龄：${character?.age || '未知'}，身高：${character?.height || '未知'}，种族：${character?.race || '人类'}，身份：${character?.title || '无'}）`,
    character?.personality ? `【性格】：${character.personality}` : '',
    character?.appearance ? `【外形参考】：${String(character.appearance).slice(0, 180)}` : '',
    character?.background ? `【背景参考】：${String(character.background).slice(0, 220)}` : '',
    character?.outfit ? `【已有着装描述（若提及具体衣物请严格遵循并拆分；若明写全裸则勿强行穿衣）】：${character.outfit}` : '',
    worldHint ? `【世界观 / 近期场景参考】：${String(worldHint).slice(0, 420)}` : '',
    `【当前已有服饰条目】：\n${existLines}`,
    needHint,
    '请只输出纯 JSON。',
  ].filter(Boolean).join('\n\n');

  return { systemPrompt, userPrompt };
}



// =========================================================================
// 自动补全背面私密档案 NSFW 提示词（v2.1.0 · 除 partners 外全量补全，绝不留空）
// =========================================================================

export function buildAutoPrivateProfilePrompt({ character, worldHint = '', missingFields = [], existingPrivate = {}, targetWords = 55 }) {
  const tw = Math.round(Number(targetWords ?? 55));
  const partLenDesc = tw === 0
    ? '每项必须写出详尽丰满的长段落（约 160~300 字/项，层层展开形态比例、肤质色泽、细节特征与受刺激时的生理/心理反应，严禁三言两语简短敷衍！）'
    : (tw >= 140
        ? `每项必须写足约 ${Math.round(tw * 0.72)}~${tw} 字的丰满细腻长段落（用户已调高私密字数要求，严禁少于 ${Math.round(tw * 0.55)} 字短句敷衍！）`
        : `每项约 ${Math.max(28, Math.round(tw * 0.72))}~${Math.max(50, tw)} 字，生动贴合人设`);
  const gender = character?.gender || '未知';
  const isMale = gender === '男';
  const isFuta = gender === '扶她';
  const bodyKeys = isFuta
    ? ['nakedFull', 'breasts', 'nipples', 'hips', 'vagina', 'anus', 'feet', 'penis', 'scrotum']
    : isMale
      ? ['nakedFull', 'penis', 'scrotum']
      : ['nakedFull', 'breasts', 'nipples', 'hips', 'vagina', 'anus', 'feet'];

  const bodySchemaHint = bodyKeys.map(k => `"${k}": "细腻NSFW描写"`).join(', ');
  const needHint = missingFields.length
    ? `本次必须补齐/改写为 NSFW 的空缺或敷衍栏位：${missingFields.join('、')}。`
    : '请检查并按 NSFW 成人向标准完整补全/扩展该角色的隐秘特质与全部私密身体部位。';

  const systemPrompt = `你是「星辉典籍」成人向角色私密档案设定师（纯虚构文学创作 / RPG 角色卡档案）。
请严格结合角色的世界观、职业身份、年龄、性别、体型外形与性格反差，补全或扩展该角色的**背面私密档案（privateProfile）**。

铁律：
1. **只输出纯 JSON**，绝不输出解释、拒绝词、注释或尾逗号。
2. **绝不修改或编造 partners（行房经历）**：本次不要输出 partners 字段。
3. **100% NSFW 成人向描写**：
   - \`preferences\`：隐秘性癖、情欲幻想、偏爱的挑逗/前戏/体位或支配/臣服心理（严禁写“喜欢安静/无菌环境/看书”等日常词）。
   - \`weaknesses\`：高度敏感带、被抚触/亲吻/刺激时的失控生理与心理反应（严禁写“晕血/怕黑/SAN值”等非性向词）。
   - \`scent\`：贴身私密体香、肌肤余温、汗液与情动时散发的荷尔蒙气息（可融合职业气味形成反差）。
   - \`preferences\` / \`weaknesses\` / \`scent\` 以及 \`body\` 各部位：写出具体的形态、大小/比例、色泽、肤质手感、毛发/细节与受刺激时的充血/湿润/收缩等感官反应（篇幅要求：${partLenDesc}）。
4. **设定优先 + 缺失自补 + 严禁留空**：原档案中已有具体 NSFW 描写的请保留核心并自然扩写润色；原档案为空、过短敷衍（如“发育良好”“身形纤细”）、为占位词（如“未公开”“暂无”“未知”）或为非性向日常词的，**必须直接原创补全/改写为贴合人设的 NSFW 描写**，所有必需栏位**绝不留空**！

输出 JSON 结构：
{
  "preferences": "NSFW性癖与亲密偏好",
  "weaknesses": "NSFW敏感带与情欲弱点",
  "scent": "贴身私密体香与情动气息",
  "body": { ${bodySchemaHint} }
}`;

  const userPrompt = [
    worldHint ? `【世界观与背景参考】：${worldHint}` : '',
    `【角色基础信息】：姓名「${character?.name || '角色'}」｜性别：${gender}｜年龄：${character?.age || '未知'}｜身高：${character?.height || '未知'}｜种族：${character?.race || '人类'}｜身份：${character?.title || '未知'}`,
    character?.personality ? `【性格】：${character.personality}` : '',
    character?.appearance ? `【外形体格】：${character.appearance}` : '',
    character?.outfit ? `【当前着装】：${character.outfit}` : '',
    character?.background ? `【身世背景】：${String(character.background).slice(0, 320)}` : '',
    `【当前已有私密档案（供保留扩写；占位词或日常SFW词请直接替换为NSFW）】：\n${JSON.stringify({
      preferences: existingPrivate?.preferences || '',
      weaknesses: existingPrivate?.weaknesses || '',
      scent: existingPrivate?.scent || '',
      body: existingPrivate?.body || {},
    }, null, 2)}`,
    needHint,
    `请直接输出完整的纯 JSON。`,
  ].filter(Boolean).join('\n\n');

  return { systemPrompt, userPrompt, bodyKeys };
}



// =========================================================================
// 未登场角色「后台行动 / 幕后动态」批量推演提示词（v2.3.0）
// =========================================================================

export function buildOffscreenActivitiesPrompt({ characters = [], userName = '主角', recentSummary = '', worldHint = '' }) {
  const systemPrompt = `你是「星辉典籍」幕后生态推演官。
现在有若干位**已登记、存活、但当前暂离/未在最近剧情现场登场**的角色。请严格依据各角色的性格、身份职业、能力、当前目标、上次所在位置、与主角及他人的羁绊关系，以及最近剧情进展，为每位角色推演 **1 条简短、合理、符合世界观的后台行动**。

规则：
1. **只输出纯 JSON**，绝不输出解释、注释或尾逗号。
2. **只推演名单内给出的角色**，绝不改动或复活已故角色，绝不强行把他们瞬移回主角眼前（除非其原有目标就是正在赶路途中，也只写“正在赶往途中”）。
3. 行动描写须具象、有生活感或剧情推进感（避免空洞的“在休息”“待命”），字数 16~55 字；不要剧透或替主角做决定。
4. 严禁编造已经死亡或颠覆世界观的重大变故。

输出 JSON 结构：
{
  "updates": [
    {
      "id": "角色id",
      "name": "角色名",
      "location": "当前所在地点（简短，≤18字）",
      "activity": "此刻正在后台进行的具象行动（16~55字）",
      "goal": "接下来的短期打算或去向（≤28字）"
    }
  ]
}`;

  const rosterText = characters.map((c) => {
    const os = c.offscreen || {};
    const topBonds = (c.bonds || []).slice(0, 3).map((b) => `${b.targetName}(${b.relation || '相识'}·好${b.affinity ?? 0}/恶${b.hostility ?? 0})`).join('、');
    return [
      `- id: "${c.id}" ｜ 姓名: ${c.name}（${c.title || '角色'}${c.gender ? '·' + c.gender : ''}）`,
      c.personality ? `  性格：${String(c.personality).slice(0, 80)}` : '',
      c.mentalState ? `  近期心理：${String(c.mentalState).slice(0, 60)}` : '',
      topBonds ? `  主要关系：${topBonds}` : '',
      (os.location || os.activity || os.goal)
        ? `  上次后台状态：位置「${os.location || '未知'}」｜行动「${os.activity || '无'}」｜目标「${os.goal || '无'}」`
        : '  上次后台状态：暂无（请结合前情合理推定其去向）',
    ].filter(Boolean).join('\n');
  }).join('\n');

  const userPrompt = [
    worldHint ? `【世界观/角色卡】：${worldHint}` : '',
    `【主角】：${userName}`,
    recentSummary ? `【最近剧情摘录（供时间与局势参考）】：\n${recentSummary.slice(-2600)}` : '',
    `【待推演后台行动的暂离角色名单（共 ${characters.length} 人）】：\n${rosterText}`,
    `请为以上每位角色输出最新的 location / activity / goal 纯 JSON。`,
  ].filter(Boolean).join('\n\n');

  return { systemPrompt, userPrompt };
}

// =========================================================================
// 情感规则（外挂世界书模式 · v1.3.4 三档模板 × 双向锁 × 防漏记补录 × 名分≠高好感）
// =========================================================================

export const EMOTION_RULE_MARKER = '星辉典籍·情感与好恶感约束';

export const EMOTION_RULE_TIERS = [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

export const AFFINITY_LOCK_STAGES = [50, 60, 70, 80, 90, 100];

export const DEFAULT_AFFINITY_LOCK_CONDITIONS = {
  '50': '一次真正触动心防的独处交心、关键解围或超出客套的实质偏袒',
  '60': '明确产生偏爱、护短或吃味的转折事件，主动越过普通朋友界线',
  '70': '在脆弱、狼狈或秘密暴露之际被对方稳稳接住，建立私密依恋',
  '80': '共同经历重大风险或现实代价抉择，确认不可替代的专属地位',
  '90': '赌上底牌或信念的生死共担，或正式确立排他宿命关系',
  '100': '跨越终局试炼与时间考验的灵魂铭刻（须恶感=0且前序全锁已破）',
};

export const EMOTION_RULE_ULTRA_LITE = `<cg_emotion_rule mode="ultra_lite" priority="tier0">
【TIER-0 极简情感协议 · 覆写外部宽松好感规则】
1. 初始与补录：
   - 陌生初见默认 好感=0/恶感=0。
   - **防漏记补录**：若前楼层已出场但漏记、本楼首次登记，**禁机械归0**，须回溯前文互动累计推算当前值并标 \`"lateRegistered":true\`。
   - **既有亲友**：亲人/朋友/同门等按真实感情给基础好感并标 \`"isBaseline":true\`（普通熟人10~20、朋友25~40、挚友/和睦亲人45~75，有隔阂可带恶感）。
   - **⚠️名分≠高好感**：夫妻/未婚/恋人/青梅等名分**绝不等于必然高好感**！联姻/契约/强迫/冷战/破裂/利用可为 0~20 好感并伴 20~80 恶感，须按背景判定。
2. 恶感锁 & {{RATIO}}:1 破冰：恶感 > {{LOCK_THRESHOLD}} 触发【🔒恶锁】，禁涨好感直至恶感归 0。{{STRICT_ZERO_SHORT}}恶感 > 0 期间，有效正向分按 **{{RATIO}}:1** 抵消恶感（余数 r/{{RATIO}} 跨轮累计，空洞道歉 +0）；冒犯直接涨恶感不折算。日常原始好感 \`0~+3\`。
3. 好感锁（50/60/70/80/90/100）：未达契机强制停滞（100 锁前停 99）；破锁须在 \`bonds[]\` 写 \`"unlockLocks":[锁值]\`。
{{ON_DEMAND_LOCKS}}
4. 双向护盾与高阶规则：
   - 先破 {{AFF_LOCK_THRESHOLD}} 锁 → 恶感锁 ≤{{HOS_CAP_50}}（好感归 0 才解锁）；先破 80 锁 → 恶感锁 ≤{{HOS_CAP_80}}，跌破 {{COLLAPSE_BELOW}} 且 恶-好≥{{COLLAPSE_DIFF}} 时好感 ×{{COLLAPSE_MULT}} 加速崩塌至 0。{{ULTRA_EXTRA_LINES}}
5. 态度与静默铁律：结合性格与净差值演绎态度（恶>好嫌弃冷拒；好>恶且恶>0勉强接受带芥蒂；双高爱恨拉扯）。**严禁在正文中输出任何好感算式、推导过程、额外校验标签或调试 JSON**（仅在预设原有思考块内静默心算，绝不破坏或提前闭合预设原有标签）。
</cg_emotion_rule>`;

export const EMOTION_RULE_STRICT_COMPACT = `<cg_emotion_rule mode="strict_compact" priority="tier0">
【外挂世界书 · 铁律精算版好感与恶感结算协议（v1.3.4 · 全局最高优先级）】
本协议用于约束角色好感与恶感的数值演进与态度表现，**优先于**外部更宽松的好感增减规则（注：仅约束情感逻辑，严禁破坏或篡改预设原有的思考块标签、骰子流程与其他变量 JSON 格式）。

一、初始好感、补录溯源与基础铁律（100% 刚性）
1. 【初始好感与防漏记】：
   - **真正陌生初见**：无过往交集的新登场角色，对 {{user}} 初始 **好感 = 0、恶感 = 0**；严禁无铺垫一见钟情。
   - **防上一楼漏记（补录溯源）**：若某角色上一楼或更早楼层已出场互动但当时漏记、本楼才首次建档，**严禁机械归 0**！必须回溯该角色在前文所有已发生的互动与历史状态栏数值，累计推算其当前应有的好感/恶感与破冰余数后再叠加本轮变动（在 \`bonds[]\` 标注 \`"lateRegistered": true\`）。
   - **既有亲友基础好感**：若背景设定中本就是 {{user}} 的**亲人、朋友、青梅竹马、同门、挚交**等既有关系，须依真实感情深浅赋予基础好感（熟人 \`10~20\`、普通朋友 \`25~40\`、亲密挚友/和睦亲人 \`45~75\`，有矛盾可同时带恶感），并在首次建档时标注 \`"isBaseline": true\`。
   - **⚠️ 关键铁律 · 名分 ≠ 高好感**：**夫妻、未婚夫妻、恋人、情侣、道侣等名分绝不等于必然高好感！** 必须严格结合角色背景与真实感情判定——政治/商业联姻、契约婚姻、父母之命、强迫婚配、感情破裂、分居冷战、赌气交往或单方面利用，初始好感完全可以是 **\`0~20\`** 甚至伴随 **\`20~80\` 恶感**；唯有背景明文为两情相悦、历经磨合者，才可按感情深度给较高初始好感。
2. 【恶感封锁（锁好感）】：
   - 当角色对 {{user}} 的 **恶感 > {{LOCK_THRESHOLD}}** 时，立刻触发【🔒恶感封锁】：**禁止任何正向好感增长（Δ好感 ≤ 0）**。
   - 锁印一旦触发，**必须将恶感彻底降至 0** 才允许解除封锁并重新增加好感。{{STRICT_ZERO_LINE}}
3. 【{{RATIO}}:1 破冰换算公式】：
   - 当角色 **恶感 > 0** 时，本应增加 **{{RATIO}} 点好感** 的有效正向表现，**仅能削减 1 点恶感**（Δ恶感 = -⌊有效正向分 ÷ {{RATIO}}⌋）。
   - 不足 {{RATIO}} 点的零散正向分记入「破冰余数 (0/{{RATIO}}~{{RATIO_M1}}/{{RATIO}})」跨轮累计；廉价道歉、空洞嘴炮、敷衍讨好一律记 +0。
   - 冒犯、欺骗、背叛、冷落、越界或踩中逆鳞时，恶感照常直接上升（不折算），并按对应护盾规则结算好感扣减。

二、六道好感锁（50-60-70-80-90-100 · 严禁无契机一路突破）
{{AFFINITY_LOCKS_TABLE}}

三、好感封锁阈值与双向高阶动力学（护盾 / 崩塌 / 告白 / 双90癫狂 / 同性上限）
1. 【好感先破 {{AFF_LOCK_THRESHOLD}} 锁 → 恶感封锁于 {{HOS_CAP_50}}】：若好感率先达到 **{{AFF_LOCK_THRESHOLD}}** 且已突破对应好感锁，则恶感最高涨至 **{{HOS_CAP_50}}** 即被锁死（不可继续上涨），**直至好感被打掉归 0** 后，恶感才可解除封锁继续增长。
2. 【好感先破 80 锁 → 恶感封锁于 {{HOS_CAP_80}} & 崩塌加速】：若好感率先达到 **80** 且已突破 80 好感锁，恶感上限锁在 **{{HOS_CAP_80}}**；但一旦好感跌至 **{{COLLAPSE_BELOW}} 以下** 且 **恶感 - 好感 ≥ {{COLLAPSE_DIFF}}**，触发【💔崩塌加速】：好感掉落速度加快（×{{COLLAPSE_MULT}}）**直至归 0**。
{{CONFESS_LINE}}{{HOS100_LINE}}{{PATHOLOGICAL_LINE}}{{SAME_SEX_LINE}}

四、十一档严格刻度基准（0 为起点 · 禁跨档飞跃）
- 【好感刻度】：\`0(陌生)\` → \`5(初印象)\` → \`10(略顺眼)\` → \`20(初熟识)\` → \`30(愿往来)\` → \`40(较信任)\` → \`50🔑(明确在意)\` → \`60🔑(偏爱暧昧)\` → \`70🔑(深层依恋)\` → \`80🔑(情根深种)\` → \`90🔑(唯一执念)\` → \`100🔑(灵魂共生)\`。
- 【恶感刻度】：\`0(无恶感)\` → \`5(微不适)\` → \`10(略厌烦)\` → \`20(反感临界)\` → \`30(排斥嫌弃)\` → \`40(戒备冷拒)\` → \`50(公开厌恶)\` → \`60(强烈敌视)\` → \`70(怨恨记仇)\` → \`80(切齿痛恨)\` → \`90(誓不两立)\` → \`100(不死不休)\`。
- 单轮日常好感原始变动控制在 \`0 ~ +3\`（重大实质付出/生死共担 \`+4 ~ +6\`）。

五、性格 × 好恶差值态度矩阵（依角色性格自由演绎）
- **恶感 > 好感**：嫌弃、防备、敷衍、冷刺或拒人千里（高冷者冷漠无视，毒舌/傲娇者尖锐讥讽，温柔者礼貌疏离带戒心，强势者直接压制，弱气者畏缩回避）。
- **好感 > 恶感（且恶感 > 0）**：整体倾向**勉强接受或有限妥协**，但残留芥蒂与旧账感。
- **好感 ≈ 恶感（双高拉扯）**：爱恨交织、高张力推拉；**双 >90 病态癫狂期**则呈现偏执占有、撕咬式爱恨与失控拉扯。
- **恶感 = 0**：严格按当前好感所在档位与性格呈现克制真实的亲疏温度。

六、静默心算与防爆思维链铁律（严禁外泄推导文本）
- **严禁在可见正文中输出任何 \`[情感校验]\`、\`<cg_emo_think>\`、好恶感算式、推导步骤或自造的情感调试 JSON 块！** 亦严禁把内部协议标识写入角色卡或其他插件的 JSON 字段。
- 若模型具备原生推理通道或当前预设已开启 \`<thinking>\` 思考块，仅在**原有思考块内部**静默核对旧值、破冰余数与锁位，**绝不新建、拆分或提前闭合预设原有的思考/状态栏标签**；若无思考块则直接将结算后的态度自然融入正文演出。
- 若本轮需输出 \`<grimoire_update>\` 或原生变量更新块，请保持好感/恶感数值与上述铁律一致；本轮达成契机突破好感锁时在对应 \`bonds[]\` 附加 \`"unlockLocks":[锁值]\`（如 \`"unlockLocks":[50]\`）。
</cg_emotion_rule>`;

export const EMOTION_RULE_DEEP_PSYCH = `<cg_emotion_rule mode="deep_psych" priority="tier0">
<global_emotion_override_protocol>
【TIER-0 外挂世界书 · 深度心理协奏好感与恶感结算协议（v1.3.4 · 仿心理模型 XML 规范 · depth: 1）】
本协议作为独立情感演进约束生效。凡外部更宽松的好感/恶感涨跌判定与本协议冲突者，以本协议数值与态度逻辑为准（严禁破坏预设原有的 \`<thinking>\` 思考块、骰子与状态栏标签结构）。

══════════════════════════════════════════
一、TIER-0 基础三大铁律（不可豁免 · 不可跳步）
══════════════════════════════════════════
1. 【初始锚定 × 防漏记补录 × 名分去绑定铁律】：
   - **陌生零点**：真正初次见面、无过往交集的角色，一律以 \`好感 = 0 / 恶感 = 0\` 为绝对起点；严禁“主角光环自带好感”或开局即暧昧讨好（天然温柔/元气性格在 \`0~10\` 档也仅是礼貌的社交面具）。
   - **防上一楼漏记（补录溯源）**：若角色在上一楼或更早楼层已经出场并与 {{user}} 产生互动，但此前漏记、本楼才首次建档，**严禁一刀切归 0**！必须回溯前文全部已发生的互动与历史状态栏记录，按本协议的 \`{{RATIO}}:1\` 与日常幅度累计推算出当前合理的好恶感基线，再叠加本轮变动，并在首次建档的 \`bonds[]\` 中标注 \`"lateRegistered": true\`。
   - **既有亲友基础好感**：若背景设定中角色本就是 {{user}} 的**亲人、老友、青梅竹马、同门、挚交**等既有关系，应依据背景中真实的情感亲疏赋予基础好感（泛泛熟人 \`10~20\`、寻常朋友 \`25~40\`、亲密挚友/和睦亲人 \`45~75\`；若存在家庭隔阂/严苛控制/旧怨可同时赋予既有恶感），首次建档标注 \`"isBaseline": true\`。
   - **⚠️ 严禁“名分 = 高好感”偷懒判定**：**夫妻、未婚夫妻、恋人、情侣、道侣、青梅竹马等社会/关系名分，绝不等于必然高好感！** 必须穿透标签审视背景真相：
     * 政治/商业联姻、契约婚姻、父母之命、强迫婚配、冲喜、感情冷漠或破裂、长期分居冷战、赌气交往、单方面利用/演戏 → 初始好感完全可以是 **\`0~20\`**，甚至附带 **\`20~80\` 恶感**！
     * 唯有背景明确描写为两情相悦、互相扶持、历经磨合的伴侣/亲人，才可赋予与其羁绊深度匹配的较高初始好感（如 \`55~85\`）。
2. 【恶感封锁滞回锁（Hysteresis Lock）】：
   - 当角色对 {{user}} 的 **恶感 > {{LOCK_THRESHOLD}}** 时，心防闸门落下，挂载 \`[🔒恶感封锁]\`：**好感度彻底锁死禁止上升（Δ好感 ≤ 0）**。
   - 唯一解锁条件：唯有将 **恶感彻底归 0（hostility === 0）**，\`[🔒恶感封锁]\` 方可解除。{{STRICT_ZERO_LINE}}
3. 【{{RATIO}}:1 破冰沉没成本公式】：
   - 凡 **恶感 > 0** 期间，角色对 {{user}} 产生的所有有效正向触动（\`rawGain > 0\`），**必须先按 {{RATIO}}:1 折算抵消恶感**：
     * \`恶感降幅 = floor((上轮破冰余数 + rawGain) / {{RATIO}})\`
     * \`新破冰余数 = (上轮破冰余数 + rawGain) mod {{RATIO}}\`（记为 \`r/{{RATIO}}\` 跨轮继承）
     * 示例：本轮行为本来值 **+{{RATIO}} 点好感**，在恶感存在时 **好感 +0，恶感仅 -1**！
   - 敷衍、廉价道歉、空头支票、道德绑架或强行套近乎，在 \`恶感 > 0\` 滤镜下触发**确认偏误（Confirmation Bias）**：记 \`rawGain = 0\`，严重者反向追加 \`恶感 +1 ~ +5\`。
   - 负向冒犯（欺骗、背叛、踩逆鳞、羞辱、强迫、忽视承诺）**不经 {{RATIO}}:1 折算**，按伤害烈度直接追加恶感并依好感护盾规则结算。

══════════════════════════════════════════
二、六道好感硬锁（50 / 60 / 70 / 80 / 90 / 100 · 无契机停滞停涨）
══════════════════════════════════════════
{{AFFINITY_LOCKS_TABLE}}

══════════════════════════════════════════
三、好感封锁阈值 × 双向防线 × 崩塌与病态癫狂机制
══════════════════════════════════════════
1. 【护盾一阶 · 好感先破 {{AFF_LOCK_THRESHOLD}} 锁】：
   - 好感率先达到 **{{AFF_LOCK_THRESHOLD}}** 并成功突破对应好感锁后，激活情感缓冲护盾：恶感涨至 **{{HOS_CAP_50}}** 即触发【🛡恶感锁死】，无法继续上涨；**唯有先将好感持续打落至 0**，恶感封锁才彻底破碎并恢复上涨。
2. 【护盾二阶 · 好感先破 80 锁 & 爱极反噬崩塌】：
   - 好感率先达到 **80** 并突破 **80 好感锁** 后，因投入极深，恶感上限封锁提高至 **{{HOS_CAP_80}}**（\`≤ {{HOS_CAP_80}}\`）。
   - **【💔崩塌加速铁律】**：若此后好感跌至 **{{COLLAPSE_BELOW}} 以下**，且 **恶感 - 好感 ≥ {{COLLAPSE_DIFF}}**，代表信任大厦彻底倾塌——好感掉落速度进入 **×{{COLLAPSE_MULT}} 加速崩跌状态直至归 0**，期间不再轻易回暖。
{{CONFESS_LINE}}{{HOS100_LINE}}{{PATHOLOGICAL_LINE}}{{SAME_SEX_LINE}}

══════════════════════════════════════════
四、十一档双轨心理刻度矩阵（0 → 5-10-20-30-40-50-60-70-80-90-100）
══════════════════════════════════════════
【正向好感十一档（决定主动靠近、容忍底线与内心柔软度）】
· \`0\`   陌路零点：毫无情感投入，纯粹按社会身份与自身利益处理交集。
· \`5\`   微弱印象：记住名字与一两个特征，无特殊对待。
· \`10\`  初生顺眼：不反感共处，愿意多听半句废话，仍守严格社交距离。
· \`20\`  熟络门槛：视为“勉强算熟人”，可展开正常日常往来与轻度合作。
· \`30\`  初步认可：承认 {{user}} 具备某些可取之处，偶有顺手关照。
· \`40\`  稳固信任：愿意分享部分真实想法或托付常规事务，遇摩擦愿先听解释。
· \`50🔑\` 心防松动【好感锁 50】：明确感到“此人与旁人不同”，未破锁前停滞在 50。
· \`60🔑\` 偏爱显影【好感锁 60】：产生明显护短、吃味或隐秘占有倾向，未破锁前停滞在 60。
· \`70🔑\` 深层依恋【好感锁 70】：允许 {{user}} 触碰私密软肋与狼狈一面，未破锁前停滞在 70。
· \`80🔑\` 情根深种【好感锁 80】：将 {{user}} 纳入核心人生坐标（同性关系默认止步于此）。
· \`90🔑\` 唯一执念【好感锁 90】：近乎不可替代的灵魂锚点，排他性与守护欲拉满。
· \`100🔑\` 终局共生【好感锁 100】：生死相托、彻底铭刻，未破终锁前最高止步 99。

【负向恶感十一档（决定防御尖刺、归因恶意与排斥烈度）】
· \`0\`   清零无碍：无积怨，正向好感通道完全畅通。
· \`5\`   微妙疙瘩：察觉一丝不快或违和，表面不动声色，心里记一小笔。
· \`10\`  隐性厌烦：觉得 {{user}} 略显碍眼或聒噪，刻意缩短交流时长。
· \`20\`  反感临界：明确不喜欢其行事风格，随时处于触发封锁的边缘。
· \`30\`  明显嫌弃：对 {{user}} 的示好产生本能怀疑与生理性排斥。
· \`40\`  冷硬戒备：主动拉高物理与心理距离，习惯将对方行为往坏处归因。
· \`50\`  公开厌恶：不再刻意维持客套体面，言语与眼神透出清晰冷意或讥讽。
· \`60\`  敌视对立：将其划入“麻烦/隐患/对手”阵营，拒绝无利可图的配合。
· \`70\`  深重怨恨：新账旧账交叠，见到便情绪恶化，易借题发挥或冷暴力清算。
· \`80\`  切齿痛恨：极难通过普通日常缓和，甚至暗中设障或伺机报复。
· \`90\`  誓不两立：近乎彻底决裂，常规善意会被视为挑衅或羞辱。
· \`100\` 不死不休：死敌终局，唯有不可逆的巨大代价或生死转折才可能撬动一丝裂痕。

══════════════════════════════════════════
五、性格滤镜 × 好恶差值动态耦合（禁止千人一面）
══════════════════════════════════════════
结合角色原生性格、身份、自尊与处境，计算 **净情感差值 \`D = 好感 - 恶感\`** 与 **双高张力 \`T = min(好感, 恶感)\`**：
1. **\`D < 0\`（恶感压倒好感）**：对亲近、碰触、请求或讨好表现出**明确嫌弃、抵触、推拒或冷眼审视**（端庄者礼貌刺骨疏离，傲娇/毒舌者挖苦甩脸，暴躁者直接赶人，腹黑者假笑设绊，弱气者发抖躲避）。
2. **\`D > 0\` 且 \`恶感 > 0\`（好感压过恶感，但余毒未清）**：呈现**“勉强接受 × 残留芥蒂”**——嘴上挑剔、动作迟疑或翻一句旧账，最终按性格退让半步。
3. **\`T ≥ 30\`（爱恨交织）**：身体/习惯的在意与理智/自尊的怨怼同时拉扯；若触发 **双 >90 病态癫狂（98 死锁）**，则全面显影为**扭曲偏执、窒息独占、又爱又恨、宁毁不放**的极端张力。
4. **\`恶感 = 0\`**：完全依当前好感档位与角色性格自然显影，严禁越级亲昵。

══════════════════════════════════════════
六、静默心算四步法与防爆思维链铁律（严禁在正文中输出标签！）
══════════════════════════════════════════
请在内部静默完成以下四步心算（**⚠️严禁在回复正文中输出 \`<cg_emo_think>\`、\`[情感校验]\`、算式推导或额外的情感 JSON 块！若当前预设已有 \`<thinking>\` 思考块或原生推理通道，仅在原有思考块内部顺带静默心算，绝不新建、拆分或提前闭合预设原有标签！**）：
1. **核验起点**：首次出场角色区分陌生(0/0)、前楼漏记(回溯标 \`lateRegistered:true\`)或既有亲友/伴侣(⚠️名分≠高好感，按背景定基线标 \`isBaseline:true\`)。
2. **定性触动**：结合性格评估本轮原始分（日常 \`0~+3\`）；逼近好感锁（50/60/70/80/90/100）时核验契机是否兑现。
3. **代入防线**：依次代入恶感封锁、\`{{RATIO}}:1\` 破冰、好感护盾、崩塌加速、双90卡98与同性上限，得出新好感/恶感。
4. **外化演出**：按净差值 \`D = 好感 - 恶感\` 与张力 \`T = min(好感, 恶感)\` 自然定调眼神、距离、语气与潜台词（严禁正文播报数值，亦严禁污染其他插件原有的 JSON 与 \`source\` 字段）。

最终若需输出 \`<grimoire_update>\` 或原生 \`<UpdateVariable>\`，请保持好感/恶感数值与心算结果一致；本轮突破好感锁时在对应 \`bonds[]\` 写入 \`"unlockLocks":[锁值]\`（例如 \`"unlockLocks":[50]\`）。
</global_emotion_override_protocol>
</cg_emotion_rule>`;

export const EMOTION_RULE_TEMPLATES = {
  ultra_lite: {
    id: 'ultra_lite',
    label: '极简省流版',
    badge: '省 65% tok',
    desc: '约 ~480 tok：压缩全套刚性算式 + 按需仅注在场角色下一道待破锁契机，日常最省流',
    content: EMOTION_RULE_ULTRA_LITE,
  },
  strict_compact: {
    id: 'strict_compact',
    label: '铁律精算版',
    badge: '均衡推荐',
    desc: '刚性协议 + 11 档刻度 + 完整六道好感锁 + 双向护盾 + 防漏记/名分规则，结构清晰',
    content: EMOTION_RULE_STRICT_COMPACT,
  },
  deep_psych: {
    id: 'deep_psych',
    label: '深度心理协奏版',
    badge: '心理模型风',
    desc: '仿《心理模型 2.71》深度心理风：静默四步心算（防爆思维链）+ 完整双轨光谱 + 爱恨癫狂张力',
    content: EMOTION_RULE_DEEP_PSYCH,
  },
};

export function renderEmotionRuleTemplateText(rawText, emotionCfg = {}, { activeLockStages = null } = {}) {
  const ratio = Math.max(1, Math.min(6, Math.round(Number(emotionCfg.icebreakRatio) || 3)));
  const threshold = Math.max(0, Math.min(99, Math.round(Number(emotionCfg.hostilityLockThreshold ?? 20))));
  const affThreshold = Math.max(20, Math.min(90, Math.round(Number(emotionCfg.affinityLockThreshold ?? 50))));
  const hosCap50 = Math.max(10, Math.min(95, Math.round(Number(emotionCfg.hostilityCapAfter50 ?? 50))));
  const hosCap80 = Math.max(50, Math.min(99, Math.round(Number(emotionCfg.hostilityCapAfter80 ?? 90))));
  const colBelow = Math.max(10, Math.min(75, Math.round(Number(emotionCfg.collapseBelowAffinity ?? 50))));
  const colDiff = Math.max(10, Math.min(80, Math.round(Number(emotionCfg.collapseDiffThreshold ?? 30))));
  const colMult = Math.max(1.5, Math.min(5, Number(emotionCfg.collapseMultiplier ?? 2)));
  const strictZero = !!emotionCfg.strictZeroLock;
  const pathoMode = emotionCfg.pathologicalTriggerMode === 'single' ? 'single' : 'mutual';

  const strictLine = strictZero
    ? `\n   - **【严苛零容忍已开启】**：不仅恶感 > ${threshold} 封锁，**只要恶感 > 0（哪怕仅 1 点）**，就必须先按 ${ratio}:1 将恶感彻底清零后，好感才允许上涨！`
    : `\n   - 当恶感处于 \`1~${threshold}\` 且**从未触发封锁**时，正向分仍优先按 ${ratio}:1 消减恶感，彻底清零前避免随意暴涨好感。`;
  const strictShort = strictZero ? '（严苛：恶感>0即锁死好感）' : '';

  const conds = { ...DEFAULT_AFFINITY_LOCK_CONDITIONS, ...(emotionCfg.affinityLockConditions || {}) };
  let locksTable = '';
  let onDemandLocks = '';

  if (emotionCfg.enableAffinityLocks === false) {
    locksTable = '- （当前已手动关闭好感锁限制，仅按单轮变动幅度与恶感封锁规则推进。）';
    onDemandLocks = '   - （好感锁已关闭）';
  } else {
    const lines = [
      '好感达到 **50** 后不可凭日常刷分一路突破！每逢 **50 / 60 / 70 / 80 / 90 / 100** 皆设硬性【🔑好感锁】，未触发对应实质契机前**强制停滞在锁位**（100 锁前停滞在 99）；唯有剧情真实兑现契机后方可破锁（破锁时于 `bonds[]` 写 `"unlockLocks":[锁值]`）：',
    ];
    for (const st of AFFINITY_LOCK_STAGES) {
      const cText = String(conds[String(st)] || DEFAULT_AFFINITY_LOCK_CONDITIONS[String(st)] || '').trim();
      lines.push(`- **好感锁 \`${st}\`**${st === 100 ? '（99→100 终锁）' : `（卡在 ${st}）`}：${cText}`);
    }
    locksTable = lines.join('\n');

    const pickStages = (emotionCfg.onDemandLockHint !== false && Array.isArray(activeLockStages) && activeLockStages.length)
      ? activeLockStages.filter(st => AFFINITY_LOCK_STAGES.includes(st))
      : AFFINITY_LOCK_STAGES;
    const odLines = pickStages.map(st => {
      const cText = String(conds[String(st)] || DEFAULT_AFFINITY_LOCK_CONDITIONS[String(st)] || '').trim();
      return `   - 锁${st}：${cText}`;
    });
    if (emotionCfg.onDemandLockHint !== false && Array.isArray(activeLockStages) && activeLockStages.length && pickStages.length < AFFINITY_LOCK_STAGES.length) {
      odLines.unshift('   - （按需仅注当前角色临近待破锁契机，其余锁位亦须重大实质契机方可突破）');
    }
    onDemandLocks = odLines.join('\n');
  }

  const confessLine = emotionCfg.enableProactiveConfess !== false
    ? `3. 【💘主动表露好感】：当 **好感 > 80（已破 80 锁）且 恶感 < 30** 时，角色进入主动表露期——**依据角色原生性格有概率主动向对方表露好感/告白**（直率/元气/热烈者倾向直球；傲娇/冷娇/克制者倾向借物、试探或别扭暗示；腹黑/钓系者倾向步步引导；弱气/社恐者倾向紧张漏底）。\n`
    : '';
  const hos100Line = emotionCfg.requireHos100After90 !== false
    ? `4. 【护盾三阶 · 好感破 90 锁】：当 **好感 ≥ 90 且已破 90 好感锁** 时，除非恶感达到 **100**，否则**不会扣除好感度**（恶感可继续累积，好感死守不掉）。\n`
    : '';
  const pathoTriggerDesc = pathoMode === 'single'
    ? '（单向连锁：任一方双 >90 即锁死 AB 双方好恶于 98）'
    : '（双向防误锁：双方均双 >90 时连锁 AB 双方于 98；单方双 >90 仅锁该方，不误锁对方低好感）';
  const pathoLine = emotionCfg.enablePathological98 !== false
    ? `5. 【🩸双 90 病态癫狂 · 98 死锁】：当角色 **好感 > 90 且 恶感 > 90** 时，A 与 B 之间的关系骤变为**病态癫狂、又爱又恨、偏执撕扯**！此时好感与恶感均死锁卡在上限 **\`98\`**${pathoTriggerDesc}（既无法升至 99/100，也不会自然掉好感或轻描淡写降恶感）——**唯一破局条件**：直到 **A 或 B 与其他异性角色突破 80 好感并破 80 好感锁**，死锁才会崩碎，随后对原方的好感持续下跌**直至归 0**！\n`
    : '';
  const ssVal = Math.max(50, Math.min(99, Math.round(Number(emotionCfg.sameSexCapValue ?? 80))));
  const sameSexLine = emotionCfg.sameSexCapEnabled !== false
    ? `6. 【🤝同性好感上限 \`${ssVal}\`】：**同性角色之间好感度最高不超过 \`${ssVal}\`**（达到 \`${ssVal}\` 即挚友/过命知己顶点，后续属于更进一步的阶段，未解除上限前严禁超过 \`${ssVal}\`）。`
    : `6. 【同性好感不设限】：当前已关闭同性好感上限限制，按常规六道好感锁正常推进。`;

  const ultraExtras = [];
  if (emotionCfg.enableProactiveConfess !== false) ultraExtras.push('好>80(破锁)且恶<30依性格有概率主动表露');
  if (emotionCfg.requireHos100After90 !== false) ultraExtras.push('破90锁须恶=100才掉好感');
  if (emotionCfg.enablePathological98 !== false) {
    ultraExtras.push(`双>90病态癫狂卡98(${pathoMode === 'single' ? '单向连锁双方' : '双向防误锁'}，须任一方与其他异性破80锁才坠落至0)`);
  }
  if (emotionCfg.sameSexCapEnabled !== false) ultraExtras.push(`同性上限${ssVal}`);
  const ultraExtraStr = ultraExtras.length ? `\n   - ${ultraExtras.join('；')}。` : '';

  return String(rawText || EMOTION_RULE_STRICT_COMPACT)
    .replace(/\{\{LOCK_THRESHOLD\}\}/g, String(threshold))
    .replace(/\{\{AFF_LOCK_THRESHOLD\}\}/g, String(affThreshold))
    .replace(/\{\{HOS_CAP_50\}\}/g, String(hosCap50))
    .replace(/\{\{HOS_CAP_80\}\}/g, String(hosCap80))
    .replace(/\{\{COLLAPSE_BELOW\}\}/g, String(colBelow))
    .replace(/\{\{COLLAPSE_DIFF\}\}/g, String(colDiff))
    .replace(/\{\{COLLAPSE_MULT\}\}/g, String(colMult))
    .replace(/\{\{RATIO\}\}/g, String(ratio))
    .replace(/\{\{RATIO_M1\}\}/g, String(Math.max(0, ratio - 1)))
    .replace(/\{\{STRICT_ZERO_LINE\}\}/g, strictLine)
    .replace(/\{\{STRICT_ZERO_SHORT\}\}/g, strictShort)
    .replace(/\{\{AFFINITY_LOCKS_TABLE\}\}/g, locksTable)
    .replace(/\{\{ON_DEMAND_LOCKS\}\}/g, onDemandLocks)
    .replace(/\{\{ULTRA_EXTRA_LINES\}\}/g, ultraExtraStr)
    .replace(/\{\{CONFESS_LINE\}\}/g, confessLine)
    .replace(/\{\{HOS100_LINE\}\}/g, hos100Line)
    .replace(/\{\{PATHOLOGICAL_LINE\}\}/g, pathoLine)
    .replace(/\{\{SAME_SEX_LINE\}\}/g, sameSexLine);
}

export function buildEmotionWorldbookExport(emotionCfg = {}, finalContent = '') {
  const depth = Math.max(0, Math.min(20, Math.round(Number(emotionCfg.mainDepth ?? 1))));
  const pos = emotionCfg.mainPosition === 'top' ? 0 : 4; // 4 = @D (in-chat depth)
  const content = String(finalContent || renderEmotionRuleTemplateText(emotionCfg.ruleText, emotionCfg)).trim();
  const tplLabel = EMOTION_RULE_TEMPLATES[emotionCfg.templateId]?.label || '自定义';
  return {
    entries: {
      '1': {
        uid: 1,
        displayIndex: 1,
        comment: `♡星辉典籍·情感与双向锁铁律(${tplLabel} · depth:${depth})`,
        disable: false,
        constant: true,
        selective: false,
        key: [],
        selectiveLogic: 0,
        keysecondary: [],
        scanDepth: 2,
        vectorized: false,
        position: pos,
        role: 0,
        depth: emotionCfg.mainPosition === 'tail' ? 0 : depth,
        order: 999,
        content,
        useProbability: true,
        probability: 100,
        excludeRecursion: true,
        preventRecursion: false,
        delayUntilRecursion: false,
        sticky: null,
        cooldown: null,
        delay: null,
        addMemo: true,
        matchPersonaDescription: false,
        matchCharacterDescription: false,
        matchCharacterPersonality: false,
        matchCharacterDepthPrompt: false,
        matchScenario: false,
        matchCreatorNotes: false,
        group: '',
        groupOverride: false,
        groupWeight: 100,
        caseSensitive: false,
        matchWholeWords: true,
        useGroupScoring: false,
        automationId: '',
        ignoreBudget: false,
        outletName: '',
        triggers: [],
        characterFilter: { isExclude: false, names: [], tags: [] },
      },
    },
  };
}
