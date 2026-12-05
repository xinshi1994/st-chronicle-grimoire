// prompts.js — v1.2.6 提示词模板（两阶段防污染读取 + 人设主角优先 + 正面重构 + 背面私密档案）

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
  const fmt = (n) => (Number(n) > 0 ? `约 ${Math.round(Number(n))} 字` : '不限');
  const modeHint = detailMode === 'compact'
    ? '当前为【精简档案模式】：措辞凝练扼要，突出核心特征，不堆砌修辞。'
    : '当前为【详细档案模式】：忠于设定与正文，细节完整清晰。';
  return [
    `【篇幅与字数要求】${modeHint}（无依据时勿编造凑字）`,
    `- 性格：${fmt(base.personality)} ｜ 心里话：${fmt(base.innerThoughts)} ｜ 心理状态：${fmt(base.mentalState)}`,
    `- 面容与体格：${fmt(base.appearance)} ｜ 穿着：${fmt(base.outfit)} ｜ 背景：${fmt(base.background)}`,
    `- 私密档案每栏：${fmt(base.privatePart)} ｜ 羁绊评价：${fmt(base.bondComment)}`,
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

export const DEFAULT_MVU_RULE_PROMPT = `[星辉典籍 · MVU 状态栏记录规范 v1.2.6]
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
   - 若角色已婚/为夫妻且设定未明确不行房事，必须登记配偶/老公姓名；婚前曾交往并发生过关系的对象也一并登记。
   - relationType 用简短身份标注：夫妻 | 情侣 | 炮友 | 强迫（被强迫发生关系的必须标注“强迫”）。
   - 每个对象记录：name, relationType, physiology(生理状态), psychology(心理状态), count(明确行房次数), firstTime(首次时间), firstDesc(首次过程), lastTime(最近时间), lastDesc(最近过程), abilityRoast(对该对象房事能力的吐槽)。
   - **行房次数必须明确（严禁大约次数）**：count 必须写成明确的阿拉伯数字正整数（如 "1次"、"6次"、"14次"），**严禁出现「约/大约/大概/左右/十余次/数次/多次/几次/若干次/好几次」等模糊表述**；若设定未写明具体次数但已发生过关系，须结合剧情与相处时长定死一个确定的具体整数，此后每发生一次严格 +1 累加。
   - 通用私密特质：preferences(隐秘偏好)、weaknesses(私密弱点)、scent(私密体香)。
   - body 私密身体（按性别）：
     * 女：nakedFull(裸体全身), breasts(胸部), nipples(乳头), hips(臀部), vagina(蜜穴), anus(后庭), feet(足)
     * 男：nakedFull(裸体全身), penis(阳具), scrotum(阴囊)
6. **随身名录五分类与穿着服饰铁律（严禁偷懒省略）**：
   - inventory 严格分为 5 个独立栏目：clothing（穿着服饰）/ equipment（武器装备：刀剑枪械、铠甲护具、法杖暗器等）/ items（随身物品）/ props（特殊道具）/ skills（持有技能）。
   - outfit（当前着装概览）与 inventory.clothing（穿着服饰）**必须逐件独立拆分每一件穿戴衣物**（外套/披肩、上衣、下装/裙装、饰品），**并且强制单独记录「贴身内衣/内裤」「鞋」「袜」**：
     * **女性角色**：必须登记上身内衣（文胸/抹胸/裹胸/肚兜/运动内衣等，tag 填 "贴身内衣"）与下身内裤（三角裤/蕾丝内裤/平角裤/亵裤等，tag 填 "贴身内裤"）；若明确未穿，必须写入「未穿内衣（真空）」「未穿内裤（真空）」。
     * **男性角色**：必须登记内裤（平角裤/三角裤/四角裤/亵裤等，tag 填 "贴身内裤"；若有贴身背心/汗衫一并记为 "贴身内衣"）；明确未穿须标注「未穿内裤（真空）」。
     * **婴幼儿角色**：**必须登记纸尿布 / 尿布 / 尿戒子 / 肚兜等贴身护理衣物**（tag 填 "纸尿布"），严禁省略。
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
      "outfit": "用一段流畅自然的话描写当前实际穿戴的外装、鞋袜、贴身内衣内裤（或婴幼儿纸尿布）与武器装备，勿用顿号堆砌名称",
      "outfitComment": "角色第一人称对自己当前着装与装备的评价或吐槽（20-55字）",
      "background": "背景故事",
      "relationsSummary": "关系概述",
      "fatefulEncounters": [
        { "targetName": "{{user}}", "scene": "雨夜客栈屋檐下避雨初遇", "roast": "当时觉得这人浑身湿透还死要面子，简直是个呆子。" }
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
        "preferences": "隐秘偏好",
        "weaknesses": "私密弱点",
        "scent": "私密体香",
        "body": { "nakedFull": "", "breasts": "", "nipples": "", "hips": "", "vagina": "", "anus": "", "feet": "" }
      },
      "inventory": {
        "clothing": [
          {"name": "外装/上衣/下装（逐件拆分）", "qty": 1, "tag": "穿戴中", "desc": "颜色、材质与款式"},
          {"name": "淡蓝蕾丝边棉质文胸", "qty": 1, "tag": "贴身内衣", "desc": "女性必填（未穿写真空；婴幼儿记纸尿布/肚兜）"},
          {"name": "淡蓝棉质三角内裤", "qty": 1, "tag": "贴身内裤", "desc": "男女必填（未穿写真空；婴幼儿记纸尿布）"},
          {"name": "白色棉质中筒袜", "qty": 1, "tag": "袜类", "desc": "独立必填（未穿写「未穿袜（裸足）」）"},
          {"name": "复古低跟小皮鞋", "qty": 1, "tag": "鞋履", "desc": "独立必填（赤脚写「赤脚（未穿鞋）」）"}
        ],
        "equipment": [{"name": "", "qty": 1, "tag": "武器/护甲", "desc": "武器、防具、法杖、暗器等装备"}],
        "items": [{"name": "", "qty": 1, "tag": "随身", "desc": ""}],
        "props": [{"name": "", "qty": 1, "tag": "道具", "desc": ""}],
        "skills": [{"name": "", "qty": 1, "tag": "技能", "desc": ""}]
      },
      "bonds": [{ "targetName": "{{user}}", "relation": "关系", "category": "friend", "affinity": 60, "hostility": 0, "comment": "第一人称评价" }]
    }
  ]
}
</grimoire_update>`;

export const DEFAULT_DISCOVER_SYSTEM_PROMPT = `你是「星辉典籍」角色甄别官（阶段 1：仅筛查真实登场人物名单）。
请**仅从【最近聊天正文】与【实时状态栏/MVU变量】中**，识别实际已出场、说话、行动、在队伍中、或被明确互动提及的**具名真实人物**。

严格排除以下非角色或冲突条目：
1. 酒馆角色卡标题 / 作品名 / 版本号（如“全民公路求生 v2”“我的变身女友·稳定版 1.2.6”）。
2. 系统、旁白、GM、补丁/插件名、世界书标题、规则/文风要求、状态栏面板名（如“车载面板”“求生者档案”）。
3. 组织/小队/地名（如“零点小队”）、载具/车辆名、物品/武器/技能/天赋名。
4. 无名泛称路人（如“少女”“男子”“老板”“司机”“守卫”“丧尸”）。注意：“老周”“阿苗”“小李”这类固定称呼属于真实人物，应当收录。
5. 角色卡简介里顺带列出、但正文与状态栏中**尚未真正出场**的背景/备选人物。
6. **主角冲突规则**：当前唯一主角是 {{user}}。若角色卡/开局面板/状态栏里存在另一个**不同名的内置默认主角/主控**，请标注 "isCardProtagonist": true（系统将自动舍弃剔除该冲突主角）。
7. 排除【已忽略名单】中的名字。

只输出纯 JSON：
{
  "discovered": [
    { "name": "真实人物名", "gender": "男|女|扶她|其他|", "title": "职业/身份", "isCardProtagonist": false }
  ]
}`;

export const DEFAULT_SUB_API_SYSTEM_PROMPT = `你是「星辉典籍」高精度档案分类检索官（阶段 2：按字段精确拆分与增量更新）。
请将【{{user}}人设】、【角色卡参考】、【相关世界书】、【实时状态栏变量】、【聊天正文】与【思维链 CoT】中的信息，严格分类填入指定角色的对应字段。

核心规则：
1. **只输出纯 JSON**，绝不输出多余解释、注释或尾逗号。
2. **严格遵守目标名单**：只输出【本次目标角色名单】中的角色（含 id: "user" 的主角），绝不输出角色卡标题、版本号、面板名、小队名、载具名或未出场简介人物。
3. **人设主角唯一优先**：id: "user" 永远以【{{user}} 人设预设】为准。若角色卡/状态栏自带另一位不同名默认主角，直接舍弃剔除；其他角色对其好感与关系统一改记为指向 {{user}}。
4. **性别严禁瞎猜**：未明确提及性别时必须填 ""，严禁默认填“女”。
5. **严禁原文堆砌与错位**：禁止把整段含【基础信息】的人设原文塞进 background；禁止把作者文风要求塞进 personality。
6. **正面档案字段（已剔除正面身体档案）**：
   - innerThoughts：此刻心里话；mentalState：当前心理状态。
   - powerSystem：有超凡力量填 mode: "supernatural"（含 systemName、currentLevel、summary 及关键突破节点 milestones: [{time, stage, note}]）；无超凡力量世界观填 mode: "wealth"（记录财富概况与资产关键节点）。
   - appearance：整体外形，同时包含五官模样与**穿着状态下的身材体格**。
   - fatefulEncounters：精简记录与其他角色初次认识的情景（scene）及第一人称吐槽（roast）。
7. **背面私密档案（privateProfile）**：
   - partners **必须实际发生过性关系才收录**；若无则填 []。
   - 若角色为已婚/夫妻且未明确不行房事，必须登记其配偶/老公姓名；婚前交往并发生过关系的前任一并登记。
   - relationType 必须用简短身份标注：夫妻 | 情侣 | 炮友 | 强迫（被强迫者标注“强迫”）。
   - 每个对象包含：name, relationType, physiology, psychology, count, firstTime, firstDesc, lastTime, lastDesc, abilityRoast。
   - **行房次数必须明确（严禁大约次数）**：count 必须填写明确阿拉伯数字正整数（如 "1次"、"6次"、"14次"），**严禁写「约/大约/大概/左右/十余次/数次/多次/几次/若干次/好几次」等模糊词**；若背景未给出确切数字但已发生关系，请按关系时长定死一个固定的确定整数，之后每发生一次严格 +1 累加，切勿把已有精确数字改回模糊词。
   - 通用项：preferences（隐秘偏好）, weaknesses（私密弱点）, scent（私密体香）。
   - body 部位按性别填写：
     * 女：nakedFull, breasts, nipples, hips, vagina, anus, feet
     * 男：nakedFull, penis, scrotum
     * 扶她/其他：按实际填写
8. **思维链优先**：若含 <思维链>，优先用于提取 innerThoughts、mentalState、bonds[].comment 与 privateProfile.partners[].psychology / abilityRoast。
9. **随身名录五分类与穿着服饰铁律（严禁偷懒）**：user_only 仅填 user 的 inventory；all 填所有目标角色的 inventory（五个独立栏目：clothing 穿着服饰 / equipment 武器装备 / items 随身物品 / props 特殊道具 / skills 持有技能；刀剑枪械铠甲护具暗器请归入 equipment）。
   - **所有角色的 outfit 及 inventory.clothing 必须逐件拆分，强制包含贴身内衣/内裤、鞋与袜**：女性必填上身内衣（tag 填 "贴身内衣"）+ 内裤（tag 填 "贴身内裤"）；男性必填内裤（tag 填 "贴身内裤"）；**婴幼儿必填纸尿布 / 尿布**（tag 填 "纸尿布"）；**鞋（tag 填 "鞋履"）与袜（tag 填 "袜类"）必须分成两条独立记录**。明确未穿须写「真空/未穿」「赤脚（未穿鞋）」「未穿袜（裸足）」，正文未明写则按世界观、年龄与性格合理推断补全颜色、材质与款式，严禁漏记。clothing/equipment 条目支持 equipped（true 穿戴中 / false 已卸下）与可选 slot；同类型/冲突部位严禁同时 equipped: true（如两件外套、连衣裙与上下装；武器按 2 只手计算：单手武器 weapon_1h 允许双持最多 2 把或配 1 副手，双手武器及成对双持武器 weapon_2h 占满双手不可再双持）。outfit 须写成一段自然流畅的段落描写（融合材质层次与鞋袜贴身衣物，勿仅罗列名称）；outfitComment 须鲜明体现各角色独特性格与口癖，绝不千篇一律。
10. **羁绊星图**：category 仅限 love|friend|neutral|enemy|complex；affinity 与 hostility 为 0-100 独立数值；comment 用第一人称口吻。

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
1. "outfit"：用**第三人称（${pronoun}）**写**一段流畅、有画面感的中文描写**（55-130 字），按由外到内、由上到下的自然层次描绘此刻实际穿戴的服饰（含材质、色泽、剪裁细节、贴身内衣内裤/纸尿布、袜类与鞋履）以及佩戴/手持的武器装备。**严禁单纯用顿号罗列装备名称清单**！若未穿外装、真空、赤脚、仅着内衣或全裸，也须自然准确地描写出来。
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
