// prompts.js — MVU 规则模板、副 API 提取提示词、人物日记提示词

export const DEFAULT_MVU_RULE_PROMPT = `[星辉典籍 · MVU 状态栏记录规范]
每次回复正文结束后，请在末尾输出 <UpdateVariable> 标签（兼容 SillyTavern MVU / MagVarUpdate），也可使用 <grimoire_update> JSON 增量块，对本轮剧情中有变化的角色资料、身体状态、物品服饰技能及羁绊关系进行精确记录。

更新规则：
1. 仅输出本轮**新增或发生变化**的字段，未变化的无需重复。
2. 角色列表中始终保留主角 {{user}}（id: "user"）及所有已出场/被重要提及的角色。
3. 身体档案按性别记录：
   - 男性(gender: "男")：face(脸), physique(身材), penis(鸡巴), physiology(生理状态)
   - 女性(gender: "女")：face(脸), physique(身材), feet(足), breasts(胸部), hips(臀), vagina(穴), physiology(生理状态)
   - 其他：按实际设定填写对应字段。
4. 羁绊关系同时记录 affinity(好感度 0-100) 与 hostility(恶感度 0-100)，可并存（如爱恨交织），并用第一人称口吻写 comment(心理评价/吐槽)。
5. 严格遵守合法 JSON 格式（不要写注释或尾逗号）。

输出示例：
<grimoire_update>
{
  "characters": [
    {
      "id": "char_example",
      "name": "角色名",
      "title": "身份称号",
      "gender": "女",
      "age": "21岁",
      "height": "166cm",
      "race": "人类",
      "personality": "外冷内热",
      "innerThoughts": "此刻最真实的心里话",
      "outfit": "当前完整穿着描述",
      "background": "背景简介",
      "relationsSummary": "一句话关系概述",
      "body": {
        "face": "面容描写",
        "physique": "身材描写",
        "feet": "足部描写",
        "breasts": "胸部描写",
        "hips": "臀部描写",
        "vagina": "私密描写",
        "physiology": "当前生理状态"
      },
      "inventory": {
        "clothing": [{"name": "衣物名", "qty": 1, "tag": "穿戴中", "desc": "细节"}],
        "items": [{"name": "物品名", "qty": 1, "tag": "随身", "desc": "用途"}],
        "props": [{"name": "道具名", "qty": 1, "tag": "特殊", "desc": "效果"}],
        "skills": [{"name": "技能名", "qty": 1, "tag": "熟练", "desc": "说明"}]
      },
      "bonds": [
        {
          "targetName": "{{user}}",
          "relation": "青梅竹马 / 暧昧",
          "category": "love",
          "affinity": 78,
          "hostility": 12,
          "comment": "该角色对目标的真实心理评价或吐槽"
        }
      ]
    }
  ]
}
</grimoire_update>`;

export const DEFAULT_SUB_API_SYSTEM_PROMPT = `你是「星辉典籍」高精度角色扮演档案检索官。你的职责是从提供的角色卡设定、世界书、人设、聊天正文与思维链（CoT）中，提取并增量更新所有已出场或关键提及角色的客观档案、物品技能服饰、身体档案与羁绊关系。

严格要求：
1. **只输出纯 JSON**，不要包裹任何额外解释文字（可使用 \`\`\`json 代码块）。
2. **保留与增量**：以“当前已有档案 JSON”为基础，仅更新/补充有新信息、新描写或状态发生改变的字段；未提及的既有信息保留为空缺（不输出或原样保留），切勿凭空编造未出现的事实，未出现过的字段填 "暂无记录" 或省略。
3. **思维链高优先级**：若上下文包含思维链（<thinking>/<thought>/reasoning），请充分利用其中的角色真实心理、隐藏好感/恶感、吐槽与未说出口的秘密来填充 \`innerThoughts\` 与 \`bonds[].comment\`。
4. **主角锁定**：\`{{user}}\` 的 id 必须固定为 \`"user"\`，\`isUser: true\`。其他角色使用稳定的英文/拼音短 id（若已有档案中已存在该角色，必须沿用其原 id）。
5. **身体档案严格区分性别**：
   - \`gender: "男"\`：记录 \`face\`(脸)、\`physique\`(身材)、\`penis\`(鸡巴)、\`physiology\`(生理状态)。
   - \`gender: "女"\`：记录 \`face\`(脸)、\`physique\`(身材)、\`feet\`(足)、\`breasts\`(胸部)、\`hips\`(臀)、\`vagina\`(穴)、\`physiology\`(生理状态)。
   - \`gender: "其他"\`：按实际设定填写适用字段。
   - 若上下文对某些部位尚无描写，请填 "暂无记录" 或保留原有记录，切勿胡编。
6. **物品记录范围**：
   - 当模式为 \`user_only\` 时，仅提取/更新 \`user\` 的 \`inventory\`（clothing/items/props/skills）。
   - 当模式为 \`all\` 时，提取/更新所有角色的 \`inventory\`，并将角色当前身上穿的服饰拆分记录到 \`inventory.clothing\` 中。
7. **羁绊星图（双向/多向）**：
   - \`category\` 仅限：\`"love"\`(爱慕/夫妻/恋人/暧昧)、\`"friend"\`(挚友/亲人/盟友/信任)、\`"neutral"\`(中立/熟人/陌生)、\`"enemy"\`(仇敌/敌对/厌恶)、\`"complex"\`(复杂/爱恨交织/宿敌/主仆)。
   - \`affinity\` (好感度 0-100) 与 \`hostility\` (恶感度 0-100) 为独立数值，允许同时偏高。
   - \`comment\` 必须以**该角色自己的语气与视角**写出对 \`targetName\` 的心理评价或吐槽（1-2句，生动鲜活）。

输出 JSON 结构：
{
  "characters": [
    {
      "id": "user",
      "isUser": true,
      "name": "姓名",
      "title": "身份/称号",
      "gender": "男|女|其他",
      "age": "年龄",
      "height": "身高",
      "race": "种族",
      "personality": "性格关键词与简述",
      "innerThoughts": "当前心里话",
      "outfit": "当前完整穿着描写",
      "background": "背景故事",
      "relationsSummary": "人际关系概览",
      "body": {
        "face": "",
        "physique": "",
        "penis": "",
        "feet": "",
        "breasts": "",
        "hips": "",
        "vagina": "",
        "physiology": ""
      },
      "inventory": {
        "clothing": [{"name": "", "qty": 1, "tag": "穿戴中", "desc": ""}],
        "items": [{"name": "", "qty": 1, "tag": "物品", "desc": ""}],
        "props": [{"name": "", "qty": 1, "tag": "道具", "desc": ""}],
        "skills": [{"name": "", "qty": 1, "tag": "技能", "desc": ""}]
      },
      "bonds": [
        {
          "targetId": "对方id(可选)",
          "targetName": "对方姓名",
          "relation": "现实关系标签",
          "category": "love|friend|neutral|enemy|complex",
          "affinity": 50,
          "hostility": 0,
          "comment": "第一人称心理评价/吐槽"
        }
      ]
    }
  ]
}`;

export const DIARY_MOOD_PRESETS = [
  { id: 'sweet', label: '甜 · 心动', hint: '甜蜜、温柔、悸动、暗自窃喜' },
  { id: 'sour', label: '酸 · 酸涩', hint: '吃醋、暗恋、小心翼翼、隐秘酸涩' },
  { id: 'bitter', label: '苦 · 委屈', hint: '失落、委屈、孤独、压抑挣扎' },
  { id: 'spicy', label: '辣 · 吐槽', hint: '辛辣吐槽、嘴硬傲娇、气鼓鼓或直白发泄' },
  { id: 'secret', label: '心里话', hint: '绝不会当面说出口的私密独白与真实想法' },
  { id: 'recent', label: '近况随笔', hint: '记录最近发生的事情与生活琐碎细节' },
  { id: 'memory', label: '往事回忆', hint: '翻出过去的某个记忆片段，借旧事抒发当下情绪' },
  { id: 'flirt', label: '暧昧悸动', hint: '脸红心跳、隐晦渴望、对亲密接触的回味' },
];

export function buildDiaryPrompt({ character, userName, moods, direction, wordCount, dateLabel, contextDigest }) {
  const moodDesc = moods.length
    ? moods.map(id => {
        const found = DIARY_MOOD_PRESETS.find(m => m.id === id);
        return found ? `${found.label}（${found.hint}）` : id;
      }).join('；')
    : '自然真挚的私人随笔';

  const systemPrompt = `你现在完全代入角色「${character.name}」，正在私下撰写一篇绝不给外人看的私人日记。
要求：
1. 严格保持第一人称（“我”）与该角色的性格、口癖、认知局限、当下情绪和人际立场，切勿OOC，切勿出现上帝视角或AI腔调。
2. 字数控制在 ${wordCount || 500} 字左右（中文正文）。
3. 日记基调与情绪方向：${moodDesc}。
4. 只返回纯 JSON 格式（可用 \`\`\`json 包裹），字段如下：
{
  "title": "简短有画面感的日记标题（4-12字）",
  "dateLabel": "符合世界观与当前剧情的时间/天气落款",
  "content": "日记正文（自然分段，用 \\n\\n 分段）"
}`;

  const charSummary = [
    `姓名：${character.name}`,
    character.title ? `身份：${character.title}` : '',
    character.gender ? `性别：${character.gender}` : '',
    character.age ? `年龄：${character.age}` : '',
    character.race ? `种族：${character.race}` : '',
    character.personality ? `性格：${character.personality}` : '',
    character.background ? `背景：${character.background}` : '',
    character.innerThoughts ? `当前心里话：${character.innerThoughts}` : '',
    character.bonds?.length
      ? `重要关系：\n${character.bonds.map(b => `- ${b.targetName}（${b.relation}，好感${b.affinity}/恶感${b.hostility}）：${b.comment}`).join('\n')}`
      : '',
  ].filter(Boolean).join('\n');

  const userPrompt = `【主角 {{user}}】：${userName}
【写日记的角色档案】：
${charSummary}

【指定日期/时间（若为空请结合剧情自拟）】：${dateLabel || '自动推断'}
【用户自定义日记方向/主题】：${direction?.trim() || '结合最近剧情与角色此刻心境自由发挥'}

【近期剧情与设定参考】：
${contextDigest || '暂无额外剧情，请结合角色档案自由发挥。'}

请以「${character.name}」的口吻写出约 ${wordCount || 500} 字的私密日记，严格输出 JSON。`;

  return { systemPrompt, userPrompt };
}
