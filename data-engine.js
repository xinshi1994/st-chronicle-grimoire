// data-engine.js — v1.2.7 精简防污染读取引擎（人设预设主角优先，冲突直接剔除角色卡主角）

import {
  DEFAULT_DISCOVER_SYSTEM_PROMPT,
  DEFAULT_MVU_RULE_PROMPT,
  DEFAULT_SUB_API_SYSTEM_PROMPT,
  DEFAULT_WORD_LIMITS,
  applyWordLimitsToMvuPrompt,
  buildDiaryCommentsPrompt,
  buildDiaryPrompt,
  buildOutfitCommentPrompt,
  formatWordLimitRules,
} from './prompts.js';

export const EXT_KEY = 'chronicle_grimoire_mvu';
const MODEL_LIST_KEY = 'chronicle_grimoire_models_v1';

export const KNOWN_MODELS = [
  'gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1',
  'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.5-pro',
  'deepseek-chat', 'deepseek-reasoner',
  'claude-3-5-sonnet', 'claude-3-7-sonnet', 'claude-sonnet-4',
  'qwen-plus', 'qwen-max', 'glm-4-plus',
];

export const DEFAULT_SETTINGS = {
  recordMode: 'hybrid',      // 'mvu' | 'sub_api' | 'hybrid'
  archiveDetail: 'detailed', // 'compact'(精简) | 'detailed'(详细)
  showImmoralMark: true,     // 非主角复数私密对象显示紫色「背德」艺术字（主角永远豁免）
  inventoryScope: 'all',     // 'user_only' | 'all'
  autoRecord: true,
  historyDepth: 14,
  sources: {
    charCard: true,
    chatBody: true,
    cot: true,
    worldInfo: true,
    persona: true,
  },
  // 记录要求字数（0 = 不限）
  wordLimits: { ...DEFAULT_WORD_LIMITS },
  // MVU 规则
  mvuPath: 'stat_data.grimoire',
  mvuAutoInject: false,
  mvuInjectDepth: 2,
  mvuRulePrompt: DEFAULT_MVU_RULE_PROMPT,
  // 副 API（默认留空 baseUrl，避免 TauriTavern 误弹自定义端点授权框）
  subApi: {
    baseUrl: '',
    apiKey: '',
    model: '',
    temperature: 0.25,
    maxTokens: 3200,
    twoStageDiscover: true,
    customSystemPrompt: DEFAULT_SUB_API_SYSTEM_PROMPT,
  },
  // 外观与字体
  theme: 'sapphire',      // 'sapphire' | 'parchment' | 'crimson' | 'moonlight'
  fontFamily: 'default',  // 'default' | 'serif' | 'kai' | 'sans' | 'system' | 'custom'
  fontWeight: 'default',  // 'default' | '300' | '400' | '500' | '600' | '700'
  customFont: '',
  fontSize: 14,
  panelScale: 100,
  panelWidth: 920,
  // 悬浮书（合上态 + 点击展开）
  bookSize: 84,
  bookFloat: true,
  bookGlow: true,
  bookOpenAnim: true,
  bookStowed: false,       // true = 贴边收纳为纤细书签条
  bookStowSide: 'right',   // 'left' | 'right'
  bookStowY: null,         // 收纳书签条垂直位置 (px)
  bookEdgeAutoStow: true,  // 拖动贴近屏幕左/右边缘时自动收纳
  bookHidden: false,       // true = 完全隐藏悬浮书（通过扩展菜单/酒馆助手按钮打开）
  customCoverUrl: '',
  bookPos: null,
  bookPosMobile: null,
  bookPosDesktop: null,
};

// =========================================================================
// 顶层宿主 Window / Document 桥接（同时支持标准扩展与酒馆助手隐藏 iframe）
// =========================================================================

export function getHostWin() {
  try {
    if (window.top && window.top.document) return window.top;
  } catch (_) {}
  return window;
}

export function getHostDoc() {
  const w = getHostWin();
  return (w && w.document) ? w.document : document;
}

export function getHostStorage() {
  try {
    const w = getHostWin();
    if (w && w.localStorage) return w.localStorage;
  } catch (_) {}
  try {
    if (window.localStorage) return window.localStorage;
  } catch (_) {}
  return null;
}

function getHostWindows() {
  const wins = [window];
  try {
    if (window.top && window.top !== window) wins.push(window.top);
  } catch (_) {}
  return wins;
}

// =========================================================================
// 性别规范化 & 严苛角色名防污染校验
// =========================================================================

export function normalizeGender(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^(未知|暂无|暂无记录|未设|未设定|无|none|null|unknown|\?+|—|-)$/i.test(s)) return '';
  const low = s.toLowerCase();
  if (/(扶他|扶她|双性|雌雄|间性|阴阳|龙阳|futa|herm|intersex)/.test(low)) return '扶她';
  if (/^(男|男性|男生|男子|雄|雄性|male|man|boy|m)$/i.test(s) || (s.includes('男') && !s.includes('女'))) return '男';
  if (/^(女|女性|女生|女子|雌|雌性|female|woman|girl|f)$/i.test(s) || (s.includes('女') && !s.includes('男'))) return '女';
  if (/^(其他|无性|中性|非二元|other|nb)$/i.test(s)) return '其他';
  return '';
}

const INVALID_EXACT_NAMES = new Set([
  '未命名', '未命名角色', '新角色', '无名', '无名氏', '未知', '未知角色', '暂无', '暂无记录', '待定', '空', '无', '默认',
  '系统', '旁白', '画外音', '主持人', '作者', '编剧', '裁判', 'gm', 'dm', 'ai', 'narrator', 'system', 'assistant', 'user', 'player', 'char', 'character', 'unknown', 'none', 'null', 'undefined', 'tbd', 'npc',
  '世界', '主角', '玩家', '用户', '主控', '本人', '自己', '大家', '众人', '所有人', '全员', '他们', '她们', '我们', '你们', '对方', '那人', '这人', '某人', '别人', '他人', '来人',
  '档案阁', '星辉典籍', '记录册', '角色卡', '世界书', '状态栏', '车载面板', '属性面板', '求生者档案', '基础信息', '外貌特征', '背景经历', '核心性格', '人物关系', '身体档案',
  '补丁', '插件', '预设', '脚本', '模板', '规则', '指南', '说明', '目录', '设置', '备注', '日志', '动态', '记忆', '总结', '正文', '思维链',
  '队伍', '小队', '队友', '同伴', '成员', '阵营', '载具', '车辆', '房车', '汽车', '背包', '物品', '道具', '装备', '技能', '天赋', '服饰', '穿着', '任务', '商店', '地图', '场景', '地点', '时间', '天气', '战斗', '资产', '货币', '属性', '六维', '数值', '状态', '数据', '面板',
  '少女', '少年', '男子', '女子', '男人', '女人', '男孩', '女孩', '青年', '中年', '老人', '老者', '老头', '老妇', '大叔', '阿姨', '大妈', '大爷', '小孩', '孩子', '婴儿', '美女', '帅哥',
  '路人', '群众', '民众', '围观者', '行人', '乘客', '客人', '顾客', '市民', '村民', '居民', '幸存者', '求生者', '丧尸', '怪物', '敌人', '匪徒', '强盗', '黑衣人', '神秘人', '陌生人',
  '守卫', '卫兵', '士兵', '警卫', '保安', '警察', '老板', '老板娘', '掌柜', '店员', '伙计', '服务员', '侍者', '司机', '车主', '医生', '护士', '修车工', '厨师', '老师', '学生', '女仆', '管家', '侍女',
  '普通人', '人类', '精灵', '魅魔', '半兽人', '魔族', '吸血鬼',
]);

const INVALID_NAME_SUBSTR_RE = /(补丁|插件|世界书|角色卡|模拟器|状态栏|车载面板|属性面板|面板|预设|脚本|整合|合集|模板|规则|指南|说明|目录|设置|更新日志|稳定版|测试版|正式版|完整版|精简版|重制版|修订版|汉化版|美化|前端|开局|攻略|求生|无尽|(?:^|[\s·\-_])v\d+(?:\.\d+)*|\d+\.\d+|【|】|\[|\]|\(|\)|（|）|_|\/|\\|<|>|\{|\}|\||｜|：|:|\*)/i;

const INVALID_NAME_SUFFIX_RE = /(小队|战队|分队|车队|公会|工会|帮派|宗门|门派|教派|家族|世家|协会|联盟|组织|军团|学院|学校|医院|诊所|酒店|旅馆|酒馆|餐厅|超市|商店|公司|集团|基地|营地|避难所|系统|面板|界面|窗口|档案|汽车|房车|卡车|货车|越野车|轿车|摩托|飞船|战舰|手枪|步枪|长剑|匕首|短刀|药水|药剂|背包|保鲜盒|外套|长裤|短裙|技能|天赋|被动|主动)$/;

const CARD_TITLE_HINT_RE = /(世界|求生|模拟|补丁|插件|系统|大陆|学院|都市|物语|攻略|后宫|女友|男友|变身|穿越|重生|末世|末日|无限|快穿|综漫|合集|整合|稳定版|测试版|正式版|精简版|重制版|版本|(?:^|[\s·\-_])v\d|\d+\.\d+|之|的|·.*版|传说|纪元|编年|实录|奇谭|日志|手册|指南)/i;

export function isCardTitleNotCharacter(cardName, cardObj = null) {
  const n = String(cardName || '').trim();
  if (!n) return true;
  if (INVALID_NAME_SUBSTR_RE.test(n) || INVALID_NAME_SUFFIX_RE.test(n)) return true;
  if (n.length >= 5 && CARD_TITLE_HINT_RE.test(n)) return true;
  if (n.length > 10 && /[\u4e00-\u9fa5]/.test(n)) return true;
  const pers = String(cardObj?.personality || cardObj?.data?.personality || '').trim();
  if (pers && /(写环境多于|写代价多于|叙事风格|文风|旁白|不安慰|不审判|不替.*做决定|作为GM|作为主持人|系统扮演)/i.test(pers)) {
    return true;
  }
  return false;
}

export function isInvalidCharName(name, cardName = '') {
  const n = String(name ?? '').trim();
  if (!n) return true;
  const hasCjk = /[\u4e00-\u9fa5]/.test(n);
  if (hasCjk ? (n.length < 2 || n.length > 10) : (n.length < 1 || n.length > 24)) return true;
  if (/^\d+$/.test(n) || /^[?\s\-_.·~!?！？]+$/.test(n)) return true;
  if (INVALID_EXACT_NAMES.has(n) || INVALID_EXACT_NAMES.has(n.toLowerCase())) return true;
  if (INVALID_NAME_SUBSTR_RE.test(n)) return true;
  if (hasCjk && INVALID_NAME_SUFFIX_RE.test(n)) return true;
  if (cardName) {
    const cn = String(cardName).trim();
    if (cn && n === cn && isCardTitleNotCharacter(cn)) return true;
  }
  if (/[，。！？；、“”‘’…—]/.test(n)) return true;
  return false;
}

// =========================================================================
// 离线结构化人设解析器（精准分类，绝不截断硬塞背景，绝不默认填女）
// =========================================================================

export function parseStructuredPersona(rawText, fallbackName = '') {
  const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
  const out = {
    name: fallbackName || '',
    title: '',
    gender: '',
    age: '',
    height: '',
    race: '',
    personality: '',
    innerThoughts: '',
    outfit: '',
    background: '',
    relationsSummary: '',
    body: { face: '', physique: '', penis: '', feet: '', breasts: '', hips: '', vagina: '', physiology: '' },
    items: [],
    clothing: [],
    equipment: [],
    skills: [],
    parsedStructured: false,
  };
  if (!text) return out;

  const kvRegex = /(?:^|[\n|｜;；,，。\]】\s])(姓名|名字|名称|称呼|性别|年龄|身高|种族|血统|物种|身份|职业|定位|头衔|家庭|性格|穿着|服装|衣着|面容|容貌|身材|体型|体态|生理状态|心理状态|心里话)\s*[:：]\s*([^|｜\n【\[]+)/g;
  const extraFamily = [];
  let kvHits = 0;
  let m;
  const kvScanText = text.replace(/[【\[]([^】\]]{1,20})[】\]]/g, '\n');
  while ((m = kvRegex.exec(kvScanText)) !== null) {
    const key = m[1].trim();
    const val = m[2].trim().replace(/[。；;,，\s]+$/, '');
    if (!val) continue;
    kvHits++;
    if (key === '姓名' || key === '名字' || key === '名称' || key === '称呼') {
      const cleanN = val.split(/[（(]/)[0].trim();
      if (cleanN && cleanN.length <= 16 && !out.name) out.name = cleanN;
    } else if (key === '性别') {
      const g = normalizeGender(val.split(/[（(，,。]/)[0]);
      if (g) out.gender = g;
    } else if (key === '年龄' && !out.age && val.length <= 28) {
      out.age = val;
    } else if (key === '身高' && !out.height && val.length <= 24) {
      out.height = val;
    } else if ((key === '种族' || key === '血统' || key === '物种') && !out.race && val.length <= 36) {
      out.race = val;
    } else if ((key === '身份' || key === '职业' || key === '定位' || key === '头衔') && !out.title && val.length <= 40) {
      out.title = val;
    } else if (key === '家庭') {
      extraFamily.push(`家庭：${val}。`);
    } else if (key === '性格' && val.length > 1 && !out.personality) {
      out.personality = val;
    } else if ((key === '穿着' || key === '服装' || key === '衣着') && !out.outfit) {
      out.outfit = val;
    } else if ((key === '面容' || key === '容貌') && !out.body.face) {
      out.body.face = val;
    } else if ((key === '身材' || key === '体型' || key === '体态') && !out.body.physique) {
      out.body.physique = val;
    } else if (key === '生理状态' && !out.body.physiology) {
      out.body.physiology = val;
    } else if ((key === '心理状态' || key === '心里话') && !out.innerThoughts) {
      out.innerThoughts = val;
    }
  }

  const sections = [];
  const headerRe = /(?:【([^】]{1,22})】|(?:^|\n)#{1,4}\s+([^\n]{1,24})\n|(?:^|\n)\*\*([^*]{1,20})\*\*\s*[:：]?|(?:^|\n)\[([^\]]{2,20})\](?!\())/g;
  const marks = [];
  let hm;
  while ((hm = headerRe.exec(text)) !== null) {
    const title = (hm[1] || hm[2] || hm[3] || hm[4] || '').trim();
    if (title) marks.push({ title, start: hm.index, bodyStart: hm.index + hm[0].length });
  }
  for (let i = 0; i < marks.length; i++) {
    const end = i + 1 < marks.length ? marks[i + 1].start : text.length;
    const body = text.slice(marks[i].bodyStart, end).trim();
    if (body) sections.push({ title: marks[i].title, body });
  }

  if (sections.length >= 2 || kvHits >= 2) out.parsedStructured = true;

  const bgParts = [...extraFamily];
  const persParts = [];
  const faceParts = [];
  const phyParts = [];

  for (const sec of sections) {
    const t = sec.title;
    const b = sec.body.trim();
    if (!b) continue;
    if (/(基础|基本|个人)(信息|资料|档案|概况)/.test(t)) continue;
    if (/(外貌|容貌|长相|形象|外表|体貌)/.test(t)) { splitAppearanceSentences(b, faceParts, phyParts, out); continue; }
    if (/(身材|体型|体态|身体)/.test(t)) { if (!/(私密|性器)/.test(t)) phyParts.push(b); continue; }
    if (/(穿着|服装|衣着|穿搭|装束|服饰)/.test(t)) { out.outfit = out.outfit ? `${out.outfit}；${b}` : b; continue; }
    if (/(性格|底线|三观|脾气|处事|心理|习惯|喜好|偏好|特点)/.test(t)) { persParts.push(b); continue; }
    if (/(背景|经历|身世|生平|过去|过往|家庭|成长|故事|履历)/.test(t)) { bgParts.push(b); continue; }
    if (/(关系|人际|社交|羁绊|亲友)/.test(t)) { out.relationsSummary = out.relationsSummary ? `${out.relationsSummary}\n${b}` : b; continue; }
    if (/(武器|装备|兵器|护甲|防具|法宝)/.test(t)) { extractItemsFromText(b, out.equipment, '装备'); continue; }
    if (/(物品|背包|行囊|随身|道具)/.test(t)) { extractItemsFromText(b, out.items, '随身'); continue; }
    if (/(技能|能力|天赋|特长|专长|功法)/.test(t)) { extractItemsFromText(b, out.skills, '特长'); continue; }
    if (/(规则|注意|提示|文风|要求|指令|ooc|system|prompt)/i.test(t)) continue;
    bgParts.push(`【${t}】${b}`);
  }

  if (persParts.length) out.personality = persParts.join('\n');
  if (faceParts.length) out.body.face = out.body.face ? `${out.body.face} ${faceParts.join('')}` : faceParts.join('');
  if (phyParts.length) out.body.physique = out.body.physique ? `${out.body.physique} ${phyParts.join('')}` : phyParts.join('');
  if (bgParts.length) out.background = bgParts.join('\n');

  if (!out.gender) {
    if (/(?:^|[，,。\s])(?:性别为?|我是|是一名|一个)\s*(?:\d+岁)?\s*(?:普通|年轻|高大|矮小)?\s*男(?:性|生|子|孩|大学生|高中生|青年)/.test(text)) {
      out.gender = '男';
    } else if (/(?:^|[，,。\s])(?:性别为?|我是|是一名|一个)\s*(?:\d+岁)?\s*(?:普通|年轻|娇小|高挑)?\s*女(?:性|生|子|孩|大学生|高中生|青年)/.test(text)) {
      out.gender = '女';
    }
  }
  if (!out.age) {
    const am = text.match(/(\d{1,3})\s*岁(?:（[^）]{1,10}）|\([^)]{1,10}\))?/);
    if (am) out.age = am[0];
  }
  if (!out.height) {
    const hm2 = text.match(/(\d{3}(?:\.\d+)?)\s*(?:cm|厘米|公分)/i);
    if (hm2) out.height = `${hm2[1]}cm`;
  }

  if (!out.parsedStructured && !out.background && text.length <= 260 && !/(【|\[|规则|文风|prompt)/i.test(text)) {
    out.background = text;
  }

  return out;
}

function splitAppearanceSentences(block, faceParts, phyParts, out) {
  const sents = block.match(/[^。！？!\n]+[。！？!]?/g) || [block];
  for (const raw of sents) {
    const s = raw.trim();
    if (!s) continue;
    const bagMatch = s.match(/(?:随身)?(?:背包|包|口袋|兜)里?(?:永远|总是|常年|里面)?(?:装着|放着|带着|塞着|有)([^。！？!]+)/);
    if (bagMatch) {
      extractItemsFromText(bagMatch[1], out.items, '随身');
      continue;
    }
    const hasFace = /(五官|脸|面容|容貌|眉|眼|眸|瞳|鼻|唇|嘴|发|头发|婴儿肥|耳|酒窝|泪痣|雀斑|胡|下巴|长相|清秀|俊|美|眼窝)/.test(s);
    const hasPhy = /(身形|身材|体型|体态|肌肉|薄肌|腹肌|胸肌|娇小|高挑|纤细|修长|魁梧|微胖|精瘦|瘦|胖|肩|腰|臀|腿|手腕|虎口|旧疤|锁骨|骨架|锻炼)/.test(s);
    const hasOutfitOnly = /(?:常穿|身穿|穿着|戴着|习惯穿)/.test(s) && !hasFace && !hasPhy;
    if (hasOutfitOnly) out.outfit = out.outfit ? `${out.outfit}；${s}` : s;
    else if (hasPhy && !hasFace) phyParts.push(s);
    else if (hasFace) faceParts.push(s);
    else phyParts.push(s);
  }
}

function extractItemsFromText(str, targetArr, defaultTag = '随身') {
  const cleaned = String(str || '').replace(/[。！？!]+$/g, '').trim();
  if (!cleaned) return;
  const parts = cleaned.split(/[、,，;；\n]+|(?:以及|还有|和)(?=[\u4e00-\u9fa5a-zA-Z])/).map(x => x.trim()).filter(Boolean);
  const existing = new Set(targetArr.map(x => x.name));
  for (const rawItem of parts) {
    const nm = rawItem.replace(/^[\-*•·\d.)、\s]+/, '').trim();
    if (!nm || nm.length < 1 || nm.length > 24 || existing.has(nm)) continue;
    existing.add(nm);
    targetArr.push({ id: `it_p_${slugifyId(nm)}_${targetArr.length}`, name: nm, qty: 1, tag: defaultTag, desc: '提取自人设预设' });
  }
}

// =========================================================================
// 角色对象构造与预览演示数据
// =========================================================================

export function normalizeRelationType(raw) {
  const s = String(raw || '').trim();
  if (!s) return '其他';
  if (/强迫|强奸|胁迫|侵犯|被迫|霸占|凌辱|非自愿/.test(s)) return '强迫';
  if (/夫妻|配偶|老公|丈夫|老婆|妻子|道侣|婚配/.test(s)) return '夫妻';
  if (/情侣|恋人|男友|男朋友|女友|女朋友|未婚|爱人|对象/.test(s)) return '情侣';
  if (/炮友|床伴|情人|偷情|外遇|玩伴|一夜|肉体|包养|金主/.test(s)) return '炮友';
  return s.slice(0, 8);
}

function parseChineseInt(str) {
  const s = String(str || '').trim();
  if (!s || /[余多几数若约大概左右上下近半]/.test(s)) return null;
  const digits = { '零': 0, '〇': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
  if (/^[一二两三四五六七八九]$/.test(s)) return digits[s];
  if (s === '十') return 10;
  const m10 = s.match(/^([一二两三四五六七八九])?十([一二三四五六七八九])?$/);
  if (m10) {
    const tens = m10[1] ? digits[m10[1]] : 1;
    const ones = m10[2] ? digits[m10[2]] : 0;
    return tens * 10 + ones;
  }
  const m100 = s.match(/^([一二两三四五六七八九])百(?:([一二三四五六七八九])十)?(?:零?([一二三四五六七八九]))?$/);
  if (m100) {
    const h = digits[m100[1]] * 100;
    const t = m100[2] ? digits[m100[2]] * 10 : 0;
    const o = m100[3] ? digits[m100[3]] : 0;
    return h + t + o;
  }
  return null;
}

export function isExactCountStr(raw) {
  return /^[1-9]\d*次$/.test(String(raw ?? '').trim());
}

export function parseExactCountNumber(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const dm = s.match(/(\d+)/);
  if (dm) {
    const n = parseInt(dm[1], 10);
    return Number.isFinite(n) && n >= 1 ? n : null;
  }
  const cleanCn = s.replace(/次.*$/, '').replace(/^[共累计合计]+/, '').trim();
  const cn = parseChineseInt(cleanCn);
  return cn && cn >= 1 ? cn : null;
}

export function normalizeExactCount(raw) {
  const s = String(raw ?? '').trim();
  if (!s || /^(无|暂无|未知|未记录|none|null)$/i.test(s)) return '';
  const n = parseExactCountNumber(s);
  if (n !== null) return `${n}次`;
  return s;
}

export function createEmptyPrivatePartner(ov = {}) {
  return {
    id: ov.id || `pp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: String(ov.name || '').trim(),
    relationType: normalizeRelationType(ov.relationType || ov.relation || ''),
    physiology: String(ov.physiology || '').trim(),
    psychology: String(ov.psychology || '').trim(),
    count: normalizeExactCount(ov.count),
    firstTime: String(ov.firstTime || '').trim(),
    firstDesc: String(ov.firstDesc || '').trim(),
    lastTime: String(ov.lastTime || '').trim(),
    lastDesc: String(ov.lastDesc || '').trim(),
    abilityRoast: String(ov.abilityRoast || '').trim(),
  };
}

export function shouldShowImmoralMark(c, settings) {
  if (!c) return false;
  if (settings && settings.showImmoralMark === false) return false;
  // 主角档案专属区分与豁免：对象再多也绝不标「背德」
  if (c.isUser || c.id === 'user') return false;
  const partners = (c.privateProfile?.partners || []).filter(p => p && p.name && !/^(无|无对象|暂无)$/.test(p.name));
  return partners.length >= 2;
}

export function hasNtrGreenCorners() {
  return false;
}

const UNEQUIPPED_TAG_RE = /^(未穿戴|已卸下|未装备|收纳|收纳中|备用|衣柜|闲置|库存|未穿)$/;
const INNER_CLOTH_RE = /(贴身|内衣|文胸|胸罩|抹胸|裹胸|肚兜|内裤|平角|三角|丁字|四角|胖次|亵裤|真空|未穿内|bra|panties|briefs|boxers|underwear|lingerie)/i;
const INNER_TOP_RE = /(贴身内衣|文胸|胸罩|抹胸|裹胸|肚兜|运动内衣|贴身衬衣|贴身背心|汗衫|打底内衣|内衬衣|未穿内衣|bra|bustier|bralette)/i;
const INNER_BOT_RE = /(贴身内裤|内裤|平角|三角|丁字|四角|胖次|亵裤|安全裤|未穿内裤|panties|briefs|boxers|thong)/i;
const INNER_SET_RE = /(连体内衣|情趣连体|死库水|连体泳衣|bodysuit|teddy|swimsuit)/i;
const SOCK_CLOTH_RE = /(袜|丝袜|过膝|长筒|中筒|短袜|连裤袜|船袜|渔网|裸足|未穿袜|sock|stocking|tights)/i;
const SHOE_CLOTH_RE = /(鞋|靴|高跟|拖鞋|凉鞋|草鞋|木屐|赤脚|未穿鞋|shoe|boot|heel|sandal|slipper)/i;
const SLEEPWEAR_RE = /(睡裙|睡衣|睡袍|浴袍|居家连衣裙|居家裙|居家服|晨袍|寝衣|nightgown|pajama|robe)/i;

export const CLOTHING_SLOT_OPTIONS = [
  { id: 'auto',         label: '自动识别部位' },
  { id: 'outer',        label: '外套 / 披风' },
  { id: 'top',          label: '上衣' },
  { id: 'bottom',       label: '下装 / 裤裙' },
  { id: 'fullbody',     label: '连身 / 长裙 / 睡袍' },
  { id: 'apron',        label: '围裙' },
  { id: 'inner_top',    label: '贴身内衣' },
  { id: 'inner_bottom', label: '贴身内裤' },
  { id: 'inner_set',    label: '连体内衣' },
  { id: 'socks',        label: '袜类' },
  { id: 'shoes',        label: '鞋履' },
  { id: 'headwear',     label: '头饰 / 帽子' },
  { id: 'neckwear',     label: '颈饰 / 围巾' },
  { id: 'gloves',       label: '手套' },
  { id: 'accessory',    label: '饰品（可多件共存）' },
];

export const EQUIPMENT_SLOT_OPTIONS = [
  { id: 'auto',         label: '自动识别部位' },
  { id: 'weapon_2h',    label: '双手 / 双持套装武器（占满双手，不可双持）' },
  { id: 'weapon_1h',    label: '单手武器（可双持，最多 2 把）' },
  { id: 'offhand',      label: '副手 / 盾牌 / 手持工具（占 1 手）' },
  { id: 'ammo_hidden',  label: '暗器 / 弹药（不占手）' },
  { id: 'armor_body',   label: '身甲 / 护甲' },
  { id: 'armor_head',   label: '头盔 / 面甲' },
  { id: 'armor_wrist',  label: '护腕 / 护臂' },
  { id: 'armor_legs',   label: '护腿 / 护膝' },
  { id: 'armor_back',   label: '背具 / 箭袋 / 背篓' },
  { id: 'gear_misc',    label: '其他挂件（可共存）' },
];

const SLOT_LABELS = {
  outer: '外套',
  top: '上衣',
  bottom: '下装',
  fullbody: '连身',
  apron: '围裙',
  inner_top: '贴身内衣',
  inner_bottom: '贴身内裤',
  inner_set: '连体内衣',
  socks: '袜类',
  shoes: '鞋履',
  headwear: '头饰',
  neckwear: '颈饰',
  gloves: '手套',
  accessory: '饰品',
  weapon_2h: '双手武器',
  weapon_1h: '单手武器',
  offhand: '副手',
  ammo_hidden: '暗器',
  armor_body: '身甲',
  armor_head: '头盔',
  armor_wrist: '护腕',
  armor_legs: '护腿',
  armor_back: '背具',
  gear_misc: '配装',
};

export function getSlotLabel(slot) {
  return SLOT_LABELS[slot] || '';
}

export function inferItemSlot(it, cat = 'clothing') {
  if (!it || typeof it !== 'object') return cat === 'equipment' ? 'gear_misc' : 'accessory';
  const explicit = String(it.slot || '').trim();
  if (explicit && explicit !== 'auto' && SLOT_LABELS[explicit]) return explicit;

  const name = String(it.name || '').trim();
  const tag = String(it.tag || '').trim();
  const desc = String(it.desc || '').trim();
  const head = `${tag} ${name}`;
  const full = `${tag} ${name} ${desc}`;

  if (cat === 'clothing') {
    if (INNER_SET_RE.test(head)) return 'inner_set';
    if (INNER_BOT_RE.test(head)) return 'inner_bottom';
    if (INNER_TOP_RE.test(head)) return 'inner_top';
    if (/内衣|贴身/.test(tag) && !/裤/.test(name)) return 'inner_top';
    if (SOCK_CLOTH_RE.test(head) && !/靴|鞋|高跟/.test(name)) return 'socks';
    if (SHOE_CLOTH_RE.test(head)) return 'shoes';
    if (SOCK_CLOTH_RE.test(head)) return 'socks';
    if (/围裙|罩裙|apron/i.test(head)) return 'apron';
    if (/(手套|手甲|露指|glove|mitten)/i.test(head)) return 'gloves';
    if (/(头饰|帽子|礼帽|贝雷帽|草帽|兜帽|鸭舌帽|发冠|头纱|发箍|hat|cap|hood|crown)/i.test(head)) return 'headwear';
    if (/(颈饰|颈环|项圈|围巾|领带|领结|丝巾|披帛|choker|scarf|tie)/i.test(head)) return 'neckwear';
    if (/(耳环|耳钉|戒指|手链|手镯|脚链|胸针|发带|发夹|发簪|眼镜|墨镜|腰链|吊坠|项链|饰品|配饰|ring|earring|bracelet|brooch)/i.test(head) && !/(裙|衣|裤|衫|袍|外套|风衣|大衣|披肩|大氅)/.test(name)) {
      return 'accessory';
    }
    if (/(睡袍|浴袍|晨袍|连衣裙|连身|长裙|礼服|晚礼|旗袍|睡裙|居家裙|套裙|套装|和服|振袖|汉服|法袍|道袍|长袍|修女服|女仆装|制服裙|婚纱|连体|背带裤|背带裙|dress|gown|nightgown|kimono|robe)/i.test(head)) {
      return 'fullbody';
    }
    if (/(外套|风衣|大衣|夹克|开衫|披风|大氅|斗篷|披肩|西装|羽绒服|棉服|冲锋衣|马甲|坎肩|常服外套|外袍|罩袍|coat|jacket|cloak|cape|cardigan|shawl|blazer|hoodie)/i.test(head)) {
      return 'outer';
    }
    if (/(下装|裤|长裤|短裤|马裤|牛仔裤|西裤|运动裤|热裤|百褶裙|半身裙|短裙|迷你裙|包臀裙|伞裙|a字裙|裙裤|pants|trousers|shorts|jeans|skirt)/i.test(head)) {
      return 'bottom';
    }
    if (/(上衣|衬衫|衬衣|毛衣|针织|卫衣|t恤|短袖|长袖|背心|吊带|罩衫|短衫|小衫|露脐|抹胸上衣|水手服上衣|shirt|blouse|sweater|top|tee)/i.test(head)) {
      return 'top';
    }
    if (/睡衣|居家服|寝衣/i.test(head)) return 'fullbody';
    return 'accessory';
  }

  // equipment（武器装备）
  if (/(暗器|弹药|银针|毒针|飞刀|飞镖|手里剑|苦无|箭矢|弩箭|子弹|弹匣|投掷|袖箭|shuriken|needle|arrow|ammo)/i.test(head)) {
    return 'ammo_hidden';
  }
  if (/(护腕|护臂|臂铠|臂甲|手甲|护手|腕甲|bracer|gauntlet|vambrace)/i.test(head)) {
    return 'armor_wrist';
  }
  if (/(头盔|钢盔|战盔|面甲|面具|护额|helmet|helm|visor)/i.test(head)) {
    return 'armor_head';
  }
  if (/(护腿|腿甲|护膝|胫甲|战裙甲|greave|legguard)/i.test(head)) {
    return 'armor_legs';
  }
  if (/(背具|背篓|箭袋|战术背包|剑匣|剑鞘包|翼装|背包|quiver|backpack|basket)/i.test(head)) {
    return 'armor_back';
  }
  if (/(铠甲|护甲|防具|半身甲|全身甲|板甲|锁子甲|皮甲|软甲|胸甲|战甲|重甲|轻甲|防弹衣|护胸|内甲|armor|cuirass|plate|mail)/i.test(head)) {
    return 'armor_body';
  }
  if (/(盾|圆盾|塔盾|鸢盾|方盾|副手|望远镜|提灯|火把|罗盘|星盘|法典|魔导书|盾牌|shield|buckler|offhand|lantern|spyglass)/i.test(head)) {
    return 'offhand';
  }
  // 成对 / 自带双持套装武器（本身即占满双手，严禁再与其他武器双持）
  const PAIRED_DUAL_RE = /(双持武器|双持套装|成对武器|双刀|双剑|双刃|双匕|双短刃|双枪|双斧|双锤|双镰|双钩|双戟|双鞭|双拐|双节棍|双环|双刺|对剑|对刀|对匕|鸳鸯刀|鸳鸯剑|子母刃|twin.?blade|twin.?dagger|dual.?blade|dual.?sword|dual.?wield)/i;
  if (PAIRED_DUAL_RE.test(head)) {
    return 'weapon_2h';
  }
  // 清洗 desc 中描述“替换/卸下/互斥/不占双手”的说明子句，避免单手武器被误判为双手
  const cleanDescFor2h = desc.replace(/(?:自动)?(?:卸下|替换|互斥|不占)[^，,。；;！!]*/g, '');
  const fullFor2h = `${head} ${cleanDescFor2h}`;
  // 双手武器判定（占满双手，不可双持）
  const TWO_HAND_RE = /(双手|重型|大剑|巨剑|重剑|阔剑|双手剑|巨斧|双手斧|长柄斧|长枪|长矛|骑枪|长戟|画戟|长弓|大弓|反曲弓|复合弓|重弩|步枪|霰弹枪|狙击枪|冲锋枪|机枪|火铳|长法杖|双手杖|长杖|重锤|双手锤|大镰|薙刀|陌刀|斩马刀|greatsword|claymore|halberd|spear|lance|longbow|rifle|shotgun|two.?hand)/i;
  const EXPLICIT_1H_RE = /(单手|短匕|匕首|短杖|短剑|小弯镰|手斧|袖剑|配剑)/;
  if (TWO_HAND_RE.test(head)) {
    return 'weapon_2h';
  }
  if (TWO_HAND_RE.test(fullFor2h) && !EXPLICIT_1H_RE.test(head)) {
    return 'weapon_2h';
  }
  if (/(武器|兵器|剑|刀|刃|匕|斧|锤|鞭|杖|棒|棍|枪|弩|弓|镰|爪|刺|矛|戟|铳|扇|sword|dagger|axe|mace|hammer|wand|staff|pistol|revolver|sickle|whip|blade|weapon)/i.test(head)) {
    return 'weapon_1h';
  }
  return 'gear_misc';
}

export function isPairedDualWeapon(it) {
  if (!it || typeof it !== 'object') return false;
  const head = `${it.tag || ''} ${it.name || ''}`;
  return /(双持|成对|双刀|双剑|双刃|双匕|双短刃|双枪|双斧|双锤|双镰|双钩|双戟|双鞭|双拐|双节棍|双环|双刺|对剑|对刀|对匕|鸳鸯刀|鸳鸯剑|子母刃|twin|dual)/i.test(head);
}

export function getItemHandCost(it, cat = 'equipment') {
  if (cat !== 'equipment' || !it) return 0;
  const sl = inferItemSlot(it, 'equipment');
  if (sl === 'weapon_2h') return 2;
  if (sl === 'weapon_1h' || sl === 'offhand') return 1;
  return 0;
}

export function getHandSlotSummary(equipList = []) {
  const list = Array.isArray(equipList) ? equipList : [];
  const twoH = [];
  const oneH = [];
  const off = [];
  list.forEach((it, idx) => {
    if (!it || !isItemEquipped(it)) return;
    const sl = inferItemSlot(it, 'equipment');
    const entry = { item: it, idx, order: Number(it.equippedAt) || 0 };
    if (sl === 'weapon_2h') twoH.push(entry);
    else if (sl === 'weapon_1h') oneH.push(entry);
    else if (sl === 'offhand') off.push(entry);
  });
  oneH.sort((a, b) => (a.order - b.order) || (a.idx - b.idx));
  const used = Math.min(2, twoH.length * 2 + oneH.length + off.length);
  let mode = 'empty';
  let label = '手部 0/2（空手）';
  if (twoH.length) {
    mode = 'two_hand';
    label = isPairedDualWeapon(twoH[0].item) ? '手部 2/2（双持武器 · 不可再双持）' : '手部 2/2（双手武器）';
  } else if (oneH.length >= 2) {
    mode = 'dual_1h';
    label = '手部 2/2（双持单手）';
  } else if (oneH.length === 1 && off.length === 1) {
    mode = 'main_off';
    label = '手部 2/2（主手 + 副手）';
  } else if (oneH.length === 1) {
    mode = 'single_1h';
    label = '手部 1/2（可再双持 1 把单手或配副手）';
  } else if (off.length === 1) {
    mode = 'off_only';
    label = '手部 1/2（副手）';
  }
  return { used, max: 2, mode, label, twoH, oneH, off };
}

export function doSlotsConflict(slotA, slotB, cat = 'clothing', itemA = null, itemB = null) {
  if (!slotA || !slotB) return false;
  if (cat === 'clothing') {
    if (slotA === 'accessory' || slotB === 'accessory') return false;
    if (slotA === slotB) return true;
    const pair = new Set([slotA, slotB]);
    // 连身/长裙/睡裙/睡袍 与 上衣、下装 互斥
    if (pair.has('fullbody') && (pair.has('top') || pair.has('bottom'))) return true;
    // 连体内衣 与 贴身内衣、贴身内裤 互斥
    if (pair.has('inner_set') && (pair.has('inner_top') || pair.has('inner_bottom'))) return true;
    // 换上睡裙/居家连衣裙/睡袍时，自动卸下围裙
    const aSleep = itemA && SLEEPWEAR_RE.test(`${itemA.tag || ''} ${itemA.name || ''}`);
    const bSleep = itemB && SLEEPWEAR_RE.test(`${itemB.tag || ''} ${itemB.name || ''}`);
    if ((aSleep && slotB === 'apron') || (bSleep && slotA === 'apron')) return true;
    return false;
  }

  // equipment（武器装备）：允许 2 把 weapon_1h 双持；weapon_2h（双手/双持套装）与任何手持物互斥
  if (slotA === 'gear_misc' || slotB === 'gear_misc') return false;
  if (slotA === 'weapon_1h' && slotB === 'weapon_1h') return false;
  if (slotA === slotB) return true;
  const pair = new Set([slotA, slotB]);
  if (pair.has('weapon_2h') && (pair.has('weapon_1h') || pair.has('offhand'))) return true;
  return false;
}

export function findConflictingEquippedItems(list, targetItem, cat = 'clothing', skipIdx = -1) {
  if (!Array.isArray(list) || !targetItem) return [];
  const tSlot = inferItemSlot(targetItem, cat);

  // 武器装备的手部槽位按 2 只手容量精确计算（确保提示与实际替换 100% 一致）
  if (cat === 'equipment' && (tSlot === 'weapon_1h' || tSlot === 'weapon_2h' || tSlot === 'offhand')) {
    const equipped2H = [];
    const equipped1H = [];
    const equippedOff = [];
    list.forEach((other, idx) => {
      if (idx === skipIdx || other === targetItem || !other || !isItemEquipped(other)) return;
      const oSlot = inferItemSlot(other, 'equipment');
      const entry = { item: other, idx, slot: oSlot, order: Number(other.equippedAt) || 0 };
      if (oSlot === 'weapon_2h') equipped2H.push(entry);
      else if (oSlot === 'weapon_1h') equipped1H.push(entry);
      else if (oSlot === 'offhand') equippedOff.push(entry);
    });
    // 按装备先后排序（最早在前、最晚在后）
    equipped1H.sort((a, b) => (a.order - b.order) || (a.idx - b.idx));
    equippedOff.sort((a, b) => (a.order - b.order) || (a.idx - b.idx));

    if (tSlot === 'weapon_2h') {
      // 双手 / 成对双持武器占满双手，不可双持：卸下全部双手、单手与副手
      return [...equipped2H, ...equipped1H, ...equippedOff];
    }
    if (tSlot === 'weapon_1h') {
      const conflicts = [...equipped2H];
      if (equipped1H.length >= 2) {
        // 已双持 2 把单手武器：替换最早装备的，始终保留最多 2 把（若有异常副手也一并卸下）
        const dropCount = equipped1H.length - 1;
        conflicts.push(...equipped1H.slice(0, dropCount));
        conflicts.push(...equippedOff);
      } else if (equipped1H.length === 1 && equippedOff.length >= 1) {
        // 已持「1 单手 + 1 副手」：卸下副手，切换为双持 2 把单手武器
        conflicts.push(...equippedOff);
      }
      // 若仅持 0~1 把单手且无副手，直接双持/装备，conflicts 为空（仅含可能存在的 2H）
      return conflicts;
    }
    if (tSlot === 'offhand') {
      const conflicts = [...equipped2H, ...equippedOff];
      if (equipped1H.length >= 2) {
        // 已双持 2 把单手武器：保留主手（最早装备），卸下副手位（较晚装备）的单手武器
        conflicts.push(...equipped1H.slice(1));
      }
      return conflicts;
    }
  }

  const conflicts = [];
  list.forEach((other, idx) => {
    if (idx === skipIdx || other === targetItem || !other || !isItemEquipped(other)) return;
    const oSlot = inferItemSlot(other, cat);
    if (doSlotsConflict(tSlot, oSlot, cat, targetItem, other)) {
      conflicts.push({ item: other, idx, slot: oSlot });
    }
  });
  return conflicts;
}

let _cgEquipSeq = 1;
function nextEquipStamp() {
  return Date.now() * 100 + (_cgEquipSeq++ % 100);
}

export function enforceEquipExclusivity(list, cat = 'clothing', preferIdx = -1) {
  if (!Array.isArray(list)) return [];
  const removed = [];
  const unequipItem = (it) => {
    it.equipped = false;
    delete it.equippedAt;
    if (String(it.tag || '').trim() === '穿戴中') it.tag = '';
    removed.push(it.name);
  };

  if (preferIdx >= 0 && list[preferIdx] && isItemEquipped(list[preferIdx])) {
    const conflicts = findConflictingEquippedItems(list, list[preferIdx], cat, preferIdx);
    for (const cf of conflicts) unequipItem(cf.item);
    return removed;
  }

  // 全局去重：保留前面已穿戴的合法条目，武器装备允许最多 2 把单手武器（或 1 单手 + 1 副手），双手/成对独占双手
  const active = [];
  let handsUsed = 0;
  let has2H = false;
  let count1H = 0;
  let countOff = 0;

  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (!it || !isItemEquipped(it)) continue;
    const sl = inferItemSlot(it, cat);
    if (cat === 'equipment' && (sl === 'weapon_2h' || sl === 'weapon_1h' || sl === 'offhand')) {
      let ok = true;
      if (sl === 'weapon_2h') {
        if (handsUsed > 0 || has2H) ok = false;
        else { has2H = true; handsUsed = 2; }
      } else if (sl === 'weapon_1h') {
        if (has2H || handsUsed + 1 > 2 || count1H >= 2) ok = false;
        else { count1H++; handsUsed += 1; }
      } else if (sl === 'offhand') {
        if (has2H || countOff >= 1 || handsUsed + 1 > 2) ok = false;
        else { countOff++; handsUsed += 1; }
      }
      if (!ok) unequipItem(it);
      else active.push({ item: it, slot: sl });
      continue;
    }
    const hasConflict = active.some(a => doSlotsConflict(sl, a.slot, cat, it, a.item));
    if (hasConflict) unequipItem(it);
    else active.push({ item: it, slot: sl });
  }
  return removed;
}

export function toggleItemEquippedWithSlots(c, cat, idx) {
  const list = c?.inventory?.[cat];
  if (!Array.isArray(list) || !list[idx]) return { ok: false, equipped: false, replaced: [] };
  const item = list[idx];
  const nextEq = !isItemEquipped(item);
  item.equipped = nextEq;
  let replaced = [];
  if (nextEq) {
    item.equippedAt = nextEquipStamp();
    replaced = enforceEquipExclusivity(list, cat, idx);
  } else {
    delete item.equippedAt;
    if (String(item.tag || '').trim() === '穿戴中') item.tag = '';
  }
  return { ok: true, item, equipped: nextEq, replaced };
}

export function isItemEquipped(it) {
  if (!it || typeof it !== 'object') return false;
  if (typeof it.equipped === 'boolean') return it.equipped;
  return !UNEQUIPPED_TAG_RE.test(String(it.tag || '').trim());
}

function normalizeEquipBucket(list, cat = 'clothing') {
  if (!Array.isArray(list)) return [];
  const out = list.map(it => {
    if (!it || typeof it !== 'object') return it;
    const eq = isItemEquipped(it);
    let tag = String(it.tag || '').trim();
    if (tag === '穿戴中' && !eq) tag = '';
    return { ...it, tag, equipped: eq };
  });
  enforceEquipExclusivity(out, cat);
  return out;
}

// 从 desc 提取简短修饰短语，让段落描写更有质感（避免生硬截断）
function pickDescSnippet(desc, maxLen = 18) {
  const raw = String(desc || '').trim();
  if (!raw) return '';
  const segs = raw.split(/[，,。；;！!]/).map(s => s.trim()).filter(Boolean);
  for (const seg of segs) {
    if (seg.length >= 4 && seg.length <= maxLen && !/^(目前|留在|收在|叠放|挂在|备用|提取自)/.test(seg)) {
      return seg;
    }
  }
  return '';
}

function fmtWithHint(it, includeDesc = true) {
  if (!it) return '';
  const nm = String(it.name || '').trim();
  if (!includeDesc) return nm;
  const sn = pickDescSnippet(it.desc, 14);
  if (!sn || sn.includes(nm) || nm.includes(sn)) return nm;
  // 若短语自带“的”字或适合做定语则前置，否则后置简述
  if (/^(及膝|端庄|贴身|轻薄|微透|厚实|蓬松|柔软|简约|纯棉|细棉|高腰|低跟|硬牛皮|精钢|秘银|法式|八厘米|白银|锋利|暖杏|深炭|耐走)/.test(sn)) {
    return `${sn.replace(/的$/, '')}的${nm}`;
  }
  return `${nm}（${sn}）`;
}

function hashTextSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function groupWornState(c) {
  const inv = c?.inventory || {};
  const wornCloth = (inv.clothing || []).filter(isItemEquipped);
  const wornEquip = (inv.equipment || []).filter(isItemEquipped);
  const g = {
    outer: [], top: [], bottom: [], fullbody: [], apron: [],
    inner_top: [], inner_bottom: [], inner_set: [],
    socks: [], shoes: [], headwear: [], neckwear: [], gloves: [], accessory: [],
    weapon_2h: [], weapon_1h: [], offhand: [], ammo_hidden: [],
    armor_body: [], armor_head: [], armor_wrist: [], armor_legs: [], armor_back: [], gear_misc: [],
    wornCloth, wornEquip,
  };
  for (const it of wornCloth) {
    const sl = inferItemSlot(it, 'clothing');
    if (g[sl]) g[sl].push(it);
    else g.accessory.push(it);
  }
  for (const it of wornEquip) {
    const sl = inferItemSlot(it, 'equipment');
    if (g[sl]) g[sl].push(it);
    else g.gear_misc.push(it);
  }
  if (g.weapon_1h.length > 1) {
    g.weapon_1h.sort((a, b) => (Number(a.equippedAt) || 0) - (Number(b.equippedAt) || 0));
  }
  g.hasSurface = !!(g.outer.length || g.top.length || g.bottom.length || g.fullbody.length || g.apron.length);
  g.innerAll = [...g.inner_set, ...g.inner_top, ...g.inner_bottom];
  g.weaponsAll = [...g.weapon_2h, ...g.weapon_1h];
  g.armorAll = [...g.armor_body, ...g.armor_head, ...g.armor_wrist, ...g.armor_legs, ...g.armor_back];
  g.isSleep = [...g.fullbody, ...g.outer, ...g.top].some(x => SLEEPWEAR_RE.test(`${x.tag || ''} ${x.name || ''}`));
  return g;
}

// 生成自然流畅的一段话描写当前着装（支持多套叙事句式 variant 轮换，绝非干巴巴的顿号名称清单）
export function composeOutfitProse(c, { variant = null, avoidText = '' } = {}) {
  if (!c) return '';
  const inv = c.inventory || {};
  const clothAll = Array.isArray(inv.clothing) ? inv.clothing : [];
  const equipAll = Array.isArray(inv.equipment) ? inv.equipment : [];
  if (!clothAll.length && !equipAll.length) return String(c.outfit || '').trim();

  const st = groupWornState(c);
  const pron = c.gender === '男' ? '他' : c.gender === '女' ? '她' : (c.name || '其');
  const nm = c.name || pron;

  const buildVariant = (vIdx) => {
    const rich = vIdx % 2 === 0;
    const f = (arr, useRich = rich) => arr.map(x => fmtWithHint(x, useRich)).join('与');
    const fn = (arr) => arr.map(x => x.name).join('与');
    const sents = [];

    // 1. 主体衣着层次
    if (!st.wornCloth.length) {
      const nudeLines = [
        `${pron}此刻褪去了身上全部衣物，未着寸缕，全身肌肤毫无遮掩地展露在外。`,
        `${nm}当前身上未穿戴任何服饰与鞋袜，处于完全赤裸的状态。`,
        `此刻${pron}一身衣物皆已卸下，不着片缕，仅以原本的身姿示人。`,
      ];
      sents.push(nudeLines[vIdx % nudeLines.length]);
    } else if (!st.hasSurface && st.innerAll.length) {
      const innerStr = f(st.innerAll, true);
      const lines = [
        `${pron}卸去了全部外装，此刻仅着${innerStr}，贴身布料勾勒出清晰的身形轮廓。`,
        `外衣与裤裙均未穿戴，${nm}只留了${innerStr}护身，显得格外轻薄私密。`,
        `${pron}身上未披外衫，单穿着${innerStr}，大部分肌肤都露在空气之中。`,
      ];
      sents.push(lines[vIdx % lines.length]);
    } else if (st.hasSurface) {
      const pieces = [];
      if (st.fullbody.length) {
        if (st.outer.length) {
          pieces.push(vIdx === 1
            ? `${nm}身着${f(st.fullbody)}，外头披了一件${fn(st.outer)}`
            : `${pron}外罩${f(st.outer)}，内里穿着一袭${f(st.fullbody, vIdx !== 2)}`);
        } else {
          pieces.push(vIdx === 1
            ? `${nm}单穿一袭${f(st.fullbody)}，线条利落而完整`
            : `${pron}身着${f(st.fullbody)}`);
        }
        if (st.apron.length) pieces.push(`腰间系着${fn(st.apron)}`);
      } else {
        if (st.outer.length && st.top.length) {
          pieces.push(vIdx === 1
            ? `${nm}上身以${fn(st.top)}打底，外搭${f(st.outer)}`
            : `${pron}外罩${f(st.outer)}，内搭${f(st.top, vIdx === 0)}`);
        } else if (st.outer.length) {
          const underTop = st.inner_top.length ? `，内里贴身穿着${fn(st.inner_top)}` : '，内侧未套上衣';
          pieces.push(`${pron}身披${f(st.outer)}${underTop}`);
        } else if (st.top.length) {
          pieces.push(`${pron}上身穿着${f(st.top)}`);
        }
        if (st.apron.length) pieces.push(`身前系着${f(st.apron, vIdx === 2)}`);
        if (st.bottom.length) {
          pieces.push(`下身搭配${f(st.bottom, vIdx !== 1)}`);
        } else {
          pieces.push('下身未穿外裤或裙装');
        }
      }
      const extras = [...st.headwear, ...st.neckwear, ...st.gloves, ...st.accessory];
      if (extras.length) pieces.push(`并点缀着${fn(extras)}`);
      sents.push(pieces.join('，') + '。');
    }

    // 2. 鞋袜描写（仅在非全裸时单独展开）
    if (st.wornCloth.length) {
      if (st.socks.length && st.shoes.length) {
        const footLines = [
          `腿足间穿着${f(st.socks, vIdx !== 1)}，脚踏${f(st.shoes, vIdx === 0)}。`,
          `脚上套着${fn(st.socks)}，外配${f(st.shoes, true)}，行止稳当。`,
          `足下以${f(st.socks, true)}衬底，蹬着一双${fn(st.shoes)}。`,
        ];
        sents.push(footLines[vIdx % footLines.length]);
      } else if (st.socks.length && !st.shoes.length) {
        sents.push(`双脚未穿鞋履，只套着${f(st.socks, true)}轻踏地面。`);
      } else if (!st.socks.length && st.shoes.length) {
        sents.push(`未着袜子，以裸足直接穿着${f(st.shoes, true)}。`);
      } else if (st.hasSurface || st.innerAll.length) {
        sents.push(`双足未着鞋袜，赤脚露在外头。`);
      }
    }

    // 3. 贴身衣物层（当有外装时补充）
    if (st.hasSurface) {
      const innerForLine = (!st.top.length && !st.fullbody.length && st.outer.length)
        ? [...st.inner_set, ...st.inner_bottom]
        : st.innerAll;
      if (innerForLine.length) {
        const innerLines = [
          `衣物之下贴身穿着${f(innerForLine, vIdx === 2)}。`,
          `内层贴身搭配着${fn(innerForLine)}，隐没于外装之下。`,
          `贴身内衬选用${f(innerForLine, true)}。`,
        ];
        sents.push(innerLines[vIdx % innerLines.length]);
      } else if (!st.innerAll.length) {
        sents.push(`外装之内未穿任何贴身内衣裤，处于真空状态。`);
      }
    }

    // 4. 武器与护具装备
    if (st.wornEquip.length) {
      const eqParts = [];
      if (st.armor_body.length) eqParts.push(`身上披挂着${f(st.armor_body, vIdx !== 2)}`);
      const subArmor = [...st.armor_head, ...st.armor_wrist, ...st.armor_legs, ...st.armor_back];
      if (subArmor.length) eqParts.push(`配戴${fn(subArmor)}`);
      if (st.weapon_2h.length) {
        const w2 = st.weapon_2h[0];
        eqParts.push(isPairedDualWeapon(w2) ? `双手成对执持${f(st.weapon_2h, true)}` : `双手执持${f(st.weapon_2h, true)}`);
      } else if (st.weapon_1h.length >= 2) {
        const [mh, oh] = st.weapon_1h;
        eqParts.push(vIdx === 1
          ? `左右手双持${mh.name}与${oh.name}`
          : `主手握着${fmtWithHint(mh, vIdx === 0)}、副手双持着${oh.name}`);
      } else if (st.weapon_1h.length && st.offhand.length) {
        eqParts.push(`主手握着${fn(st.weapon_1h)}、副手携带着${fn(st.offhand)}`);
      } else if (st.weapon_1h.length) {
        eqParts.push(`随身装备着${f(st.weapon_1h, vIdx === 0)}`);
      }
      else if (st.offhand.length) eqParts.push(`手边携有${f(st.offhand, true)}`);
      if (st.ammo_hidden.length) eqParts.push(`暗处藏有${fn(st.ammo_hidden)}`);
      if (st.gear_misc.length) eqParts.push(`并附带${fn(st.gear_misc)}`);
      sents.push(eqParts.join('，') + '。');
    } else if ((inv.equipment || []).length > 0 && st.wornCloth.length) {
      sents.push(vIdx % 2 === 0 ? `身侧未佩戴武器或护具，显得轻便松弛。` : `随身装备均已卸下收起，此刻为轻装状态。`);
    }

    return sents.join('');
  };

  if (typeof variant === 'number') return buildVariant(Math.abs(variant) % 3);
  const candidates = [buildVariant(0), buildVariant(1), buildVariant(2)];
  const baseIdx = hashTextSeed(`${c.id || ''}:${c.name || ''}:${st.wornCloth.length}:${st.wornEquip.length}`) % 3;
  if (avoidText) {
    for (let step = 1; step <= 3; step++) {
      const cand = candidates[(baseIdx + step) % 3];
      if (cand !== avoidText) return cand;
    }
  }
  return candidates[baseIdx];
}

export function composeOutfitOverview(c, opts = {}) {
  return composeOutfitProse(c, opts);
}

// 12 套差异化性格声线识别（结合 personality / title / background / name / hash）
function detectVoiceArchetype(c) {
  const nm = String(c?.name || '').trim();
  const pers = String(c?.personality || '');
  const meta = `${pers} ${c?.title || ''} ${c?.background || ''}`;

  const rules = [
    ['tsundere_cool', /(傲娇|嘴硬|外冷内热|口是心非|笨拙.*感情|别扭|冷面心软|清冷)/g, 3],
    ['flirt_sultry',  /(慵懒|魅惑|明艳|游刃有余|逗人|风情|妩媚|撩|妖娆|微醺|嘴毒.*逗)/g, 3],
    ['knight_strict', /(铁面|严苛|荣誉|骑士|军纪|刚正|肃穆|教条|守卫|誓约|一丝不苟)/g, 3],
    ['cheerful_cute', /(元气|迷糊|甜食|热心|软萌|天真|活泼|开朗|开心果|爱笑|呆萌)/g, 3],
    ['calm_scholar',  /(沉静|理智|冷静|洞察|学者|书记官|稳重|克制|谨慎|谋略|档案)/g, 2.6],
    ['shy_timid',     /(胆小|内向|羞怯|怯生|社恐|容易脸红|害羞|怕生|小心翼翼)/g, 3],
    ['wild_bold',     /(豪爽|洒脱|叛逆|暴躁|张扬|直率|热血|狂气|不羁|爽朗|火爆)/g, 3],
    ['noble_proud',   /(高傲|优雅|贵族|大小姐|少爷|矜贵|傲慢|礼仪|挑剔|华贵|伯爵|王室)/g, 2.8],
    ['dark_yandere',  /(阴郁|病娇|偏执|腹黑|危险|冷血|诡谲|阴暗|疯狂|扭曲|占有欲)/g, 3],
    ['lazy_slacker',  /(懒散|随性|咸鱼|佛系|摆烂|漫不经心|怕麻烦|散漫|嗜睡)/g, 3],
    ['gentle_warm',   /(温柔|体贴|包容|知性|贤惠|端庄|温和|慈爱|善解人意|大姐姐)/g, 2.5],
    ['stoic_rough',   /(务实|寡言|沧桑|警惕|孤僻|冷峻|雇佣兵|猎人|杀手|冷酷|沉默)/g, 2.4],
  ];

  let bestId = '';
  let bestScore = 0;
  for (const [id, re, weight] of rules) {
    const pHits = (pers.match(re) || []).length * weight * 1.4;
    const mHits = (meta.match(re) || []).length * weight * 0.6;
    const score = pHits + mHits;
    if (score > bestScore) { bestScore = score; bestId = id; }
  }
  if (bestId) return bestId;

  // 若角色暂无性格描述，按 ID/姓名哈希稳定分配不同声线，避免两个角色撞句！
  const fallbackPool = ['calm_scholar', 'gentle_warm', 'lazy_slacker', 'wild_bold', 'stoic_rough', 'noble_proud', 'shy_timid'];
  return fallbackPool[hashTextSeed(`${c?.id || ''}:${nm}`) % fallbackPool.length];
}

export function buildLocalOutfitComment(c, { avoidText = '', otherComments = [], forceRotate = false } = {}) {
  if (!c) return '';
  const st = groupWornState(c);
  const arch = detectVoiceArchetype(c);
  const usedSet = new Set((otherComments || []).map(x => String(x || '').trim()).filter(Boolean));
  if (avoidText) usedSet.add(String(avoidText).trim());

  const mainPiece = st.fullbody[0]?.name || st.outer[0]?.name || st.top[0]?.name || st.bottom[0]?.name || '这身衣服';
  const topOrOuter = st.outer[0]?.name || st.top[0]?.name || st.fullbody[0]?.name || '外衣';
  const innerOne = st.innerAll[0]?.name || '贴身衣物';
  const sockOne = st.socks[0]?.name || '袜子';
  const shoeOne = st.shoes[0]?.name || '鞋子';
  const weapOne = st.weapon_2h[0]?.name || st.weapon_1h[0]?.name || '';
  const offOne = st.weapon_1h[1]?.name || st.offhand[0]?.name || '';
  const armorOne = st.armor_body[0]?.name || '';
  const isHeavy2H = st.weapon_2h.length > 0;
  const hasRabbit = /兔|垂耳/.test(`${c.race || ''} ${c.appearance || ''}`);
  const missingBraOnly = c.gender === '女' && st.hasSurface && !st.inner_set.length && !st.inner_top.length && st.inner_bottom.length > 0;
  const missingPantyOnly = st.hasSurface && !st.inner_set.length && !st.inner_bottom.length && st.inner_top.length > 0;

  // 判定当前着装状态
  let state = 'full_dressed';
  if (!st.wornCloth.length) state = 'nude';
  else if (!st.hasSurface && st.innerAll.length) state = 'underwear_only';
  else if (st.isSleep) state = 'sleepwear';
  else if (st.hasSurface && !st.innerAll.length) state = 'commando';
  else if (missingBraOnly) state = 'no_bra';
  else if (missingPantyOnly) state = 'no_panty';
  else if (!st.bottom.length && !st.fullbody.length && (st.top.length || st.outer.length)) state = 'no_bottom';
  else if (!st.shoes.length && !st.socks.length) state = 'barefoot';
  else if (!st.shoes.length && st.socks.length) state = 'socks_only';
  else if (st.shoes.length && !st.socks.length) state = 'shoes_no_socks';
  else if (isHeavy2H) state = 'armed_2h';
  else if (weapOne && offOne) state = 'armed_dual';
  else if (!st.wornEquip.length && (c.inventory?.equipment || []).length > 0) state = 'unarmed_light';

  const banks = {
    tsundere_cool: {
      nude: [
        '喂、你把衣服全卸下来干什么？！……快把视线移开，披肩还我！',
        '别、别盯着看啊！就算是室内也不能这样一件不留……真是的，耳尖都烧起来了。',
        '哼，谁允许你胡乱收走全部衣物的？再不拿回来我可真要念霜辉屏障了！',
      ],
      underwear_only: [
        `只穿着${innerOne}也太让人难为情了……你到底还要看多久啊！`,
        `明明只剩${innerOne}了还凑这么近，……好歹把外衣先递给我吧。`,
        `这副只穿${innerOne}的样子绝不能被第四个人看见，门锁好了没有？`,
      ],
      sleepwear: [
        `${mainPiece}本来就是睡觉才穿的……布料这么薄，别趁机靠过来。`,
        `换上${mainPiece}确实轻松些，但你那是什么眼神？不许笑！`,
        `都这么晚了才换${mainPiece}，……我可不是特意穿给你看的。`,
      ],
      commando: [
        `里、里面什么贴身衣物都没穿，${mainPiece}直接磨着皮肤怪怪的……千万别让人发现！`,
        `居然把内衣内裤全收走了，走一步都提心吊胆的……你绝对是故意的吧！`,
        `一阵风吹过简直要僵住了，赶紧把贴身衣物还给我啦！`,
      ],
      no_bra: [
        `没穿文胸直接套${topOrOuter}……胸口凉飕飕的，别乱瞄！`,
        `少了一件贴身内衣总觉得站不直腰，走路都不敢迈大步了……`,
      ],
      no_panty: [
        `下、下面空落落的……穿${mainPiece}连弯腰都不敢，太羞耻了！`,
        `谁把内裤卸掉了啊？！这种状态根本没法专心看星盘！`,
      ],
      no_bottom: [
        `只穿${topOrOuter}却没穿下装算什么搭配啊！……别盯着腿看！`,
        `下摆差点遮不住了，快把裙子或裤子给我穿回去！`,
      ],
      barefoot: [
        `地板好凉……脚尖都忍不住缩起来了，怎么连袜子和鞋都卸了？`,
        `光着脚踩在地上真不自在，……别一直看我的脚啊！`,
      ],
      socks_only: [
        `只穿着${sockOne}踩在地上有点滑……别趁机盯着脚踝看。`,
        `脱掉鞋子单留${sockOne}倒是不累脚，但总觉得像偷懒一样。`,
      ],
      shoes_no_socks: [
        `没穿袜子直接蹬进${shoeOne}有点硌脚，还是配双袜子更习惯。`,
        `光脚穿${shoeOne}脚踝冷冰冰的，出门前记得把袜子找回来。`,
      ],
      armed_2h: [
        `双手握着${weapOne}虽然施法增幅惊人，但另一只手连翻笔记都没空了。`,
        `${weapOne}分量不轻，看来接下来是打算认真应付硬仗了。`,
      ],
      armed_dual: [
        `一手${weapOne}一手${offOne}，攻守倒是周全，就是稍微有点显眼。`,
        `同时拿着${weapOne}和${offOne}，仪式感快赶上正式巡查了。`,
      ],
      unarmed_light: [
        `卸下装备单穿${mainPiece}确实轻巧多了……不过真遇到麻烦你得挡在前面。`,
        `手边没带装备总觉得空空的，算了，反正现在还算安全。`,
      ],
      full_dressed: [
        `${mainPiece}配${shoeOne}还算端庄合身……绝对不是为了让你多看两眼才这样搭的。`,
        `穿戴整齐才像话，就是${sockOne}的边角待会儿得再拉平一点。`,
        `今天这套${topOrOuter}保暖又利落，${weapOne ? `带上${weapOne}也顺手，` : ''}勉强给个及格分吧。`,
      ],
    },
    flirt_sultry: {
      nude: [
        '一件不留地看个仔细？真亏你敢这样搭配……门可记得反锁好哦。',
        '哎呀，连最后一块遮羞布都替我省了？那今晚的酒钱可得翻倍算呢～',
        '这么直白地把人剥干净，接下来要是只顾着发呆，我可是会笑话你的。',
      ],
      underwear_only: [
        `只留${innerOne}在屋里晃来晃去……你是打算省掉亲手脱衣服的乐趣么？`,
        `${innerOne}的蕾丝花纹确实精致，不过只穿这个招待客人未免太犯规了吧～`,
        `眼神都直了呢，${innerOne}有这么合你胃口？`,
      ],
      sleepwear: [
        `换上${mainPiece}后滑溜溜地贴着皮肤，今晚正适合倒一杯陈酿慢慢聊。`,
        `${mainPiece}的系带松得很，稍微一扯就会散开——你可别手滑哦。`,
        `打烊后就该穿${mainPiece}窝在软椅里，谁还想端着架子呀。`,
      ],
      commando: [
        `真空套着${mainPiece}倒是很贴合曲线，就是晚风钻进来时有点刺激呢～`,
        `里头空无一物走起路来都要放轻步子，真是个坏心眼的搭配。`,
        `少了贴身衣物勒着反而痛快，就是不知道待会儿谁先移不开视线。`,
      ],
      no_bra: [
        `不戴文胸直接穿${topOrOuter}，呼吸顺畅多了，就是俯身倒酒时得小心点～`,
        `少了束缚确实慵懒，只不过某些人的目光怕是要黏上来了呢。`,
      ],
      no_panty: [
        `连内裤都不给留？穿${mainPiece}迈步的时候风一吹，心跳都快了一拍呢。`,
        `真空下阵虽说完全不留勒痕，你确定要我这样走出去？`,
      ],
      no_bottom: [
        `下装忘给了吗？只披一件${topOrOuter}，腿可全露在外面晃悠呢～`,
        `上身规矩、下身真空，这审美倒比王都那群老古董大胆多了。`,
      ],
      barefoot: [
        `光着脚踩在凉丝丝的木地板上挺惬意的，高跟鞋偶尔也该放个假。`,
        `脱了鞋袜脚背总算不酸了，顺便让你欣赏下刚涂好的酒红蔻丹？`,
      ],
      socks_only: [
        `卸了高跟鞋只留${sockOne}，站一整晚的脚踝可算喘口气了。`,
        `单穿${sockOne}踩在地毯上软绵绵的，听起来是不是很有诱惑力？`,
      ],
      shoes_no_socks: [
        `裸足直接蹬进${shoeOne}，脚背线条是勾人，就是走远路怕磨红脚跟。`,
        `省了丝袜直接踩${shoeOne}，透着点漫不经心的危险风情呢。`,
      ],
      armed_2h: [
        `让我拎着${weapOne}这种大家伙？太破坏裙摆的优雅弧度了吧。`,
        `双手扛起${weapOne}虽说威风，可腾不出手摇酒杯就有点遗憾了。`,
      ],
      armed_dual: [
        `左手${offOne}、右手${weapOne}，怎么搞得像要掀翻整条街似的？`,
        `双持${weapOne}与${offOne}倒挺气派，就是稍微累胳膊。`,
      ],
      unarmed_light: [
        `身上一点锋芒都不留，你是觉得在夜蔷薇里没人敢动我吗？`,
        `卸掉暗器轻装待客，倒也难得图个清静自在。`,
      ],
      full_dressed: [
        `${mainPiece}配${shoeOne}正合我意，既衬得出腰线，走动起来也不失格调。`,
        `这一身${topOrOuter}搭${sockOne}，足够让酒馆里半数客人忘了自己点过什么酒～`,
        `剪裁刚好、分寸拿捏得体，${st.ammo_hidden.length ? '暗处还藏着防身的小玩意，' : ''}很满意哦。`,
      ],
    },
    knight_strict: {
      nude: [
        '成何体统……即便是营房更衣休整，也绝不可如此毫无防备。',
        '身无寸缕若遇敌袭将陷入绝境，立刻取回军服与甲胄。',
        '……非礼勿视。休整完毕前，我不希望旁人随意打量。',
      ],
      underwear_only: [
        `仅着${innerOne}难登大雅之堂，若有紧急军情需立即披挂。`,
        `只留${innerOne}虽便于检视旧伤，但有失驻防军官的体面。`,
        `如此轻薄的贴身衣物绝非见客之仪，请容我先着外服。`,
      ],
      sleepwear: [
        `换上${mainPiece}暂歇片刻尚可，但佩剑仍须放在触手可及之处。`,
        `过于松软的衣物容易让人懈怠……今晚守夜前必须换回正装。`,
      ],
      commando: [
        `未着贴身内衬容易在行军中磨伤肌肤，这不符合骑士着装规制。`,
        `外服之内竟无内衬，如此草率的穿法必须立刻纠正。`,
      ],
      no_bra: [
        `缺少贴身护胸内衬，剧烈格斗时极易造成不便。`,
      ],
      no_panty: [
        `未穿内裤便着${mainPiece}实属失仪，长时间骑行更是大忌。`,
      ],
      no_bottom: [
        `下装未着便站在此处，简直违背军纪！`,
      ],
      barefoot: [
        `赤足不利于突发应对，碎石与寒霜皆可伤脚，务必尽快穿靴。`,
        `除洗浴外我极少光脚落地，战靴需随时备在脚边。`,
      ],
      socks_only: [
        `仅着${sockOne}可在营帐内暂歇，踏出房门前必须绑紧战靴。`,
        `脱下重靴让双脚透透气尚可，但警觉不可松懈。`,
      ],
      shoes_no_socks: [
        `不穿厚袜直接踏入${shoeOne}，不出五里便会磨出水泡。`,
        `行军大忌便是裸足穿靴，需立刻补上吸汗长袜。`,
      ],
      armed_2h: [
        `双手执持${weapOne}方能发挥全力破敌，${armorOne ? `${armorOne}亦已扣紧，` : ''}随时可赴前线。`,
        `${weapOne}沉稳趁手，双臂发力时毫无拖泥带水之感，这便够了。`,
        `持${weapOne}则弃盾求攻，一往无前，正合骑士誓约。`,
      ],
      armed_dual: [
        `主手${weapOne}配副手${offOne}，攻守兼备，最适合死守隘口。`,
        `${weapOne}与${offOne}相辅相成，阵型稳固，绝不会给敌人可乘之机。`,
      ],
      unarmed_light: [
        `卸下甲剑虽轻省不少，但手边无兵刃总觉得少了半分戒备。`,
        `这身${mainPiece}仅适合休沐赴会，巡防时仍须重披武装。`,
      ],
      full_dressed: [
        `衣冠整肃、${armorOne ? `${armorOne}稳固，` : ''}${weapOne ? `${weapOne}在手，` : ''}足以应对边境任何异动。`,
        `${topOrOuter}与${shoeOne}皆打理妥帖，作为表率，仪容丝毫马虎不得。`,
        `这一身虽无多余华饰，但结实耐战、进退自如，颇合心意。`,
      ],
    },
    cheerful_cute: {
      nude: [
        `呀啊！全、全光了凉飕飕的！${hasRabbit ? '耳朵都要羞得盖住脸啦！' : '快帮我把衣服拿过来呀！'}`,
        '哇啊啊不能看不能看！这样跑出去绝对会被狠狠训一顿的！',
        '呜……连一双小袜子都没留，感觉自己像被剥了壳的鸡蛋一样！',
      ],
      underwear_only: [
        `呜、只穿着${innerOne}好害羞呀，${hasRabbit ? '连尾巴都紧张得抖起来了……' : '感觉风一吹就冷飕飕的！'}`,
        `现在只穿了${innerOne}，先说好不许偷笑，我马上就换外衣啦！`,
        `虽然${innerOne}软乎乎的很舒服，但这样见人还是太不好意思了嘛～`,
      ],
      sleepwear: [
        `软绵绵的${mainPiece}最舒服啦！感觉现在就能抱着抱枕一觉睡到天亮～`,
        `换上${mainPiece}就代表今天的工作全结束咯，奖励自己一颗蜂蜜糖！`,
        `嘿嘿，${mainPiece}穿起来轻飘飘的，转个圈心情都会变好！`,
      ],
      commando: [
        `诶诶？！总觉得里面空落落的，是不是忘记穿贴身小衣服了呀……`,
        `呜哇，直接套着${mainPiece}蹭来蹭去好痒哦，快把内衣内裤找出来！`,
      ],
      no_bra: [
        `好像少穿了小文胸……跑快一点的话会觉得怪怪的呢！`,
      ],
      no_panty: [
        `呀！忘穿小内裤了！${hasRabbit ? '后腰的兔尾口还在透风呢！' : '坐下来的时候凉飕飕的！'}`,
      ],
      no_bottom: [
        `只穿${topOrOuter}忘了穿裤子！还好没直接蹦蹦跳跳出门呀！`,
      ],
      barefoot: [
        `光着脚丫哒哒哒跑起来好轻快，就是踩久了稍微有点凉、还有点怕痒呀！`,
        `赤脚踩在屋里好自由哦～不过进山采药前一定要穿好靴子！`,
      ],
      socks_only: [
        `${sockOne}踩在地板上暖烘烘的，完全不想再套鞋子出门啦！`,
        `只穿${sockOne}还能在木地板上偷偷滑一小步呢，嘿嘿～`,
      ],
      shoes_no_socks: [
        `没穿袜子直接穿${shoeOne}，脚丫子空荡荡的还有点硌脚背呢！`,
      ],
      armed_2h: [
        `哇哇！${weapOne}好大好重呀，双手一起抱才勉强举得起来！`,
      ],
      armed_dual: [
        `一手${weapOne}一手${offOne}，感觉自己像绘本里出发冒险的小勇士一样！`,
      ],
      unarmed_light: [
        `把装备都放下来好轻松呀，今天就在店里安安心心烤可可豆吧～`,
      ],
      full_dressed: [
        `今天这身${mainPiece}暖和又方便活动，${st.apron.length ? '围裙口袋还能多塞两把蜂蜜糖！' : '感觉干劲满满哒！'}`,
        `配着${sockOne}和${shoeOne}，不管跑去镇口还是后山都轻快得很～`,
        `嘿嘿，这身搭配是不是超有活力？${hasRabbit ? '后面的兔尾圆口也刚刚好不勒人！' : '照镜子都觉得开心！'}`,
      ],
    },
    calm_scholar: {
      nude: [
        '衣物全数卸下，室内炉火倒是得添两块炭，免得着凉。',
        '彻底赤裸的状态虽然毫无束缚，但若有人突然敲门会相当棘手。',
        '……既然都在整理衣柜了，至少先挑一件贴身衣物出来吧。',
      ],
      underwear_only: [
        `只留${innerOne}确实轻便透气，不过翻阅卷宗前还是把衬衫披上为妥。`,
        `单穿${innerOne}待在室内尚可，只是边境夜里降温比预想中快得多。`,
      ],
      sleepwear: [
        `换上宽松的${mainPiece}，紧绷了一整天的肩背总算能彻底放松下来。`,
        `穿${mainPiece}泡杯热茶整理手记，大概是一天里最难得的清闲。`,
      ],
      commando: [
        `少了贴身衣物隔层，${mainPiece}的面料直接贴着皮肤，行动间多少有些微妙。`,
        `真空穿着虽说省事，但保暖性与舒适度都打了折扣。`,
      ],
      no_bra: [
        `省去上身内衣后略显单薄，外层衣襟得扣严实些。`,
      ],
      no_panty: [
        `未穿内裤直接着${mainPiece}，步幅稍大便觉得不太稳妥。`,
      ],
      no_bottom: [
        `上身规整却缺了下装，这样的搭配显然无法走出房门。`,
      ],
      barefoot: [
        `赤脚踩在木地板上能清楚感到微凉，出门前别忘了补齐鞋袜。`,
        `暂时光脚放松脚掌倒也不错，前提是地面足够干净干燥。`,
      ],
      socks_only: [
        `穿着${sockOne}在室内走动安静又保暖，比套着鞋靴轻松不少。`,
        `脱鞋单留${sockOne}，踩在地板上几乎没有脚步声。`,
      ],
      shoes_no_socks: [
        `没穿袜子直接套${shoeOne}虽显利落，走远路脚跟难免磨红。`,
      ],
      armed_2h: [
        `双手执持${weapOne}虽具威慑力，却占满了双手，不太方便翻检典籍。`,
        `换上${weapOne}意味着不再掩饰戒备，看来局势比纸面记录更紧绷。`,
      ],
      armed_dual: [
        `主手${weapOne}配合副手${offOne}，兼顾防身与勘察，配置相当合理。`,
        `一手${weapOne}、一手${offOne}，实用性拉满，几乎没有多余负担。`,
      ],
      unarmed_light: [
        `卸下随身装备轻装便行，在镇上走动时也能少惹些不必要的猜忌。`,
        `不带装备配${mainPiece}，看起来就是个再普通不过的文职访客。`,
      ],
      full_dressed: [
        `${topOrOuter}耐脏又挡风，搭配${shoeOne}很适合在边境四处奔走查证。`,
        `层次分明、色调沉稳，${weapOne ? `随身带着${weapOne}也足够隐蔽顺手，` : ''}是很稳妥的日常搭配。`,
        `这套${mainPiece}剪裁利落，行动间不拖沓，穿一整天也不会觉得累赘。`,
      ],
    },
    shy_timid: {
      nude: ['呜、不要看……请至少让我找块布遮一下……', '全、全都脱掉什么的，心脏快要跳出来了……'],
      underwear_only: [`只穿${innerOne}站在这里，手都不知道该往哪儿放了……`, `好、好害羞，${innerOne}被看得一清二楚了……`],
      sleepwear: [`${mainPiece}软软的很有安全感，就是被别人看到会有点脸红……`],
      commando: [`没穿贴身衣物……走路的时候一直提心吊胆，好怕被看出来……`],
      no_bra: [`没戴内衣好不习惯，忍不住想一直抱紧双臂……`],
      no_panty: [`里面空空的……脸烫得根本不敢抬头看人……`],
      no_bottom: [`忘、忘穿下装了，请先转过身去好不好……`],
      barefoot: [`光着脚有点冷，脚趾都悄悄蜷起来了……`],
      socks_only: [`只穿着${sockOne}轻轻走路，生怕弄出一点声响……`],
      shoes_no_socks: [`没穿袜子直接穿${shoeOne}，脚踝好像有点被磨到了……`],
      armed_2h: [`${weapOne}对我来说是不是太大了点……抱得好紧张。`],
      armed_dual: [`两只手都拿满了东西，希望待会儿不会手忙脚乱……`],
      unarmed_light: [`没有沉重的装备在身，感觉呼吸都顺畅了许多。`],
      full_dressed: [
        `躲在${topOrOuter}里面觉得挺安心的，不会太引人注目就好……`,
        `这身${mainPiece}很合身，谢谢你帮我挑了这么柔和的搭配。`,
      ],
    },
    wild_bold: {
      nude: ['哈哈，够坦诚啊！不过冷风灌进来还是得披点东西才痛快！', '光溜溜的倒是毫无负担，就是没地方挂家伙事儿！'],
      underwear_only: [`单穿${innerOne}凉快是凉快，再拿杯冰酒就齐活了！`, `怎么，只留${innerOne}是想切磋摔跤吗？`],
      sleepwear: [`难得套上${mainPiece}偷个懒，比整天绷着舒服多了！`],
      commando: [`真空上阵？哈哈，够野！就是动作太大得稍微留神。`],
      no_bra: [`甩掉那玩意儿痛快多了，挥手都不带勒的！`],
      no_panty: [`空荡荡的倒挺透风，不过翻墙跃屋的时候可得小心点。`],
      no_bottom: [`喂喂，裤子呢？总不能让我下半身吹着风出门吧！`],
      barefoot: [`赤脚踩地最踏实，抓地力比什么破皮鞋都强！`],
      socks_only: [`光穿${sockOne}在屋里乱窜，差点直接漂移出去！`],
      shoes_no_socks: [`直接蹬上${shoeOne}就能冲出门，省事儿！`],
      armed_2h: [`哈哈！就得拎着${weapOne}这种分量十足的大家伙才带劲！`, `双手抄起${weapOne}，谁敢挡路直接一记劈开！`],
      armed_dual: [`一手${weapOne}一手${offOne}，今天这架势谁来都不虚！`],
      unarmed_light: [`两手空空虽说轻快，真打起来就只能靠拳头招呼了。`],
      full_dressed: [
        `${mainPiece}够结实，配${shoeOne}跑跳翻滚都不碍事，我喜欢！`,
        `这身${topOrOuter}穿起来飒得很，${weapOne ? `再拎上${weapOne}就更对味了！` : '走，出门透透气！'}`,
      ],
    },
    noble_proud: {
      nude: ['放肆……谁准你把本人的衣裙悉数撤去的？还不速速退下！', '如此失仪之态绝不可示人，把礼服取来。'],
      underwear_only: [`仅着${innerOne}绝非待客之道，哪怕面料再考究也不行。`, `你的目光未免太过放肆了，先替我把外袍披上。`],
      sleepwear: [`这件${mainPiece}的织造工艺倒还入眼，就勉强穿它就寝吧。`],
      commando: [`缺少贴身内衬简直有损体统，这种粗疏的搭配绝不能有下次。`],
      no_bra: [`省去胸衣未免太过随意，仪态可不能就此松懈。`],
      no_panty: [`荒谬……竟连内裤都未备妥，你是存心看我笑话么？`],
      no_bottom: [`上下失衡成何体统，速将下装补齐。`],
      barefoot: [`让双足直接触碰冰冷地板？至少也该铺上一层绒毯。`],
      socks_only: [`只着${sockOne}在寝室内走动尚可，切记不可踏出厅堂。`],
      shoes_no_socks: [`未配丝袜便穿${shoeOne}，终归少了两分精致。`],
      armed_2h: [`${weapOne}虽略显粗重，但倒也颇具震慑宵小的威仪。`],
      armed_dual: [`${weapOne}与${offOne}相配得宜，进退皆不失风度。`],
      unarmed_light: [`卸去沉重兵甲，方显从容气度。`],
      full_dressed: [
        `${mainPiece}的剪裁尚算配得上我的身段，${shoeOne}的成色也还过得去。`,
        `配色考究、礼数周全，这套搭配勉强称得上赏心悦目。`,
      ],
    },
    dark_yandere: {
      nude: ['呵呵……连衣服都不让我穿，是想把我永远锁在这间屋子里，只给你一个人看吗？', '这样毫无保留地摊开在你面前，你可别再把视线分给别人了哦。'],
      underwear_only: [`只穿着${innerOne}……你的心跳声，我隔这么远都听见了呢。`, `喜欢看我只留${innerOne}的样子？那我以后只在你面前这样穿好了。`],
      sleepwear: [`换上${mainPiece}了呢……今晚不许提前离开，要一直看着我睡着。`],
      commando: [`什么贴身衣物都没穿哦……要是被外人多看一眼，我就把他的眼睛遮起来。`],
      no_bra: [`贴着${topOrOuter}能感觉到体温……你要不要亲自确认一下？`],
      no_panty: [`里面空空的秘密，只有你和我两个人知道呢，呵呵。`],
      no_bottom: [`藏起我的下装，是怕我偷偷跑掉吗？放心，我哪儿也不会去。`],
      barefoot: [`光着脚走过来完全没有声音……这样就能悄悄站在你身后了。`],
      socks_only: [`只穿${sockOne}踩过地板，安静得像影子一样呢。`],
      shoes_no_socks: [`脚跟就算被${shoeOne}磨破一点也无所谓，只要是陪在你身边。`],
      armed_2h: [`握着${weapOne}的时候，清理多余的碍事者似乎会变得很容易呢。`],
      armed_dual: [`${weapOne}和${offOne}都准备好了……谁敢靠近你呢？`],
      unarmed_light: [`把利刃都收起来了哦，现在我是最温顺无害的样子。`],
      full_dressed: [
        `你替我挑的${mainPiece}，哪怕稍微有点紧我也会一直穿着的。`,
        `这身${topOrOuter}沾上了你的气息……真不想换下来呢。`,
      ],
    },
    lazy_slacker: {
      nude: ['唔……懒得找衣服了，反正被窝里暖和，先躺会儿再说。', '全脱了是省得洗衣服，就是稍微有点冷啊……'],
      underwear_only: [`只穿${innerOne}瘫着最舒服了，今天能不能不出门呀？`],
      sleepwear: [`${mainPiece}才是人类最伟大的发明，我就想穿着它过完一整个冬天。`],
      commando: [`少穿两件贴身的确实省事儿，就是稍微有点透风。`],
      no_bra: [`不戴文胸整个人都松快了，万岁～`],
      no_panty: [`唔，是不是漏穿了什么……算了，待会儿再补吧。`],
      no_bottom: [`下半身凉飕飕的，好像忘了套裤子……`],
      barefoot: [`鞋袜什么的太麻烦了，光脚最省力。`],
      socks_only: [`穿个${sockOne}刚好不冷脚，鞋子就让它在门口歇着吧。`],
      shoes_no_socks: [`懒得翻袜子了，直接套上${shoeOne}凑合一下。`],
      armed_2h: [`${weapOne}这么沉……能雇个人帮我扛着吗？`],
      armed_dual: [`两只手都被塞满了，连摸鱼喝茶都不方便。`],
      unarmed_light: [`一身轻！什么装备都不背才是正道。`],
      full_dressed: [
        `${mainPiece}穿脱方便又不勒人，及格，今天就这样糊弄过去吧。`,
        `随便套了件${topOrOuter}配${shoeOne}，能保暖不出错就行。`,
      ],
    },
    gentle_warm: {
      nude: ['哎呀，这样着实有些不好意思……室内微凉，还是先披件衣裳吧。', '别闹了，把外衣递给我，免得待会儿着凉让你担心。'],
      underwear_only: [`只穿着${innerOne}吹久了风会受寒的，我很快就换好哦。`],
      sleepwear: [`换上${mainPiece}整个人都舒缓下来了，你也早些歇息吧。`],
      commando: [`少穿了贴身衣物总觉得不太踏实，还是补全更妥帖些。`],
      no_bra: [`没穿内衣略有些单薄，好在${topOrOuter}的面料还算柔和。`],
      no_panty: [`漏了贴身内裤总有些羞窘，待会儿得悄悄换上。`],
      no_bottom: [`还少一件下装呢，能帮我把折好的裤裙递过来吗？`],
      barefoot: [`地板有些凉意，光脚站一会儿还好，久了容易受寒。`],
      socks_only: [`穿着${sockOne}走在屋里软软暖暖的，真让人安心。`],
      shoes_no_socks: [`光脚穿${shoeOne}容易磨疼脚踝，下次记得先套双棉袜。`],
      armed_2h: [`拿着${weapOne}虽然沉甸甸的，但若能护住大家，重些也无妨。`],
      armed_dual: [`${weapOne}配${offOne}十分稳妥，希望今天用不上它们。`],
      unarmed_light: [`卸下装备一身轻松，真希望每天都能像这样和平安宁。`],
      full_dressed: [
        `这身${mainPiece}素雅又舒适，搭配${shoeOne}走起路来也很柔和。`,
        `${topOrOuter}的质感很温暖，穿在身上让人心情也跟着平静下来。`,
      ],
    },
    stoic_rough: {
      nude: ['……把衣服拿来。', '毫无遮掩不是好习惯，尤其是这鬼地方。'],
      underwear_only: [`只穿${innerOne}挡不住风沙，也挡不住冷箭。`],
      sleepwear: [`${mainPiece}太软了，真有动静穿着它不好脱身。`],
      commando: [`没穿内衬，跑起来磨得慌。`],
      no_bra: [`缺了护胸，动作放不开。`],
      no_panty: [`漏了内裤，不方便。`],
      no_bottom: [`还缺条裤子。`],
      barefoot: [`地面太凉，也怕踩到碎渣。`],
      socks_only: [`屋里穿${sockOne}凑合，出门必须套靴。`],
      shoes_no_socks: [`没袜子穿${shoeOne}，脚跟撑不了半天。`],
      armed_2h: [`${weapOne}够沉、够狠，正合用。`],
      armed_dual: [`${weapOne}加${offOne}，稳妥。`],
      unarmed_light: [`手空着，不太踏实。`],
      full_dressed: [
        `${topOrOuter}耐磨耐脏，${weapOne ? `${weapOne}顺手，` : ''}够用了。`,
        `不挑花哨，${mainPiece}配${shoeOne}能扛住风雪就行。`,
      ],
    },
  };

  const bank = banks[arch] || banks.calm_scholar;
  const pool = (bank[state] && bank[state].length) ? bank[state] : bank.full_dressed;
  const seedBase = hashTextSeed(`${c.id || ''}:${c.name || ''}:${state}:${mainPiece}:${weapOne}:${forceRotate ? Math.random() : ''}`);

  // 优先挑一条既不等于上次评价、也不与其他角色撞句的评价
  for (let i = 0; i < pool.length; i++) {
    const cand = pool[(seedBase + i) % pool.length];
    if (!usedSet.has(cand)) return cand;
  }

  // 若该桶仅 1-2 条且全部撞句，自动微调融入角色独有物品/身份后缀以确保唯一
  const picked = pool[seedBase % pool.length];
  if (avoidText && picked === avoidText && pool.length > 1) {
    return pool[(pool.indexOf(avoidText) + 1) % pool.length];
  }
  return picked;
}

export function getRelatedCommenters(character, allCharacters = []) {
  if (!character) return [];
  const map = new Map();
  const byId = new Map((allCharacters || []).map(x => [x.id, x]));
  const byName = new Map((allCharacters || []).map(x => [x.name, x]));

  const register = (targetName, targetId, bond, reverse = false) => {
    const nm = String(targetName || '').trim();
    if (!nm || nm === character.name) return;
    const obj = byId.get(targetId) || byName.get(nm) || null;
    if (obj && obj.id === character.id) return;
    const key = obj?.id || nm;
    const prev = map.get(key);
    const info = {
      id: obj?.id || targetId || '',
      name: obj?.name || nm,
      avatar: obj?.avatar || '',
      personality: obj?.personality || prev?.personality || '',
      relation: (!reverse && bond?.relation) ? bond.relation : (prev?.relation || bond?.relation || '相识'),
      category: (!reverse && bond?.category) ? bond.category : (prev?.category || bond?.category || 'neutral'),
      affinity: bond?.affinity ?? prev?.affinity ?? 50,
      hostility: bond?.hostility ?? prev?.hostility ?? 0,
      bondComment: (reverse && bond?.comment) ? bond.comment : (prev?.bondComment || bond?.comment || ''),
    };
    map.set(key, info);
  };

  for (const b of character.bonds || []) register(b.targetName, b.targetId, b, false);
  for (const other of allCharacters || []) {
    if (!other || other.id === character.id) continue;
    for (const b of other.bonds || []) {
      if (b.targetId === character.id || b.targetName === character.name) {
        register(other.name, other.id, b, true);
      }
    }
  }
  return Array.from(map.values());
}

function pickRandomCommenters(character, allCharacters = []) {
  const pool = getRelatedCommenters(character, allCharacters);
  if (!pool.length) return [];
  const arr = pool.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const maxN = Math.min(5, arr.length);
  const count = 1 + Math.floor(Math.random() * maxN);
  return arr.slice(0, count);
}

function buildMockCommentText(cm, authorChar, diary) {
  const title = diary?.title || '这篇手记';
  const tags = diary?.moods || [];
  const stamps = ['深夜翻到', '页边批注', '次日清晨', '路过偷看', '折角留痕'];
  const timeLabel = stamps[Math.floor(Math.random() * stamps.length)];

  const presetsByName = {
    '林澈': [
      '原来那天晚上的细节你全记下来了……下次我会提前说清楚，不再让你多想。',
      '字迹工整得像观测报告，偏偏最后一段泄了底。放心，这页我不会往外说。',
      `看到《${title}》差点笑出声——好吧，下次一定记得少放半勺糖。`,
    ],
    '雪莉尔': [
      '这、这种私密的事怎么能写得这么直白……看完以后耳朵都发烫了。',
      '哼，别把我想得那么小气。……不过下次如果真遇到麻烦，记得第一时间告诉我。',
      '通篇都在说风凉话，字里行间倒是诚实得很。',
    ],
    '绯夜': [
      '哎呀呀，真是一篇甜酸交织的小秘密呢～要拿这页换一杯夜蔷薇的陈酿吗？',
      '嘴上端着架子，笔尖却诚实得要命，越看越让人想逗一逗呢。',
      '写得挺热闹嘛，怎么没把我在酒馆门口那句玩笑也抄进去？',
    ],
    '莱因哈特': [
      '私人手记本不该随意摊放。……若内容涉及星潮异动，务必及时上报驻防队。',
      '字句虽杂，但立场尚算清醒。少做无谓的试探，守好本分即可。',
      '哼，满纸都是对我的偏见。不过我也没指望从这里听到什么好话。',
    ],
    '米拉': [
      '呜哇！感觉读到了不得了的心里话！我我我保证绝对不会告诉别人的！',
      '看着看着嘴角就忍不住翘起来了～明天多烤一罐肉桂可可豆送过去加油！',
      '是不是有点太累啦？晚上记得早点盖好被子睡一觉呀！',
    ],
  };

  const bank = presetsByName[cm.name];
  if (bank) {
    return { content: bank[Math.floor(Math.random() * bank.length)], timeLabel };
  }

  let content;
  if (cm.category === 'enemy' || (cm.hostility || 0) >= 60) {
    content = '写得倒是一副委屈模样，别以为我会因为几行日记就放松对你的警惕。';
  } else if (cm.category === 'love' || (cm.affinity || 0) >= 80) {
    content = '原来你心里是这么想的……早知道就不偷偷翻开了，害我心跳也跟着乱了半拍。';
  } else if (tags.includes('spicy')) {
    content = `这篇吐槽火药味好重啊，不过确实像「${authorChar.name}」平时会说的话。`;
  } else if (tags.includes('bitter') || tags.includes('sour')) {
    content = '别一个人闷在纸上写这些酸涩的话，真难受的时候随时来找我聊聊。';
  } else {
    content = `意外看到了「${authorChar.name}」平时不露出来的一面，莫名觉得挺真实的。`;
  }
  return { content, timeLabel };
}

function normalizeDiaryComments(rawComments, commenters, allCharacters = []) {
  const list = Array.isArray(rawComments) ? rawComments : [];
  const byName = new Map((allCharacters || []).map(x => [x.name, x]));
  const cmByName = new Map((commenters || []).map(x => [x.name, x]));
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const authorName = String(item.authorName || item.name || item.author || '').trim();
    const content = String(item.content || item.comment || item.text || '').trim();
    if (!authorName || !content || seen.has(authorName)) continue;
    seen.add(authorName);
    const cm = cmByName.get(authorName);
    const ch = byName.get(authorName);
    out.push({
      id: item.id || `dcm_${Date.now().toString(36)}_${out.length}_${Math.random().toString(36).slice(2, 5)}`,
      authorId: item.authorId || cm?.id || ch?.id || '',
      authorName,
      relation: String(item.relation || cm?.relation || '相识').trim(),
      category: item.category || cm?.category || 'neutral',
      content,
      timeLabel: String(item.timeLabel || '页边批注').trim(),
    });
    if (out.length >= 5) break;
  }
  return out;
}

export function createEmptyCharacter(overrides = {}) {
  const isUser = !!overrides.isUser || overrides.id === 'user';
  const id = overrides.id || (isUser ? 'user' : `char_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);

  const legacyBody = overrides.body && typeof overrides.body === 'object' ? overrides.body : {};
  const fallbackAppearance = [legacyBody.face, legacyBody.physique].filter(Boolean).join('；');

  const rawPs = overrides.powerSystem && typeof overrides.powerSystem === 'object' ? overrides.powerSystem : {};
  const rawPriv = overrides.privateProfile && typeof overrides.privateProfile === 'object' ? overrides.privateProfile : {};
  const rawPrivBody = rawPriv.body && typeof rawPriv.body === 'object' ? rawPriv.body : {};

  return {
    id,
    isUser,
    name: overrides.name || (isUser ? '旅者' : ''),
    title: overrides.title || '',
    avatar: overrides.avatar || '',
    accentColor: overrides.accentColor || (isUser ? '#f6d89c' : ''),
    gender: normalizeGender(overrides.gender), // 未知留空，绝不默认女
    age: overrides.age || '',
    height: overrides.height || '',
    race: overrides.race || '',
    personality: overrides.personality || '',
    innerThoughts: overrides.innerThoughts || '',
    mentalState: overrides.mentalState || '',
    powerSystem: {
      mode: rawPs.mode === 'wealth' ? 'wealth' : 'supernatural',
      systemName: rawPs.systemName || '',
      currentLevel: rawPs.currentLevel || '',
      summary: rawPs.summary || '',
      milestones: Array.isArray(rawPs.milestones)
        ? rawPs.milestones.map(m => ({
            time: String(m?.time || '').trim(),
            stage: String(m?.stage || '').trim(),
            note: String(m?.note || '').trim(),
          })).filter(m => m.time || m.stage || m.note)
        : [],
    },
    appearance: overrides.appearance || fallbackAppearance || '',
    outfit: overrides.outfit || '',
    outfitComment: overrides.outfitComment || '',
    background: overrides.background || '',
    relationsSummary: overrides.relationsSummary || '',
    fatefulEncounters: Array.isArray(overrides.fatefulEncounters)
      ? overrides.fatefulEncounters.map(e => ({
          targetName: String(e?.targetName || '').trim(),
          scene: String(e?.scene || '').trim(),
          roast: String(e?.roast || '').trim(),
        })).filter(e => e.targetName || e.scene || e.roast)
      : [],
    // 兼容保留旧 body，正面档案 UI 已剔除身体档案
    body: {
      face: '', physique: '', penis: '', feet: '', breasts: '', hips: '', vagina: '', physiology: '',
      ...legacyBody,
    },
    // 背面私密档案（粉色主题；婚恋且复数对象时四角局部渐变绿）
    privateProfile: {
      partners: Array.isArray(rawPriv.partners)
        ? rawPriv.partners.map(createEmptyPrivatePartner).filter(p => p.name && !/^(无|无对象|暂无)$/.test(p.name))
        : [],
      preferences: rawPriv.preferences || '',
      weaknesses: rawPriv.weaknesses || '',
      scent: rawPriv.scent || '',
      body: {
        nakedFull: rawPrivBody.nakedFull || '',
        breasts: rawPrivBody.breasts || legacyBody.breasts || '',
        nipples: rawPrivBody.nipples || '',
        hips: rawPrivBody.hips || legacyBody.hips || '',
        vagina: rawPrivBody.vagina || legacyBody.vagina || '',
        anus: rawPrivBody.anus || '',
        feet: rawPrivBody.feet || legacyBody.feet || '',
        penis: rawPrivBody.penis || legacyBody.penis || '',
        scrotum: rawPrivBody.scrotum || '',
      },
    },
    inventory: {
      clothing: normalizeEquipBucket(overrides.inventory?.clothing, 'clothing'),
      equipment: normalizeEquipBucket(overrides.inventory?.equipment, 'equipment'),
      items: Array.isArray(overrides.inventory?.items) ? overrides.inventory.items : [],
      props: Array.isArray(overrides.inventory?.props) ? overrides.inventory.props : [],
      skills: Array.isArray(overrides.inventory?.skills) ? overrides.inventory.skills : [],
    },
    bonds: Array.isArray(overrides.bonds) ? overrides.bonds : [],
    diaries: Array.isArray(overrides.diaries) ? overrides.diaries.map(d => ({ ...d, comments: Array.isArray(d?.comments) ? d.comments.slice(0, 5) : [] })) : [],
    updatedAt: overrides.updatedAt || Date.now(),
  };
}

export function createDemoData(userName = '林澈') {
  return {
    version: 10,
    lastSyncAt: Date.now(),
    lastSyncSource: 'demo',
    ignoredNames: {},
    characters: [
      createEmptyCharacter({
        id: 'user',
        isUser: true,
        name: userName,
        title: '星垣书记官',
        accentColor: '#f6d89c',
        gender: '男',
        age: '23岁',
        height: '181cm',
        race: '人类（星脉觉醒者）',
        personality: '沉静理智、洞察力敏锐，面对在意之人时总是不自觉放软态度',
        innerThoughts: '边境的星潮比古籍记载的来得更早……得尽快弄清雪莉尔瞒着我的事。',
        mentalState: '表面冷静克制，实则因星潮临近与旧人重逢而心绪微澜，警觉度较高。',
        powerSystem: {
          mode: 'supernatural',
          systemName: '星脉序列',
          currentLevel: '启明二阶 · 识纹者',
          summary: '以精神力牵引星痕共鸣，擅长古语破译、情绪感知与短时灵能稳固。',
          milestones: [
            { time: '星历399年春', stage: '凡胎 → 启明一阶', note: '于王都档案院触碰残页，左腕觉醒星痕' },
            { time: '星历402年秋', stage: '启明一阶 → 启明二阶', note: '赴银松镇途中抵御星雾低语，识海扩容' },
          ],
        },
        appearance: '轮廓利落清隽，黑发微碎，眼尾略狭长，灰蓝瞳孔在灯下透着冷静微光。身着深灰长风衣时肩线平直宽阔、腰身收束修长，属于常年奔波练出的精瘦衣架子体格，手腕与锁骨骨感分明。',
        outfit: '他外罩一件及膝修身剪裁的深灰呢绒长风衣，内搭细棉府绸的银扣立领白衬衫，下身搭配深炭灰毛呢暗纹修身长裤与黑皮腰带。腿足间穿着保暖吸汗的深灰精梳棉中筒袜，脚踏略带奔波擦痕的旧皮质系带短靴；衣物之下贴身穿着简约透气的深灰纯棉平角内裤。风衣内侧暗鞘藏着秘银防身短匕，左腕束有稳固星痕波动的符文护腕。',
        outfitComment: '风衣耐脏又挡雪，内衬暗袋藏短匕刚好顺手，就是旧靴子再走一个冬天怕是要换底了。',
        background: '原王都档案院最年轻的书记官，因追查失落的《星辉典籍》残页被调往边境银松镇，与多年未见的青梅竹马雪莉尔重逢。',
        relationsSummary: '与雪莉尔是青梅竹马兼隐秘恋人；与绯夜有暧昧情报交易；与莱因哈特处于对峙。',
        fatefulEncounters: [
          { targetName: '雪莉尔', scene: '十二岁冬夜在王都孤儿院阁楼抢同一盏油灯看书，结果把灯油打翻两人一起挨罚。', roast: '明明是她先伸手抢的，挨骂时却板着脸一声不吭，耳尖红得快滴血。' },
          { targetName: '绯夜', scene: '刚到银松镇的雨夜推开夜蔷薇酒馆问路，还没开口就被塞了一杯烈酒。', roast: '这老板娘笑得像只算盘打得噼啪响的狐狸，酒钱还收得贼贵。' },
        ],
        privateProfile: {
          partners: [
            {
              name: '雪莉尔',
              relationType: '情侣',
              physiology: '精力充沛，靠近她时体温容易升高，左腕星痕会随心跳微微发烫。',
              psychology: '既怜惜又忍不住想看她强装镇定却彻底软下来的模样。',
              count: '6次',
              firstTime: '星历402年 · 初雪夜',
              firstDesc: '观测塔顶层壁炉旁，帮她压制星痕寒意时彼此情绪失控，在毛毯上生涩却极尽温柔地完成第一次。',
              lastTime: '三日前 · 深夜',
              lastDesc: '锁好档案室门后把她抱上书桌边缘，她咬着披肩边角强忍声音，最后整个人埋进怀里喘息。',
              abilityRoast: '嘴上总嫌我太折腾，实际上稍微慢一点就会自己悄悄收紧腰腿催人。',
            },
            {
              name: '洛汐',
              relationType: '情侣',
              physiology: '年少时血气方刚，彼此节奏都很急切。',
              psychology: '王都档案院时期的旧日恋情，和平分手后已无波澜。（演示：主角即使存在复数对象也不会标记「背德」）',
              count: '3次',
              firstTime: '星历400年 · 仲夏夜',
              firstDesc: '整理完王庭卷宗后的庆功夜，在学院旧宿舍窗边微醺相拥。',
              lastTime: '星历400年 · 初秋',
              lastDesc: '她远赴南境进修前的告别之夜，安静克制地温存了一次。',
              abilityRoast: '性格爽朗直率，唯一槽点是事后立刻拉着我复盘第二天要交的文献译稿。',
            },
          ],
          preferences: '喜欢缓慢亲吻耳尖与锁骨，偏好在安静半暗的室内观察对方隐忍动情的表情。',
          weaknesses: '后颈与左腕星痕处极为敏感，被轻声唤名字时会瞬间失去克制。',
          scent: '冷冽雪松木混着旧纸墨香，动情后透出温热麝香气息。',
          body: {
            nakedFull: '脱去风衣后可见匀称紧实的薄肌线条，宽肩窄腰，腹肌轮廓清晰而不显夸张，肤色偏冷白，左腕至小臂内侧有淡银色星纹。',
            penis: '修长挺拔，勃起时青筋微浮、色泽偏深红，前端饱满且硬度持久。',
            scrotum: '紧致饱满，肌肤细腻温热，随情动略微收紧上提。',
          },
        },
        inventory: {
          clothing: [
            { id: 'c1', name: '深灰呢绒长风衣', qty: 1, tag: '穿戴中', desc: '及膝修身剪裁，内衬缝有简易防风与隐匿符文' },
            { id: 'c2', name: '银扣立领白衬衫', qty: 1, tag: '穿戴中', desc: '细棉府绸材质，领口绣着档案院旧徽记' },
            { id: 'c3', name: '暗纹修身长裤与黑皮腰带', qty: 1, tag: '穿戴中', desc: '深炭灰毛呢直筒裤，配黄铜方扣旧皮带' },
            { id: 'c4', name: '深灰纯棉平角内裤', qty: 1, tag: '贴身内裤', desc: '简约无印款式，高弹透气宽腰边，贴身干爽' },
            { id: 'c5', name: '深灰精梳棉中筒袜', qty: 1, tag: '袜类', desc: '保暖吸汗罗口长袜，贴合小腿不勒痕' },
            { id: 'c6', name: '旧皮质系带短靴', qty: 1, tag: '鞋履', desc: '耐走耐磨的深棕软牛皮短靴，鞋尖略有奔波擦痕' },
            { id: 'c7', name: '深蓝休闲针织开衫', qty: 1, tag: '外套', equipped: false, desc: '留在旅馆衣柜里的宽松居家毛衣，雪夜看卷宗时常换上' },
          ],
          equipment: [
            { id: 'eq1', name: '秘银防身短匕', qty: 1, tag: '武器', desc: '藏于风衣内侧皮鞘的轻便短刃，刻有简易破雾铭文' },
            { id: 'eq2', name: '符文护腕', qty: 1, tag: '护具', desc: '戴在左腕遮掩并稳固星痕波动的旧皮护腕' },
            { id: 'eq3', name: '黄铜折叠望远镜', qty: 1, tag: '副手', slot: 'offhand', equipped: false, desc: '王都档案院配发的旧式侦察镜，可与单手短匕同时携带' },
            { id: 'eq4', name: '精钢伐木手斧', qty: 1, tag: '单手武器', slot: 'weapon_1h', equipped: false, desc: '备用的短柄精钢手斧，可与秘银防身短匕直接双持（占 1 手）' },
            { id: 'eq5', name: '黑曜双刃', qty: 1, tag: '双持武器', slot: 'weapon_2h', equipped: false, desc: '成对锻造的暗黑短刃，本身已占满双手，不可再与其他武器或望远镜双持' },
          ],
          items: [
            { id: 'i1', name: '银松镇通行徽章', qty: 1, tag: '随身', desc: '镇长签发的夜间巡行许可' },
            { id: 'i2', name: '鎏金怀表', qty: 1, tag: '珍贵', desc: '停在午夜三点十二分的旧物' },
          ],
          props: [{ id: 'p1', name: '残缺的星辉典籍', qty: 1, tag: '绑定', desc: '会自动记录接触者秘密与羁绊的古书' }],
          skills: [
            { id: 's1', name: '古语破译', qty: 1, tag: '精通', desc: '快速解读失落纪元的文献与阵纹' },
            { id: 's2', name: '星痕共鸣', qty: 1, tag: '觉醒', desc: '短暂感知附近强烈的情绪波动' },
          ],
        },
        bonds: [
          { targetId: 'char_sheryl', targetName: '雪莉尔', relation: '青梅竹马 / 恋人', category: 'love', affinity: 88, hostility: 6, comment: '明明嘴硬得要命，每次熬夜查资料时桌角都会多出一杯温热的可可。' },
          { targetId: 'char_feiye', targetName: '绯夜', relation: '酒馆情报商 / 试探', category: 'complex', affinity: 62, hostility: 24, comment: '每句玩笑里大概都藏着三分真心和七分算计。' },
          { targetId: 'char_reinhard', targetName: '莱因哈特', relation: '边境骑士长 / 对峙', category: 'enemy', affinity: 22, hostility: 68, comment: '固执得像块花岗岩，总盯着我的典籍不放。' },
          { targetId: 'char_mira', targetName: '米拉', relation: '药草学徒 / 后辈', category: 'friend', affinity: 71, hostility: 0, comment: '很让人安心的小姑娘，虽然偶尔会拿错药草瓶。' },
        ],
      }),
      createEmptyCharacter({
        id: 'char_sheryl',
        name: '雪莉尔',
        title: '观测塔首席学徒',
        accentColor: '#8fcfff',
        gender: '女',
        age: '22岁',
        height: '166cm',
        race: '人类 / 微弱精灵血统',
        personality: '外冷内热、骄傲认真、嘴硬心软，面对感情异常笨拙',
        innerThoughts: '他刚才靠过来替我拂掉肩上雪花的时候，心跳声大得简直藏不住……',
        mentalState: '外在维持首席学徒的端庄清冷，内心因重逢后的亲密进展而既羞赧又患得患失。',
        powerSystem: {
          mode: 'supernatural',
          systemName: '星象秘法（西幻环阶）',
          currentLevel: '三环高阶 · 霜星咏者',
          summary: '借银月星盘引导冰霜与星轨结界，魔力纯粹但易受寒蚀反噬。',
          milestones: [
            { time: '星历398年冬', stage: '一环 → 二环（生命层级初跃）', note: '独自完成冬至星潮校准，精神韧性翻倍' },
            { time: '星历401年夏', stage: '二环 → 三环高阶', note: '于极北裂隙封堵霜息，魔核凝成冰晶纹路' },
          ],
        },
        appearance: '白皙鹅蛋脸，银灰长发束成低马尾，浅冰蓝眼眸清冷如霜，羞窘时耳尖泛红。身穿靛蓝披肩与白衬衫短裙时身姿纤细挺拔、腰肢盈盈一握，过膝袜包裹出笔直匀称的双腿线条，整体端庄又带着少年般的利落感。',
        outfit: '她外罩观测塔制式的靛蓝鎏金滚边披肩，内搭端庄合身的白色蕾丝领衬衫，下身搭配高腰深蓝百褶短裙。双腿包裹着微透哑光的黑色丝质过膝袜，脚踏低跟复古的黑色系带小皮鞋；衣物之下贴身穿着配套的淡冰蓝蕾丝边文胸与纯棉三角内裤。手边随身携带着镶嵌极北冰晶的霜晶星咏短杖。',
        outfitComment: '观测塔的制式穿搭还算端庄保暖，就是百褶裙配过膝袜在雪风里还是稍微有点凉……绝对不是为了让他觉得好看才一直穿的。',
        background: '与主角在王都孤儿院相识，五年前独自申请调往边境观测塔，实为暗中追查压制星痕反噬的线索。',
        relationsSummary: '与主角互许心意；对绯夜高度警惕；敬重却防备莱因哈特。',
        fatefulEncounters: [
          { targetName: userName, scene: '孤儿院阁楼争抢唯一一盏油灯，打翻灯油后被院长罚抄两百遍院规。', roast: '这人居然趁院长转身时把我的那份偷偷拿去帮我抄了一半，字还写得歪歪扭扭。' },
          { targetName: '绯夜', scene: '在镇口集市采买星砂时，被对方笑着塞了一张酒馆贵宾券。', roast: '浑身酒香和蔷薇味，说话离得太近了，让人浑身不自在。' },
        ],
        privateProfile: {
          partners: [
            {
              name: userName,
              relationType: '情侣',
              physiology: '平日体温偏低，动情后耳尖至锁骨迅速泛起樱红，敏感度极高。',
              psychology: '嘴上强撑矜持，实则极度依恋对方的体温与安抚。',
              count: '6次',
              firstTime: '星历402年 · 初雪夜',
              firstDesc: '寒蚀发作时躲进他怀里取暖，不知谁先吻了上去，紧张得攥紧了他的衬衫下摆，痛过之后只剩令人发晕的暖意。',
              lastTime: '三日前 · 深夜',
              lastDesc: '在档案室桌上被他从身后吻住耳垂，根本没力气推开，差点被窗外巡夜脚步声吓哭。',
              abilityRoast: '平时看着斯斯文文的，一到床上就格外有耐心又坏心眼，非要逼我开口求他才肯继续……',
            },
          ],
          preferences: '喜欢十指相扣的正面拥抱，偏好对方在耳边低声哄慰与温柔慢节奏。',
          weaknesses: '耳尖、后腰窝以及大腿内侧一碰就会轻颤发软。',
          scent: '清冷初雪松针味中夹着一丝极淡的热可可奶香。',
          body: {
            nakedFull: '通体肌肤如冷玉般白皙细腻，肩胛骨小巧精致，腰臀过渡柔和流畅，动情时胸口与膝盖会透出浅淡粉晕。',
            breasts: '大小匀称挺翘（约 C 罩杯），形状圆润饱满，手感柔软微凉。',
            nipples: '娇小淡樱粉色，遇冷或被轻捻后会迅速挺立变深。',
            hips: '紧致微翘，线条轻盈流畅，掌心按压时会微微泛红。',
            vagina: '粉嫩紧致，羞怯时依然极易湿润，褶皱细腻敏感，包容感极强。',
            anus: '未曾开发，紧闭呈浅淡粉褐色，稍微触碰便会羞窘夹紧。',
            feet: '36码纤巧玉足，足弓优美纤细，脚趾圆润泛着淡粉，褪去黑色过膝袜后透着微凉细腻的雪白肌肤与淡淡暖香。',
          },
        },
        inventory: {
          clothing: [
            { id: 'sc1', name: '靛蓝鎏金滚边披肩', qty: 1, tag: '穿戴中', desc: '观测塔制式毛呢披肩，绣有星轨暗纹' },
            { id: 'sc2', name: '白色蕾丝领衬衫', qty: 1, tag: '穿戴中', desc: '端庄合身的细棉长袖衬衫，领口与袖口饰小蕾丝' },
            { id: 'sc3', name: '深蓝百褶短裙', qty: 1, tag: '穿戴中', desc: '高腰及膝上三寸，走动时裙摆轻盈利落' },
            { id: 'sc4', name: '淡冰蓝蕾丝边文胸', qty: 1, tag: '贴身内衣', desc: '纯棉薄杯款，罩杯边缘缀一圈细巧白蕾丝与小蝴蝶结' },
            { id: 'sc5', name: '淡冰蓝纯棉三角内裤', qty: 1, tag: '贴身内裤', desc: '与文胸配套，轻软透气，裤腰前侧有同色小丝结' },
            { id: 'sc6', name: '黑色丝质过膝袜', qty: 1, tag: '袜类', desc: '微透哑光天鹅绒过膝袜，袜口贴合大腿勾勒微凹绝对领域' },
            { id: 'sc7', name: '黑色系带小皮鞋', qty: 1, tag: '鞋履', desc: '低跟圆头复古牛皮鞋，鞋跟踏在石阶上清脆利落' },
            { id: 'sc8', name: '象牙白丝质细肩带睡裙', qty: 1, tag: '睡衣', equipped: false, desc: '叠放在观测塔宿舍枕边的轻薄真丝睡裙，裙摆缀着细蕾丝' },
            { id: 'sc9', name: '白色蕾丝边及膝袜', qty: 1, tag: '袜类', equipped: false, desc: '备用纯棉白袜，穿戴时自动替换黑色丝质过膝袜' },
            { id: 'sc10', name: '银灰绒面厚呢大衣', qty: 1, tag: '外套', slot: 'outer', equipped: false, desc: '极寒雪夜才换上的及膝厚大衣，穿戴时自动替换靛蓝披肩' },
          ],
          equipment: [
            { id: 'seq1', name: '霜晶星咏短杖', qty: 1, tag: '单手武器', slot: 'weapon_1h', desc: '白银镶嵌极北冰晶的单手法杖，可增幅三环冰霜秘法' },
            { id: 'seq2', name: '银月双手长杖', qty: 1, tag: '双手武器', slot: 'weapon_2h', equipped: false, desc: '观测塔仪典用双手长法杖，装备后将自动卸下短杖' },
          ],
          items: [{ id: 'si1', name: '旧发带', qty: 1, tag: '珍藏', desc: '五年前送的淡蓝丝带' }],
          props: [{ id: 'sp1', name: '银月星盘', qty: 1, tag: '法器', desc: '用于校准星潮与释放冰霜结界' }],
          skills: [{ id: 'ss1', name: '霜辉屏障', qty: 1, tag: '精通', desc: '瞬发寒冰护盾' }],
        },
        bonds: [
          { targetId: 'user', targetName: userName, relation: '青梅竹马 / 恋人', category: 'love', affinity: 91, hostility: 8, comment: '一走五年连封正经信都不写，偏偏我还是拿你一点办法都没有。' },
          { targetId: 'char_feiye', targetName: '绯夜', relation: '情敌预警 / 试探', category: 'enemy', affinity: 18, hostility: 74, comment: '那只狐狸每次说话都要靠那么近。' },
          { targetId: 'char_mira', targetName: '米拉', relation: '邻居妹妹', category: 'friend', affinity: 76, hostility: 0, comment: '很乖的孩子，热可可确实煮得很好喝。' },
        ],
        diaries: [{
          id: 'demo_diary_1', title: '雪松、热可可与没送出去的伞', dateLabel: '星历402年 · 霜降夜 · 小雪',
          createdAt: '示例日记', moods: ['sour', 'sweet', 'secret'], pinned: true,
          content: '今晚的雪下得比星盘推演的早了半个小时。\n\n本来只是照例去塔底锁门，结果一抬头就看见那个家伙站在屋檐下拍风衣上的雪。五年没见，话到嘴边最后居然只憋出一句“门要锁了，还不进来”。\n\n临走前我还是偷偷往他桌角放了一杯热可可，按他以前喜欢的口味少放了半勺糖。',
          comments: [
            { id: 'dcm_demo_1', authorId: 'user', authorName: userName, relation: '青梅竹马 / 恋人', category: 'love', timeLabel: '次日清晨 · 页边批注', content: '那杯热可可我喝完了，甜度刚好。下次别站在门口装凶，进来一起烤火吧。' },
            { id: 'dcm_demo_2', authorId: 'char_mira', authorName: '米拉', relation: '邻居妹妹', category: 'friend', timeLabel: '午后路过', content: '哇——原来雪莉尔姐姐买肉桂可可豆是给前辈煮的呀！难怪还特意问我怎么控糖！' },
            { id: 'dcm_demo_3', authorId: 'char_feiye', authorName: '绯夜', relation: '情敌预警 / 试探', category: 'enemy', timeLabel: '深夜偷看', content: '五年没见就憋出一句锁门？小冰山这嘴硬的毛病，真是比陈年烈酒还有意思呢～' },
          ],
        }],
      }),
      createEmptyCharacter({
        id: 'char_feiye',
        name: '绯夜',
        title: '「夜蔷薇」酒馆老板娘',
        accentColor: '#ff9ec8',
        gender: '女',
        age: '26岁（自称）',
        height: '171cm',
        race: '神秘混血',
        personality: '慵懒从容、游刃有余、嘴毒又爱逗人，极度护短',
        innerThoughts: '有趣的小书记官，逗弄那个冰山小姑娘的反应实在太好玩了。',
        mentalState: '微醺惬意，对各路势力游刃有余，但偶有旧事阴影掠过眼底。',
        powerSystem: {
          mode: 'supernatural',
          systemName: '影魅血脉',
          currentLevel: '觉醒中期 · 暗香织网',
          summary: '以气味与微弱幻术影响常人判断，擅长隐匿与暗器毒针。',
          milestones: [
            { time: '星历396年', stage: '血脉初醒', note: '脱离王都家族联姻后于暗巷觉醒夜视与魅息' },
            { time: '星历400年秋', stage: '初醒 → 觉醒中期', note: '执掌银松镇地下情报网，以心念凝丝侦听' },
          ],
        },
        appearance: '明艳大气，波浪酒红长发垂落肩头，右眼角一点泪痣，琥珀金瞳总带着微醺笑意。身穿酒红高开叉丝绒长裙时身材高挑曼妙、曲线极具成熟张力，腰肢纤柔而步态摇曳生姿。',
        outfit: '她身着一袭贴身收腰鱼尾剪裁的酒红高开叉丝绒长裙，臂弯与颈间点缀着黑纱披帛与鎏金颈环。高开叉裙摆下隐约透出黑色超薄蕾丝边长筒丝袜，脚踏八厘米细跟的酒红漆皮高跟鞋；内层贴身穿着法式暗纹黑色半透蕾丝聚拢文胸与系带蕾丝丁字内裤。裙摆暗袋与发簪处藏有淬麻蔷薇银针。',
        outfitComment: '开叉剪得恰到好处，既方便晃酒杯，也方便随时摸到藏在腿侧的银针——唯一麻烦的是站一整晚脚背有点酸。',
        background: '名义上是王都落魄伯爵维克托的妻子，实则分居多年、独自掌控银松镇半数地下情报网的神秘女人，三年前买下夜蔷薇酒馆。（此角色演示背面「复数对象下拉条 + 夫妻/炮友/强迫身份标注」）',
        relationsSummary: '与名义丈夫维克托维持冷淡夫妻关系；暗中与多人纠缠；与莱因哈特是旧日宿敌。',
        fatefulEncounters: [
          { targetName: userName, scene: '雨夜酒馆打烊前推门而入的湿漉漉书记官，警惕地盯着酒杯不敢喝。', roast: '像只淋湿的警觉黑猫，稍微凑近耳朵说话就能红透脖子。' },
          { targetName: '莱因哈特', scene: '五年前北境星渊溃堤后的临时审讯室，银甲骑士的剑尖抵在她喉前。', roast: '一身铁锈味和教条味，偏偏眼神比谁都藏着火。' },
        ],
        privateProfile: {
          partners: [
            {
              name: '维克托',
              relationType: '夫妻',
              physiology: '敷衍配合居多，身体始终保持几分抽离感。',
              psychology: '政治联姻下的名义丈夫，早已毫无爱意，只剩利益牵扯。',
              count: '14次',
              firstTime: '星历395年 · 新婚夜',
              firstDesc: '王都伯爵府主卧，例行公事般的礼节性圆房，全程连烛火都没熄灭。',
              lastTime: '星历399年 · 王都冬宴后',
              lastDesc: '为敷衍家族长辈在偏厅短暂应付一次，事后次日便启程返回边境。',
              abilityRoast: '急躁又自负，不到一刻钟就草草收场，还总自我感觉良好。',
            },
            {
              name: '卡尔文',
              relationType: '炮友',
              physiology: '熟悉彼此节奏，放松且容易获得身体愉悦。',
              psychology: '各取所需的地下商会搭档，绝不谈感情。',
              count: '9次',
              firstTime: '星历400年 · 交易庆功夜',
              firstDesc: '谈成北境走私航线后在酒窖微醺发生关系，干脆利落。',
              lastTime: '上月 · 满月夜',
              lastDesc: '交接完密信在二楼厢房缠绵两小时，天亮前各自离开。',
              abilityRoast: '体力尚可，懂得照顾前戏，可惜话太密，总爱在床尾谈货款分成。',
            },
            {
              name: '莱因哈特',
              relationType: '强迫',
              physiology: '抗拒中混杂着危险的战栗，事后腰侧与手腕常留青紫指痕。',
              psychology: '恨意与复杂屈辱交织，表面仍笑得讥讽，暗地记着每一笔账。',
              count: '2次',
              firstTime: '星历401年 · 暴雨搜查夜',
              firstDesc: '他借口搜查违禁星器将她按在酒馆后院书架上，无视冷笑与挣扎强行占有。',
              lastTime: '两周前 · 深夜地窖',
              lastDesc: '对峙失控后被反剪双手压在橡木桶边强迫索取，临走前连甲胄扣子都系得一丝不苟。',
              abilityRoast: '野蛮粗暴得像头失控的骑士战马，力气大得吓人，完事后又摆出那副圣洁愧疚的臭脸，真让人想捅他一刀。',
            },
          ],
          preferences: '偏爱掌控主动权、红酒助兴与带有轻微疼痛感的啃咬。',
          weaknesses: '锁骨下方泪痣对应处、腰窝以及被握住脚踝时的失衡感。',
          scent: '浓郁夜蔷薇花香混着陈年红酒与一丝微苦烟草味。',
          body: {
            nakedFull: '修长丰腴的沙漏型成熟躯体，肌肤呈温润象牙白，腰细腿长，锁骨与大腿内侧偶有暧昧红痕。',
            breasts: '丰满傲人（约 E 罩杯），自然下垂弧度极具肉感与弹性。',
            nipples: '嫣红饱满，敏感易充血，被唇舌包裹时会发出慵懒低吟。',
            hips: '圆润饱满、肉感十足，起伏曲线极富冲击力。',
            vagina: '成熟温热，花瓣色泽偏深玫瑰粉，爱液丰沛，收缩力收放自如。',
            anus: '偶有轻度挑逗但仍极紧致，色泽淡褐微粉，轻易不许人触碰。',
            feet: '37码修长白皙玉足，脚踝纤细骨感，足背线条优雅流畅，脚趾甲涂着微暗酒红蔻丹，脱下细跟高跟鞋时透着慵懒诱惑。',
          },
        },
        inventory: {
          clothing: [
            { id: 'fc1', name: '酒红高开叉丝绒长裙', qty: 1, tag: '穿戴中', desc: '贴身收腰鱼尾剪裁，开叉至大腿中上段' },
            { id: 'fc2', name: '黑纱披帛与鎏金颈环', qty: 1, tag: '穿戴中', desc: '轻薄半透黑纱搭在臂弯，颈环暗嵌微雕蔷薇纹' },
            { id: 'fc3', name: '黑色半透蕾丝聚拢文胸', qty: 1, tag: '贴身内衣', desc: '法式蔷薇暗纹蕾丝薄纱，细肩带微露成熟沟壑' },
            { id: 'fc4', name: '黑色系带蕾丝丁字内裤', qty: 1, tag: '贴身内裤', desc: '两侧细丝带蝴蝶结可轻易解开，防止高开叉长裙勒出痕迹' },
            { id: 'fc5', name: '黑色超薄蕾丝边长筒丝袜', qty: 1, tag: '袜类', desc: '硅胶防滑蕾丝袜口隐没于裙摆高开叉之下，隐约透出白皙肤色' },
            { id: 'fc6', name: '酒红漆皮细跟高跟鞋', qty: 1, tag: '鞋履', desc: '八厘米细跟尖头款，走动时在木地板上敲出慵懒节拍' },
            { id: 'fc7', name: '墨黑真丝半透睡袍', qty: 1, tag: '睡袍', equipped: false, desc: '挂在酒馆二楼屏风上的系带长睡袍，带着淡淡夜蔷薇熏香' },
          ],
          equipment: [
            { id: 'feq1', name: '淬麻蔷薇银针', qty: 12, tag: '暗器', slot: 'ammo_hidden', desc: '缝藏在长裙暗袋与发簪内的细长银针，不占双手' },
            { id: 'feq2', name: '雕花象牙柄袖剑', qty: 1, tag: '单手武器', slot: 'weapon_1h', equipped: false, desc: '轻巧锋利的防身细剑，可与暗器同时佩戴，或再双持一把单手武器' },
            { id: 'feq3', name: '夜蔷薇双匕', qty: 1, tag: '双持武器', slot: 'weapon_2h', equipped: false, desc: '成对淬银雕花匕首，占满双手，不可再与袖剑双持（不冲突暗器）' },
          ],
          items: [{ id: 'fi1', name: '雕花烟斗', qty: 1, tag: '常用', desc: '装的是宁神蔷薇草' }],
          props: [{ id: 'fp1', name: '暗号火漆印', qty: 1, tag: '情报', desc: '调动地下信使的信物' }],
          skills: [{ id: 'fs1', name: '察言观色', qty: 1, tag: '大师', desc: '能从细微停顿判断谎言' }],
        },
        bonds: [
          { targetId: 'user', targetName: userName, relation: '有趣客人 / 交易', category: 'love', affinity: 68, hostility: 15, comment: '耳朵后面还是红了哦。' },
          { targetId: 'char_sheryl', targetName: '雪莉尔', relation: '爱逗弄的小冰山', category: 'complex', affinity: 42, hostility: 36, comment: '护食护得像只炸毛的白猫。' },
          { targetId: 'char_reinhard', targetName: '莱因哈特', relation: '旧日仇敌', category: 'enemy', affinity: 10, hostility: 85, comment: '别踏进我酒馆后院半步。' },
        ],
        diaries: [{
          id: 'demo_diary_feiye_1', title: '打烊后的半杯陈酿', dateLabel: '星历402年 · 霜降夜 · 亥时',
          createdAt: '示例日记', moods: ['spicy', 'flirt', 'recent'], pinned: false,
          content: '今天酒馆新来的小书记官比想象中耐看。\n\n本来只是随手试探两句，结果观测塔那只银发小猫隔着两条街都能炸毛。至于后院门外那道令人讨厌的银甲影子……迟早有一天，我会连本带利讨回来。',
          comments: [
            { id: 'dcm_fy_1', authorId: 'char_sheryl', authorName: '雪莉尔', relation: '爱逗弄的小冰山', category: 'complex', timeLabel: '页边批注', content: '谁是炸毛的小猫了？！离他远一点！' },
            { id: 'dcm_fy_2', authorId: 'char_reinhard', authorName: '莱因哈特', relation: '旧日仇敌', category: 'enemy', timeLabel: '巡夜留痕', content: '收好你的地下信使，别再越界。' },
          ],
        }],
      }),
      createEmptyCharacter({
        id: 'char_reinhard',
        name: '莱因哈特',
        title: '银松驻防骑士长',
        accentColor: '#c9b8ff',
        gender: '男',
        age: '29岁',
        height: '189cm',
        race: '人类',
        personality: '铁面严苛、荣誉感极强、沉默寡言',
        innerThoughts: '若星潮失控，我必须先于议会做出决断。',
        mentalState: '高度紧绷克制，背负北境旧案的负罪感与对自身失控的深沉自厌。',
        powerSystem: {
          mode: 'supernatural',
          systemName: '圣辉骑士阶位',
          currentLevel: '四阶 · 誓约骑士长',
          summary: '以圣光斗气锻体御剑，兼具破魔威慑与重甲冲锋之力。',
          milestones: [
            { time: '星历397年', stage: '三阶 → 四阶（圣辉凝铠）', note: '北境星渊溃堤之战死守断桥三昼夜后突破' },
          ],
        },
        appearance: '英挺冷硬，浅金短发梳理得一丝不苟，左眉骨有一道淡银旧疤。披挂白银半身甲与黑色大氅时身形高大魁梧，宽厚肩背充满压迫感，站姿如标枪般笔直。',
        outfit: '他身披厚实防风的深黑骑士大氅与配剑长带，内里贴身穿着一丝不苟的白色亚麻衬衣，下身搭配修身耐磨的深黑毛呢马裤，贴身穿着深炭灰透气平角内裤。脚上套着吸汗粗纺的厚军用长袜，踏着镶铁护膝的绑腿战靴。胸前披挂白银雕纹半身骑士甲，双手执持秘银锻造的誓约长剑「霜断」。',
        outfitComment: '半身甲虽重了些，但在边境巡防绝不能贪图轻便；大氅下摆沾了雪泥，回营后需擦拭铭文。',
        background: '出身古老骑士世家，曾亲历五年前北境星渊溃堤惨案，自请驻防银松镇监视星潮异动。',
        relationsSummary: '严密监视主角；与绯夜爱恨纠缠且互相敌视；对雪莉尔略有前辈式关照。',
        fatefulEncounters: [
          { targetName: userName, scene: '镇门雪夜盘查进镇马车，一眼认出对方怀里的档案院火漆印。', roast: '王都派来的文官向来只懂纸上谈兵，但愿别拖后腿。' },
        ],
        privateProfile: {
          partners: [
            {
              name: '绯夜',
              relationType: '强迫',
              physiology: '精力惊人，理智崩断时侵略性极强。',
              psychology: '明知违背骑士誓言，事后却在悔恨与更深的执念间反复煎熬。',
              count: '2次',
              firstTime: '星历401年 · 暴雨搜查夜',
              firstDesc: '被她用北境旧事激怒，彻底失去冷静，在书架前强行压制占有。',
              lastTime: '两周前 · 深夜地窖',
              lastDesc: '追查密信线索时再度失控，事后独自在雪地站到天明。',
              abilityRoast: '哪怕在那种时候，她嘴里吐出的嘲讽也像淬毒的银针。',
            },
          ],
          preferences: '压抑过久后的绝对掌控欲，偏好将对方牢牢禁锢在怀中。',
          weaknesses: '对「誓言」「旧案」字眼极为敏感，耳后与旧疤附近抗拒被轻抚。',
          scent: '冷铁、雪松皂香与淡淡圣殿熏香。',
          body: {
            nakedFull: '极为健硕魁梧的战士体格，胸背肌肉厚实分明，肩腹交错数道淡白旧剑疤，古铜偏麦色肌肤散发灼热体温。',
            penis: '粗长硕大、极具压迫感，脉络贲张，持久力惊人。',
            scrotum: '沉甸厚实，包裹紧绷，毛发修整利落偏浅金棕色。',
          },
        },
        inventory: {
          clothing: [
            { id: 'rc1', name: '深黑骑士大氅与配剑长带', qty: 1, tag: '穿戴中', desc: '厚实防风毛呢披风，配双层铆钉皮质剑带' },
            { id: 'rc2', name: '深黑毛呢马裤', qty: 1, tag: '穿戴中', desc: '骑士团制式修身骑行长裤，膝内侧加厚防磨' },
            { id: 'rc3', name: '白色亚麻贴身衬衣', qty: 1, tag: '贴身内衣', desc: '穿在铠甲内衬缓冲摩擦，领口系扣一丝不苟' },
            { id: 'rc4', name: '深炭灰透气平角内裤', qty: 1, tag: '贴身内裤', desc: '骑士团制式棉麻混纺平角款，结实贴身利于长时间骑行' },
            { id: 'rc5', name: '厚军用粗纺长袜', qty: 1, tag: '袜类', desc: '吸汗耐磨深灰羊毛长袜，及小腿肚护踝防磨' },
            { id: 'rc6', name: '铁护膝绑腿战靴', qty: 1, tag: '鞋履', desc: '硬牛皮重装骑兵长靴，鞋头与靴筒镶有护铁' },
            { id: 'rc7', name: '深灰立领骑士常服外套', qty: 1, tag: '外套', equipped: false, desc: '休沐或赴议会时才换上的无甲礼服外套，目前挂在营房衣架' },
          ],
          equipment: [
            { id: 'req1', name: '誓约长剑「霜断」', qty: 1, tag: '双手武器', slot: 'weapon_2h', desc: '秘银锻造的双手骑士长剑，占满双手，可传导圣辉斗气破魔' },
            { id: 'req2', name: '白银雕纹半身骑士甲', qty: 1, tag: '身甲', slot: 'armor_body', desc: '精钢秘银混铸，胸甲刻有圣光加固铭文' },
            { id: 'req3', name: '破甲精钢战斧', qty: 1, tag: '单手武器', slot: 'weapon_1h', equipped: false, desc: '沉重锋利的单手破甲战斧，可与银誓双持或配圆盾，装备时自动卸下双手剑「霜断」' },
            { id: 'req6', name: '骑士配剑「银誓」', qty: 1, tag: '单手武器', slot: 'weapon_1h', equipped: false, desc: '标准制式单手骑士剑，可与破甲精钢战斧双持（最多 2 把单手）' },
            { id: 'req4', name: '圣辉鸢形圆盾', qty: 1, tag: '副手', slot: 'offhand', equipped: false, desc: '可与单手战斧共存的精钢副手盾，与双手剑互斥' },
            { id: 'req5', name: '黑铁重装板甲', qty: 1, tag: '身甲', slot: 'armor_body', equipped: false, desc: '防寒防破魔的重型巡防胸甲，装备时自动替换白银半身甲' },
          ],
          items: [{ id: 'ri1', name: '王庭密令封筒', qty: 1, tag: '机密', desc: '尚未拆封' }],
          props: [{ id: 'rp1', name: '圣殿骑士纹章', qty: 1, tag: '信物', desc: '可调动银松镇驻防卫队的军阶印信' }],
          skills: [{ id: 'rs1', name: '圣辉剑术', qty: 1, tag: '大师', desc: '兼具破魔与威慑' }],
        },
        bonds: [
          { targetId: 'user', targetName: userName, relation: '重点监视对象', category: 'enemy', affinity: 24, hostility: 66, comment: '越是冷静的学者越难看透底牌。' },
          { targetId: 'char_feiye', targetName: '绯夜', relation: '死敌 / 隐秘纠葛', category: 'complex', affinity: 18, hostility: 90, comment: '只差一份确凿证据。' },
        ],
      }),
      createEmptyCharacter({
        id: 'char_mira',
        name: '米拉',
        title: '镇南药草铺学徒',
        accentColor: '#9ce6d4',
        gender: '女',
        age: '20岁',
        height: '158cm',
        race: '半兽人（垂耳兔）',
        personality: '元气热心、略显迷糊、最爱甜食',
        innerThoughts: '雪莉尔姐姐今天又来买肉桂可可豆啦！',
        mentalState: '轻松愉悦，正盘算着攒够钱给奶奶换一座新的烘干炉。',
        powerSystem: {
          mode: 'wealth',
          systemName: '银松镇金镑（无超凡示例）',
          currentLevel: '小康学徒 · 存款 48 金镑 6 银币',
          summary: '普通药草铺无超凡力量，此处演示普通世界观下的财富与资产节点记录。',
          milestones: [
            { time: '星历401年春', stage: '5 金镑 → 22 金镑', note: '研制出改良肉桂暖胃茶，成冬日爆款' },
            { time: '星历402年秋', stage: '22 金镑 → 48 金镑', note: '与观测塔签下长期草药与可可豆供货单' },
          ],
        },
        appearance: '圆润可爱的笑脸，暖棕微卷短发，头顶一对毛茸茸垂耳会随心情晃动。套着奶白针织毛衣与草绿碎花围裙时显得娇小软萌、肩窄腰细，整体轻快有活力。',
        outfit: '她上身穿着奶奶手织的蓬松奶白粗线针织毛衣，身前系着塞满干花与蜂蜜糖的草绿碎花围裙，下身搭配预留兔尾圆口的棕色灯芯绒短裤。双脚套着暖杏色及踝厚羊毛袜，踩着羊羔绒滚边的棕色翻毛皮短靴；内层贴身穿着雏菊刺绣奶白无钢圈棉质文胸与小碎花纯棉三角内裤。腰侧随身带着铜柄采药小弯镰。',
        outfitComment: '奶奶织的毛衣超级暖和！围裙口袋又大又能装糖果，短裤后面的兔尾圆口也刚刚好不勒人～',
        background: '土生土长的银松镇姑娘，帮奶奶打理药草铺，最擅长烘焙可可豆与调配草药茶。（此角色演示「财富模式」与背面「无对象」私密档案）',
        relationsSummary: '很崇拜主角与雪莉尔，是镇上大家的开心果。',
        fatefulEncounters: [
          { targetName: '雪莉尔', scene: '五年前帮迷路的新学徒拎着摔散的药瓶一路跑到观测塔门口。', roast: '姐姐当时板着脸说谢谢，结果悄悄往我围裙兜里塞了两颗蜂蜜糖！' },
        ],
        privateProfile: {
          partners: [], // 无对象示例
          preferences: '尚未开窍，偶尔看恋爱小说会幻想被温柔摸头和牵手。',
          weaknesses: '头顶一对垂耳根部超级怕痒，一摸就会缩起脖子。',
          scent: '暖融融的干洋甘菊、肉桂可可与阳光晒过的毛衣味。',
          body: {
            nakedFull: '娇小柔软的少女身躯，肌肤白里透粉，四肢纤细带有一点可爱的婴儿肥。',
            breasts: '小巧柔嫩，弧度青涩。',
            nipples: '淡粉娇小，未经触碰。',
            hips: '圆润小巧，尾椎处有一团蓬松白绒短兔尾。',
            vagina: '未经人事，洁净青涩。',
            anus: '未经开发。',
            feet: '35码小巧软嫩玉足，脚趾圆滚可爱、脚心微粉怕痒，常年穿着厚羊毛袜捂得暖融融的，带着淡淡草药与奶甜气息。',
          },
        },
        inventory: {
          clothing: [
            { id: 'mc1', name: '奶白粗线针织毛衣', qty: 1, tag: '穿戴中', desc: '奶奶手织的蓬松保暖毛衣，袖口微微卷起' },
            { id: 'mc2', name: '草绿碎花围裙', qty: 1, tag: '穿戴中', desc: '棉布系带围裙，前袋塞满干花、标签纸和蜂蜜糖' },
            { id: 'mc3', name: '棕色灯芯绒短裤', qty: 1, tag: '穿戴中', desc: '后腰留有方便白色兔尾穿出的小圆口' },
            { id: 'mc4', name: '奶白无钢圈花边棉质文胸', qty: 1, tag: '贴身内衣', desc: '柔软舒适的少女纯棉款式，缀有小小雏菊刺绣' },
            { id: 'mc5', name: '奶白小碎花纯棉三角内裤', qty: 1, tag: '贴身内裤', desc: '纯棉亲肤透气，后侧同样预留贴合兔尾的松紧剪裁' },
            { id: 'mc6', name: '暖杏色及踝厚羊毛袜', qty: 1, tag: '袜类', desc: '蓬松柔软的手织粗线毛袜，踩在地板上暖烘烘的' },
            { id: 'mc7', name: '棕色绒边翻毛皮短靴', qty: 1, tag: '鞋履', desc: '靴口饰一圈奶白羊羔绒滚边，防滑平底方便进山采药' },
            { id: 'mc8', name: '浅粉小兔印花居家连衣裙', qty: 1, tag: '居家服', equipped: false, desc: '收在衣箱里的软棉长袖睡裙，洗完澡后最爱换上' },
          ],
          equipment: [
            { id: 'meq1', name: '铜柄采药小弯镰', qty: 1, tag: '单手武器', slot: 'weapon_1h', desc: '锋利轻巧的小镰刀，带皮质刀套，偶尔拿来割藤蔓防身' },
            { id: 'meq2', name: '藤编采药背篓', qty: 1, tag: '背具', slot: 'armor_back', equipped: false, desc: '轻便透气的双肩药草背篓，进山采药时背上' },
          ],
          items: [{ id: 'mi1', name: '肉桂可可豆', qty: 6, tag: '食材', desc: '限定款' }],
          props: [{ id: 'mp1', name: '急救药草包', qty: 3, tag: '恢复', desc: '常备草药' }],
          skills: [{ id: 'ms1', name: '草药辨识', qty: 1, tag: '熟练', desc: '能闻出常见草药年份' }],
        },
        bonds: [
          { targetId: 'user', targetName: userName, relation: '憧憬的前辈', category: 'friend', affinity: 79, hostility: 0, comment: '说话好温柔呀！' },
          { targetId: 'char_sheryl', targetName: '雪莉尔', relation: '最喜欢的姐姐', category: 'friend', affinity: 88, hostility: 0, comment: '装凶的时候耳朵都红红的！' },
        ],
      }),
    ],
  };
}

// =========================================================================
// SillyTavern / TauriTavern 上下文与存储
// =========================================================================

export function getSTContext() {
  for (const w of getHostWindows().slice().reverse()) {
    try {
      if (w.SillyTavern && typeof w.SillyTavern.getContext === 'function') {
        return w.SillyTavern.getContext();
      }
    } catch (_) {}
  }
  return null;
}

export function isPreviewMode() {
  return !getSTContext() || !!window.__CG_PREVIEW_MODE__ || !!getHostWin().__CG_PREVIEW_MODE__;
}

export function getUserPersonaRaw(ctx = getSTContext()) {
  try {
    const p1 = ctx?.powerUserSettings?.persona_description;
    if (p1 && String(p1).trim()) return String(p1).trim();
    const selKey = ctx?.userAvatar || ctx?.powerUserSettings?.default_persona;
    const pMap = ctx?.powerUserSettings?.persona_descriptions;
    if (selKey && pMap?.[selKey]?.description) return String(pMap[selKey].description).trim();
    const domVal = getHostDoc().querySelector('#persona_description')?.value;
    if (domVal && String(domVal).trim()) return String(domVal).trim();
  } catch (_) {}
  return '';
}

export function resolvePlayerName(ctx = getSTContext()) {
  const hw = getHostWin();
  // 先看人设文本里是否明确写了 姓名：xxx
  const personaRaw = getUserPersonaRaw(ctx);
  if (personaRaw) {
    const p = parseStructuredPersona(personaRaw, '');
    if (p.name && !isInvalidCharName(p.name)) {
      const ctxName = String(ctx?.name1 || '').trim();
      if (!ctxName || ctxName === 'User' || ctxName === 'user' || ctxName === '你' || ctxName === p.name) {
        return p.name;
      }
    }
  }
  const cands = [ctx?.name1, ctx?.chatMetadata?.user_name, ctx?.user_name, hw?.name1];
  for (const c of cands) {
    const s = String(c ?? '').trim();
    if (s && s !== '你' && s !== 'User' && s !== 'user') return s;
  }
  return String(ctx?.name1 || '你').trim() || '你';
}

export function getChatFingerprint(ctx = getSTContext()) {
  if (!ctx) return 'preview';
  const card = String(ctx.characterId ?? ctx.name2 ?? 'none');
  const cid = String(ctx.chatId || ctx.getCurrentChatId?.() || ctx.chatMetadata?.chat_id || '');
  if (cid) return `${card}::${cid}`;
  const m0 = Array.isArray(ctx.chat) ? ctx.chat[0] : null;
  const stamp = m0 ? String(m0.send_date || m0.sendDate || '') : '';
  const head = m0 ? String(m0.mes || '').replace(/\s+/g, ' ').slice(0, 24) : '';
  return `${card}::${stamp}#${head || 'empty'}`;
}

export function loadSavedModels() {
  try {
    const ls = getHostStorage();
    const raw = ls ? ls.getItem(MODEL_LIST_KEY) : null;
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) return arr;
    }
  } catch (_) {}
  return KNOWN_MODELS.slice();
}

export function saveModelList(list) {
  try {
    const ls = getHostStorage();
    const uniq = Array.from(new Set((list || []).filter(Boolean)));
    if (ls && uniq.length) ls.setItem(MODEL_LIST_KEY, JSON.stringify(uniq));
  } catch (_) {}
}

export function loadSettings() {
  const ctx = getSTContext();
  let saved = null;
  if (ctx?.extensionSettings?.[EXT_KEY]) {
    saved = ctx.extensionSettings[EXT_KEY];
  } else {
    try {
      const ls = getHostStorage();
      const raw = ls ? ls.getItem(`${EXT_KEY}_settings`) : null;
      if (raw) saved = JSON.parse(raw);
    } catch (_) {}
  }
  const merged = deepMergeSettings(DEFAULT_SETTINGS, saved || {});
  if (
    /^https?:\/\/api\.openai\.com(?:\/v1)?\/?$/i.test(String(merged.subApi?.baseUrl || '').trim()) &&
    !String(merged.subApi?.apiKey || '').trim()
  ) {
    merged.subApi.baseUrl = '';
    if (merged.subApi.model === 'gpt-4o-mini') merged.subApi.model = '';
  }
  merged.wordLimits = { ...DEFAULT_WORD_LIMITS, ...(merged.wordLimits || {}) };
  if (!['default', '300', '400', '500', '600', '700'].includes(String(merged.fontWeight))) merged.fontWeight = 'default';
  if (!['compact', 'detailed'].includes(merged.archiveDetail)) merged.archiveDetail = 'detailed';
  if (typeof merged.showImmoralMark !== 'boolean') merged.showImmoralMark = true;
  if (typeof merged.bookStowed !== 'boolean') merged.bookStowed = false;
  if (merged.bookStowSide !== 'left' && merged.bookStowSide !== 'right') merged.bookStowSide = 'right';
  if (typeof merged.bookEdgeAutoStow !== 'boolean') merged.bookEdgeAutoStow = true;
  if (typeof merged.bookHidden !== 'boolean') merged.bookHidden = false;
  return merged;
}

export function saveSettings(settings) {
  // 剔除废弃 v2.0 字段，保持存储干净
  const clean = structuredCloneSafe(settings);
  delete clean.heroBinding;
  delete clean.cotInject;
  delete clean.cotCompactMode;
  delete clean.autoSubApiInterval;
  delete clean.flipInterval;
  delete clean.bookAutoFlip;

  const ctx = getSTContext();
  if (ctx?.extensionSettings) {
    ctx.extensionSettings[EXT_KEY] = clean;
    try { ctx.saveSettingsDebounced?.(); } catch (_) {}
  }
  try {
    const ls = getHostStorage();
    if (ls) ls.setItem(`${EXT_KEY}_settings`, JSON.stringify(clean));
  } catch (_) {}
}

function getChatStorageKey(ctx = getSTContext()) {
  if (!ctx) return `${EXT_KEY}_preview_chat`;
  return `${EXT_KEY}_chat_${getChatFingerprint(ctx)}`;
}

export function getUserAvatarFromST(ctx) {
  try {
    const doc = getHostDoc();
    const domImg = doc.querySelector('#user_avatar_block .avatar.selected img, .user_avatar_block .avatar.selected img');
    if (domImg?.src && !domImg.src.includes('img/ai4.png')) return domImg.src;
    const chatUserImgs = doc.querySelectorAll('#chat .mes[is_user="true"] .avatar img');
    if (chatUserImgs.length && chatUserImgs[chatUserImgs.length - 1]?.src) {
      return chatUserImgs[chatUserImgs.length - 1].src;
    }
    if (ctx?.userAvatar) return `/User Avatars/${encodeURIComponent(ctx.userAvatar)}`;
    const hw = getHostWin();
    if (hw.user_avatar) return `/User Avatars/${encodeURIComponent(hw.user_avatar)}`;
  } catch (_) {}
  return '';
}

export function getCharAvatarFromST(charObj) {
  try {
    if (charObj?.avatar && charObj.avatar !== 'none') return `/characters/${encodeURIComponent(charObj.avatar)}`;
  } catch (_) {}
  return '';
}

export function applyParsedPersonaToUser(userChar, personaRaw, { overwrite = false } = {}) {
  if (!userChar || !personaRaw) return false;
  const p = parseStructuredPersona(personaRaw, userChar.name);
  let changed = false;
  const setIf = (obj, key, val) => {
    if (!val) return;
    if (overwrite || !String(obj[key] || '').trim()) {
      if (obj[key] !== val) { obj[key] = val; changed = true; }
    }
  };
  if (p.gender && (overwrite || !userChar.gender)) {
    if (userChar.gender !== p.gender) { userChar.gender = p.gender; changed = true; }
  }
  setIf(userChar, 'title', p.title);
  setIf(userChar, 'age', p.age);
  setIf(userChar, 'height', p.height);
  setIf(userChar, 'race', p.race);
  setIf(userChar, 'personality', p.personality);
  setIf(userChar, 'innerThoughts', p.innerThoughts);
  setIf(userChar, 'outfit', p.outfit);
  setIf(userChar, 'background', p.background);
  setIf(userChar, 'relationsSummary', p.relationsSummary);
  setIf(userChar.body, 'face', p.body.face);
  setIf(userChar.body, 'physique', p.body.physique);
  const combinedApp = [p.body.face, p.body.physique].filter(Boolean).join('；');
  if (combinedApp) setIf(userChar, 'appearance', combinedApp);
  setIf(userChar.body, 'physiology', p.body.physiology);

  for (const [cat, list] of [['clothing', p.clothing], ['equipment', p.equipment], ['items', p.items], ['skills', p.skills]]) {
    if (!list.length) continue;
    const curList = userChar.inventory[cat] || [];
    const byName = new Set(curList.map(x => x.name));
    for (const it of list) {
      if (!byName.has(it.name)) { curList.push(it); byName.add(it.name); changed = true; }
    }
    userChar.inventory[cat] = curList;
  }
  return changed;
}

export function initEmptyChatDataFromST(ctx) {
  const userName = resolvePlayerName(ctx);
  const userPersona = getUserPersonaRaw(ctx);
  const userChar = createEmptyCharacter({
    id: 'user',
    isUser: true,
    name: userName,
    avatar: getUserAvatarFromST(ctx),
    accentColor: '#f6d89c',
    gender: '',
  });
  if (userPersona) applyParsedPersonaToUser(userChar, userPersona, { overwrite: true });
  return {
    version: 10,
    lastSyncAt: 0,
    lastSyncSource: 'init',
    ignoredNames: {},
    characters: [userChar],
  };
}

export function loadChatData() {
  const ctx = getSTContext();
  let data = null;
  if (ctx?.chatMetadata?.[EXT_KEY]) {
    data = structuredCloneSafe(ctx.chatMetadata[EXT_KEY]);
  } else {
    try {
      const ls = getHostStorage();
      const raw = ls ? ls.getItem(getChatStorageKey(ctx)) : null;
      if (raw) data = JSON.parse(raw);
    } catch (_) {}
  }

  if (!data || !Array.isArray(data.characters) || data.characters.length === 0) {
    data = isPreviewMode() ? createDemoData(ctx?.name1 || '林澈') : initEmptyChatDataFromST(ctx);
  }

  // 合并旧版 deletedNames 为静默 ignoredNames
  if (!data.ignoredNames || typeof data.ignoredNames !== 'object') {
    data.ignoredNames = (data.deletedNames && typeof data.deletedNames === 'object') ? { ...data.deletedNames } : {};
  }
  delete data.deletedNames;

  ensureUserFirstAndNormalized(data, ctx);

  if (ctx && !isPreviewMode()) {
    const dirty = sanitizeLegacyChatData(data, ctx);
    if (dirty) {
      data.version = 10;
      saveChatData(data);
    }
  }
  return data;
}

export function saveChatData(data) {
  const ctx = getSTContext();
  const clean = structuredCloneSafe(data);
  clean.version = 10;
  delete clean.deletedNames;
  delete clean._lastMigrationReport;
  if (!clean.ignoredNames || typeof clean.ignoredNames !== 'object') clean.ignoredNames = {};

  if (ctx?.chatMetadata) {
    ctx.chatMetadata[EXT_KEY] = clean;
    try { ctx.saveMetadata?.(); } catch (_) { try { ctx.saveChatDebounced?.(); } catch (__) {} }
  }
  try {
    const ls = getHostStorage();
    if (ls) ls.setItem(getChatStorageKey(ctx), JSON.stringify(clean));
  } catch (_) {}
}

function sanitizeLegacyChatData(data, ctx) {
  let dirty = false;
  const activeCard = ctx?.characters?.[ctx?.characterId];
  const cardName = String(ctx?.name2 || activeCard?.name || '').trim();
  const cardIsMeta = isCardTitleNotCharacter(cardName, activeCard);
  const personaName = resolvePlayerName(ctx);
  const livePersona = getUserPersonaRaw(ctx);

  // 1. 剔除旧版误录的角色卡标题、未命名、文风提示
  const beforeLen = data.characters.length;
  data.characters = data.characters.filter(c => {
    if (c.isUser || c.id === 'user') return true;
    const nm = String(c.name || '').trim();
    const looksLikeStyle = /(写环境多于|写代价多于|不安慰.*不审判|叙事风格|文风要求)/.test(c.personality || '');
    const isCardDump = cardName && nm === cardName && (cardIsMeta || looksLikeStyle || (data.version || 1) < 3);
    if (isInvalidCharName(nm, cardName) || isCardDump) return false;
    return true;
  });
  if (data.characters.length !== beforeLen) dirty = true;

  // 2. 第 1 页永远以 {{user}} 人设预设为准（若曾被旧 v2.0 覆盖成角色卡主角，自动恢复并记录忽略）
  const user = data.characters[0];
  if (user && user.isUser) {
    if (personaName && personaName !== '你' && user.name && user.name !== personaName && livePersona) {
      const displaced = user.name;
      data.ignoredNames[displaced] = 'card_hero';
      // 把其他角色指向 displaced 的羁绊重定向回人设主角
      redirectBondsToUser(data, displaced, personaName);
      user.name = personaName;
      user.title = '';
      user.gender = '';
      user.age = '';
      user.height = '';
      user.race = '';
      user.personality = '';
      user.background = '';
      user.body = { face: '', physique: '', penis: '', feet: '', breasts: '', hips: '', vagina: '', physiology: '' };
      user.inventory = { clothing: [], equipment: [], items: [], props: [], skills: [] };
      applyParsedPersonaToUser(user, livePersona, { overwrite: true });
      dirty = true;
    } else {
      const rawBg = String(user.background || '');
      const isRawDump =
        /【(?:基础|基本|个人)信息】/.test(rawBg) ||
        (/姓名\s*[:：]/.test(rawBg) && /性别\s*[:：]/.test(rawBg));
      const srcText = livePersona || rawBg;
      if (isRawDump && srcText) {
        const p = parseStructuredPersona(srcText, user.name);
        if (p.parsedStructured) {
          user.background = p.background || '';
          user.gender = p.gender || '';
          applyParsedPersonaToUser(user, srcText, { overwrite: true });
          dirty = true;
        }
      } else if (livePersona) {
        const p = parseStructuredPersona(livePersona, user.name);
        if (p.gender && user.gender !== p.gender && ((data.version || 1) < 3 || !user.gender)) {
          user.gender = p.gender;
          dirty = true;
        }
        if (applyParsedPersonaToUser(user, livePersona, { overwrite: false })) dirty = true;
      } else if ((data.version || 1) < 3 && user.gender === '女' && !user.age && !user.height && !user.personality && !user.background) {
        user.gender = '';
        dirty = true;
      }
    }
    if (user.title === '主角 · {{user}}') { user.title = ''; dirty = true; }
  }

  return dirty;
}

export function redirectBondsToUser(data, oldHeroName, userName) {
  if (!oldHeroName || !userName || oldHeroName === userName) return;
  for (const c of data.characters || []) {
    if (c.isUser) continue;
    const seenUser = new Set();
    const nextBonds = [];
    for (const b of c.bonds || []) {
      if (b.targetName === oldHeroName) {
        b.targetId = 'user';
        b.targetName = userName;
      }
      if (b.targetName === userName) {
        if (seenUser.has(userName)) continue;
        seenUser.add(userName);
      }
      nextBonds.push(b);
    }
    c.bonds = nextBonds;
  }
}

export function ensureUserFirstAndNormalized(data, ctx = getSTContext()) {
  if (!Array.isArray(data.characters)) data.characters = [];
  if (!data.ignoredNames || typeof data.ignoredNames !== 'object') data.ignoredNames = {};
  data.characters = data.characters.map(c => createEmptyCharacter(c));

  const userIdx = data.characters.findIndex(c => c.isUser || c.id === 'user');
  if (userIdx === -1) {
    data.characters.unshift(createEmptyCharacter({
      id: 'user',
      isUser: true,
      name: resolvePlayerName(ctx),
      avatar: getUserAvatarFromST(ctx),
      accentColor: '#f6d89c',
      gender: '',
    }));
  } else if (userIdx > 0) {
    const [u] = data.characters.splice(userIdx, 1);
    u.isUser = true;
    u.id = 'user';
    data.characters.unshift(u);
  } else {
    data.characters[0].isUser = true;
    data.characters[0].id = 'user';
  }

  if (ctx && !isPreviewMode()) {
    const u = data.characters[0];
    const liveName = resolvePlayerName(ctx);
    if (liveName && (!u.name || u.name === '旅者' || u.name === '你' || u.name === 'User')) {
      u.name = liveName;
    }
    if (!u.avatar) {
      const av = getUserAvatarFromST(ctx);
      if (av) u.avatar = av;
    }
    const activeChar = ctx.characters?.[ctx.characterId];
    if (activeChar && !isCardTitleNotCharacter(activeChar.name, activeChar)) {
      const found = data.characters.find(c => !c.isUser && c.name === activeChar.name);
      if (found && !found.avatar) {
        const cav = getCharAvatarFromST(activeChar);
        if (cav) found.avatar = cav;
      }
    }
  }
}

// =========================================================================
// 正文 / 思维链 / HTML 状态栏清洗
// =========================================================================

export function stripHtmlToCleanText(html) {
  let s = String(html || '');
  if (!s) return '';
  s = s
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/<\/?(?:div|p|br|li|tr|h[1-6]|section|article|header|footer|blockquote|hr|details|summary)\b[^>]*>/gi, '\n')
    .replace(/<\/?(?:td|th)\b[^>]*>/gi, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function splitMessageBodyAndCoT(msg) {
  const rawText = String(msg?.mes || '');
  const cotParts = [];
  if (msg?.extra?.reasoning) cotParts.push(String(msg.extra.reasoning).trim());
  if (msg?.reasoning) cotParts.push(String(msg.reasoning).trim());

  let body = rawText;
  const tagPatterns = [
    /<thinking\b[^>]*>([\s\S]*?)<\/thinking>/gi,
    /<thought\b[^>]*>([\s\S]*?)<\/thought>/gi,
    /<think\b[^>]*>([\s\S]*?)<\/think>/gi,
    /<cot\b[^>]*>([\s\S]*?)<\/cot>/gi,
    /<reasoning\b[^>]*>([\s\S]*?)<\/reasoning>/gi,
    /<planning\b[^>]*>([\s\S]*?)<\/planning>/gi,
    /<scratchpad\b[^>]*>([\s\S]*?)<\/scratchpad>/gi,
    /<konatan_planning~?\b[^>]*>([\s\S]*?)<\/konatan_planning~?>/gi,
  ];
  for (const re of tagPatterns) {
    body = body.replace(re, (_, inner) => {
      if (inner && inner.trim()) cotParts.push(inner.trim());
      return '';
    });
  }

  body = body
    .replace(/<grimoire_update\b[^>]*>[\s\S]*?<\/grimoire_update>/gi, '')
    .replace(/<UpdateVariable\b[^>]*>[\s\S]*?<\/UpdateVariable>/gi, '')
    .replace(/<\/?content\b[^>]*>/gi, '');

  if (/<(?:div|style|script|table|section|details|span|button)\b/i.test(body)) {
    body = stripHtmlToCleanText(body);
  } else {
    body = body.replace(/<!--[\s\S]*?-->/g, '').replace(/\n{3,}/g, '\n\n').trim();
  }
  return { body, cot: cotParts.join('\n---\n').trim(), raw: rawText };
}

// =========================================================================
// 异步深度递归 MVU 变量读取器（核心参考《档案阁》读取逻辑）
// =========================================================================

export async function readAllHostVariables(ctx = getSTContext()) {
  const merged = {};
  const absorb = (obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    deepMergePlain(merged, obj);
  };

  try { if (ctx?.chatMetadata?.variables) absorb(ctx.chatMetadata.variables); } catch (_) {}

  try {
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (let i = Math.max(0, chat.length - 8); i < chat.length; i++) {
      const m = chat[i];
      if (!m || m.is_system) continue;
      const sid = m.swipe_id ?? 0;
      if (m.variables?.[sid]) absorb(m.variables[sid]);
      else if (m.variables?.[0]) absorb(m.variables[0]);
    }
  } catch (_) {}

  for (const w of getHostWindows()) {
    try {
      if (typeof w.getAllVariables === 'function') absorb(await Promise.resolve(w.getAllVariables()));
    } catch (_) {}
    try {
      if (typeof w.getVariables === 'function') absorb(await Promise.resolve(w.getVariables()));
    } catch (_) {}
    try {
      const th = w.TavernHelper;
      if (th && typeof th.getVariables === 'function') {
        absorb(await Promise.resolve(th.getVariables({ type: 'chat' })).catch(() => null));
        absorb(await Promise.resolve(th.getVariables({ type: 'message' })).catch(() => null));
      }
    } catch (_) {}
  }

  return merged;
}

function getStatRoot(vars) {
  if (!vars || typeof vars !== 'object') return {};
  return (vars.stat_data && typeof vars.stat_data === 'object') ? vars.stat_data : vars;
}

const SKIP_CONTAINER_RE = /^(世界|world|时间|time|天气|weather|地点|location|场景|scene|战斗|combat|载具|车辆|房车|汽车|vehicle|car|地图|map|任务|quest|mission|商店|shop|store|商城|系统|system|设置|设定|配置|settings|config|日志|log|事件|动态|记忆|memory|历史|history|状态栏|面板|规则|rule|meta|_meta|\$|__|stat_data_meta|资产|货币|money|economy|资源|物资|库存|仓库|天赋池|属性定义|模板|template)/i;
const HERO_KEYS_RE = /^(主角|玩家|主控|求生者|幸存者|本人|user|player|hero|protagonist|mc|\{\{user\}\})$/i;
const CHAR_CONTAINER_KEYS = [
  'NPC档案', '人物档案', '角色档案', '角色列表', '人物列表', 'NPC列表',
  'NPC', 'npc', 'npcs', '角色', 'characters', '人物', '同伴', '队友', '同行者',
  '队伍', '小队', '成员', 'party', 'team', 'teammates', 'members', 'companions',
  '爱人', '后宫', '攻略对象', '伙伴', 'contacts',
];
const STRONG_CHAR_MARKS = [
  '性别', 'gender', 'sex', '年龄', 'age',
  '好感', '好感度', '亲密度', 'affinity', 'affection', 'favor', '恶感', '恶感度', 'hostility',
  '性格', 'personality', '外貌', '外貌档案', '容貌', '面容', 'appearance',
  '心里话', '内心想法', '心声', '心理状态', 'innerThoughts',
  '身体', '身体档案', 'body', '穿着', '服装', '衣着', 'outfit',
  '职业', '身份', '头衔', 'role', 'job', 'identity',
  '关系', '关系状态', 'relationship', '关系网',
  '身高', 'height', '种族', 'race',
  '饱食', '饱食度', '水分', '口渴', '体温', '理智', 'san', '心情', '生理状态',
];
const NON_CHAR_OBJECT_MARKS = [
  '油量', '油耗', '燃料', '车速', '速度', '载重', '里程', '车况', '引擎', '轮胎',
  '单价', '价格', '售价', '攻击力', '防御力', '暴击', '冷却', '消耗', '耐久度',
  '上限', '人数上限', '成员', 'members', '队长', '坐标', '经度', '纬度', '能见度',
];

function mvuVal(obj, keys) {
  if (!obj || typeof obj !== 'object') return '';
  for (const k of keys) {
    const v = obj[k];
    if (v === undefined || v === null) continue;
    if (typeof v === 'string') {
      const s = v.trim();
      if (s && !/^(暂无|未知|无|none|null)$/i.test(s)) return s;
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      return String(v);
    } else if (Array.isArray(v) && v.length) {
      const joined = v.map(x => typeof x === 'object' && x ? String(x.名称 || x.名字 || x.name || x.描述 || x.值 || '').trim() : String(x ?? '').trim()).filter(Boolean).join('、');
      if (joined) return joined;
    } else if (typeof v === 'object') {
      const s = String(v.描述 || v.内容 || v.值 || v.状态 || v.名称 || v.文本 || v.desc || v.value || '').trim();
      if (s) return s;
    }
  }
  return '';
}

function mvuNum(obj, keys) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of keys) {
    const v = obj[k];
    if (v === undefined || v === null || v === '') continue;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'object' && v.value !== undefined && Number.isFinite(Number(v.value))) return Number(v.value);
    const m = String(v).match(/-?\d+(?:\.\d+)?/);
    if (m) return Number(m[0]);
  }
  return null;
}

function isLikelyNonChar(obj) {
  if (!obj || typeof obj !== 'object') return true;
  if (Array.isArray(obj.成员) || Array.isArray(obj.members) || (obj.成员 && typeof obj.成员 === 'object')) return true;
  if (obj.队友 && typeof obj.队友 === 'object') return true;
  let badHits = 0;
  for (const k of NON_CHAR_OBJECT_MARKS) if (obj[k] !== undefined && obj[k] !== null) badHits++;
  const hasPerson = obj.性别 !== undefined || obj.gender !== undefined || obj.好感 !== undefined || obj.好感度 !== undefined || obj.亲密度 !== undefined || obj.affinity !== undefined || obj.饱食 !== undefined || obj.饱食度 !== undefined || obj.体温 !== undefined || obj.性格 !== undefined || obj.外貌 !== undefined || obj.年龄 !== undefined || obj.职业 !== undefined;
  if (badHits >= 2 && !hasPerson) return true;
  if (obj.油量 !== undefined || obj.油耗 !== undefined || obj.车速 !== undefined || obj.引擎 !== undefined) return true;
  if (obj.单价 !== undefined && !hasPerson) return true;
  return false;
}

function countCharMarks(obj) {
  let c = 0;
  for (const k of STRONG_CHAR_MARKS) if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') c++;
  return c;
}

function extractMvuInventory(src) {
  const inv = { clothing: [], equipment: [], items: [], props: [], skills: [] };
  const pushAny = (bucket, rawVal, defaultTag) => {
    if (!rawVal) return;
    const seen = new Set(bucket.map(x => x.name));
    const addOne = (name, qty = 1, tag = defaultTag, desc = '') => {
      const nm = String(name || '').trim();
      if (!nm || /^(无|空|暂无)$/.test(nm) || nm.length > 32 || seen.has(nm)) return;
      seen.add(nm);
      bucket.push({ id: `it_m_${slugifyId(nm)}_${bucket.length}`, name: nm, qty: Number(qty) || 1, tag: String(tag || defaultTag), desc: String(desc || '').trim() });
    };
    if (typeof rawVal === 'string') rawVal.split(/[、,，;；\n]+/).forEach(s => addOne(s));
    else if (Array.isArray(rawVal)) {
      for (const it of rawVal) {
        if (!it) continue;
        if (typeof it === 'string') addOne(it);
        else if (typeof it === 'object') {
          const nm = it.名称 || it.名字 || it.name || it.技能名 || it.天赋名 || it.物品名 || it.装备名;
          if (nm) addOne(nm, it.数量 ?? it.qty ?? 1, it.tag || it.类型 || it.部位 || it.等级 || it.状态 || defaultTag, [it.desc, it.描述, it.效果, it.说明, it.代价 ? `代价:${it.代价}` : ''].filter(Boolean).join('；'));
        }
      }
    } else if (typeof rawVal === 'object') {
      for (const [k, v] of Object.entries(rawVal)) {
        if (k.startsWith('$') || k.startsWith('_') || v == null || v === '' || v === '无' || v === '空') continue;
        if (typeof v === 'string') addOne(v.length <= 20 ? v : k, 1, v.length <= 20 ? k : defaultTag, v.length > 20 ? v : '');
        else if (typeof v === 'number' && v > 0) addOne(k, v, defaultTag, '');
        else if (typeof v === 'object') {
          const nm = v.名称 || v.名字 || v.name || k;
          addOne(nm, v.数量 ?? v.qty ?? 1, v.tag || v.类型 || v.等级 || v.状态 || (nm !== k ? k : defaultTag), [v.desc, v.描述, v.效果, v.说明].filter(Boolean).join('；'));
        }
      }
    }
  };
  const r = src.inventory && typeof src.inventory === 'object' ? src.inventory : null;
  if (r) {
    pushAny(inv.clothing, r.clothing || r.服饰 || r.衣物, '穿戴中');
    pushAny(inv.equipment, r.equipment || r.武器装备 || r.武器 || r.装备 || r.护甲, '装备');
    pushAny(inv.items, r.items || r.物品, '随身');
    pushAny(inv.props, r.props || r.道具, '道具');
    pushAny(inv.skills, r.skills || r.技能, '技能');
  }
  pushAny(inv.clothing, src.服饰 || src.衣物 || src.穿戴 || src.服装, '穿戴中');
  pushAny(inv.clothing, src.贴身衣物 || src.内衣 || src.文胸 || src.胸罩 || src.抹胸 || src.肚兜 || src.underwear || src.lingerie || src.bra, '贴身内衣');
  pushAny(inv.clothing, src.内裤 || src.胖次 || src.亵裤 || src.panties || src.briefs || src.boxers, '贴身内裤');
  pushAny(inv.clothing, src.袜 || src.袜子 || src.丝袜 || src.长袜 || src.短袜 || src.socks || src.stockings, '袜类');
  pushAny(inv.clothing, src.鞋 || src.鞋子 || src.靴子 || src.鞋履 || src.shoes || src.boots, '鞋履');
  pushAny(inv.equipment, src.武器装备 || src.武器 || src.兵器 || src.装备 || src.已穿装备 || src.护甲 || src.防具 || src.equipment || src.weapons || src.armor, '装备');
  pushAny(inv.items, src.背包 || src.物品 || src.随身物品 || src.行李 || src.items || src.bag, '随身');
  pushAny(inv.props, src.道具 || src.特殊道具 || src.法器 || src.props, '道具');
  pushAny(inv.skills, src.技能 || src.天赋 || src.第一天赋 || src.第二天赋 || src.能力 || src.功法 || src.skills || src.talents, '天赋/技能');
  return (inv.clothing.length || inv.equipment.length || inv.items.length || inv.props.length || inv.skills.length) ? inv : null;
}

function buildVitalsSummary(src) {
  const parts = [];
  const hp = mvuNum(src, ['生命', '生命值', '血量', 'hp', 'HP']);
  const maxHp = mvuNum(src, ['最大生命', '生命上限', 'maxHp', 'max_hp']);
  if (hp !== null) parts.push(`生命 ${hp}${maxHp ? '/' + maxHp : ''}`);
  const hunger = mvuNum(src, ['饱食', '饱食度', '饥饿', 'hunger']);
  if (hunger !== null) parts.push(`饱食 ${hunger}`);
  const thirst = mvuNum(src, ['水分', '口渴', '口渴度', 'thirst', 'water']);
  if (thirst !== null) parts.push(`水分 ${thirst}`);
  const temp = mvuVal(src, ['体温', 'temperature', 'temp']);
  if (temp) parts.push(`体温 ${/℃|°/.test(temp) ? temp : temp + '℃'}`);
  const san = mvuNum(src, ['理智', '理智值', '精神', 'san', 'SAN']);
  if (san !== null) parts.push(`理智 ${san}`);
  const injury = mvuVal(src, ['伤势', '受伤', '负面状态', 'debuff']);
  if (injury) parts.push(`状态:${injury}`);
  return parts.join(' · ');
}

function mapRawMvuNodeToChar(name, src, { isUser = false, userName = '', cardName = '', discardedHeroName = '' } = {}) {
  const bodyObj = (src.body && typeof src.body === 'object') ? src.body
    : (src.身体档案 && typeof src.身体档案 === 'object') ? src.身体档案
    : (src.身体 && typeof src.身体 === 'object') ? src.身体 : {};

  const appearance = mvuVal(src, ['外貌', '外貌档案', '外貌描写', 'appearance']);
  let face = mvuVal(bodyObj, ['face', '脸', '面部', '面容', '容貌']) || mvuVal(src, ['脸', '面部', '面容', '容貌']);
  let physique = mvuVal(bodyObj, ['physique', '身材', '体态', '体型', '整体']) || mvuVal(src, ['身材', '体态', '体型']);
  if (appearance && !face && !physique) {
    const fArr = [], pArr = [];
    splitAppearanceSentences(appearance, fArr, pArr, { items: [], outfit: '' });
    face = fArr.join('');
    physique = pArr.join('');
    if (!face && !physique) face = appearance;
  }

  let physiology = mvuVal(bodyObj, ['physiology', '生理状态', '生理', '身体状态']) || mvuVal(src, ['生理状态', '生理', '身体状态', '当前状态']);
  const vitals = buildVitalsSummary(src);
  if (vitals) {
    physiology = physiology ? (physiology.includes(vitals.slice(0, 4)) ? physiology : `${physiology}（${vitals}）`) : vitals;
  }

  const bonds = [];
  const rawRels = src.bonds || src.关系网 || src.人际关系 || src.羁绊 || src.relations;
  if (Array.isArray(rawRels)) {
    for (const r of rawRels) {
      if (!r || typeof r !== 'object') continue;
      let tName = String(r.targetName || r.对象 || r.目标 || r.姓名 || r.target || '').trim();
      // 若关系指向被舍弃的角色卡主角，自动重定向到人设主角 {{user}}
      if (discardedHeroName && tName === discardedHeroName) tName = userName;
      if (!tName || tName === name || (tName !== userName && isInvalidCharName(tName, cardName))) continue;
      const aff = mvuNum(r, ['affinity', '好感度', '好感', '亲密度', 'affection']);
      const hos = mvuNum(r, ['hostility', '恶感度', '恶感', '敌意']);
      const rel = String(r.relation || r.类型 || r.关系 || r.type || '相识').trim();
      bonds.push({
        targetId: tName === userName ? 'user' : (r.targetId || ''),
        targetName: tName,
        relation: rel,
        category: inferBondCategory(rel, aff ?? 50, hos ?? 0, r.category),
        affinity: clamp0100(aff !== null ? (aff < 0 ? 0 : aff) : 50),
        hostility: clamp0100(hos !== null ? hos : (aff !== null && aff < 0 ? Math.abs(aff) : 0)),
        comment: String(r.comment || r.描述 || r.评价 || r.吐槽 || r.desc || '').trim(),
      });
    }
  }

  if (!isUser && userName && userName !== name) {
    const affSingle = mvuNum(src, ['好感度', '好感', '亲密度', 'affinity', 'affection', 'favor']);
    const hosSingle = mvuNum(src, ['恶感度', '恶感', '敌意', 'hostility']);
    if ((affSingle !== null || hosSingle !== null) && !bonds.some(b => b.targetName === userName)) {
      const rel = mvuVal(src, ['关系状态', '关系', '当前关系', 'relationship']) || '同行/相识';
      const affVal = affSingle !== null ? (affSingle < 0 ? 0 : affSingle) : 30;
      const hosVal = hosSingle !== null ? hosSingle : (affSingle !== null && affSingle < 0 ? Math.abs(affSingle) : 0);
      bonds.push({
        targetId: 'user',
        targetName: userName,
        relation: rel,
        category: inferBondCategory(rel, affVal, hosVal),
        affinity: clamp0100(affVal),
        hostility: clamp0100(hosVal),
        comment: mvuVal(src, ['对主角评价', '评价', '印象', '吐槽']),
      });
    }
  }

  let title = mvuVal(src, ['title', '职业', '身份', '头衔', '职位', '定位', 'role', 'job', 'identity']);
  const lv = mvuVal(src, ['等级', 'level', 'lv', '境界']);
  if (title && lv && !title.includes(lv) && lv.length <= 10) {
    title = /^\d+$/.test(lv) ? `${title} · Lv.${lv}` : `${title} · ${lv}`;
  } else if (!title && lv && lv.length <= 16) {
    title = /^\d+$/.test(lv) ? `Lv.${lv}` : lv;
  }

  return {
    id: isUser ? 'user' : (src.id || `char_${slugifyId(name)}`),
    isUser,
    name,
    title,
    gender: normalizeGender(mvuVal(src, ['gender', '性别', 'sex'])),
    age: mvuVal(src, ['age', '年龄']),
    height: mvuVal(src, ['height', '身高']),
    race: mvuVal(src, ['race', '种族', '血统', 'species']),
    personality: mvuVal(src, ['personality', '性格', '性格底色', '性格特征']),
    innerThoughts: mvuVal(src, ['innerThoughts', '心里话', '内心想法', '心声', '内心独白', '一句话', 'quote']),
    mentalState: mvuVal(src, ['mentalState', '心理状态', '心理', '心境', '情绪', '心情']),
    appearance: mvuVal(src, ['appearance', '面容', '整体外形', '外形', '外貌', '外貌档案']) || [face, physique].filter(Boolean).join('；'),
    powerSystem: (src.powerSystem && typeof src.powerSystem === 'object') ? src.powerSystem : undefined,
    fatefulEncounters: Array.isArray(src.fatefulEncounters) ? src.fatefulEncounters : undefined,
    privateProfile: (src.privateProfile && typeof src.privateProfile === 'object') ? src.privateProfile : undefined,
    outfit: mvuVal(src, ['outfit', '穿着', '服装', '衣着', '装束']),
    outfitComment: mvuVal(src, ['outfitComment', '着装评价', '穿着评价', '穿搭评价', '穿搭吐槽']),
    background: mvuVal(src, ['background', '背景', '背景经历', '生平', '身世', '过去']),
    relationsSummary: mvuVal(src, ['relationsSummary', '人物关系', '关系概述', '关系状态', '关系']),
    body: {
      face, physique,
      penis: mvuVal(bodyObj, ['penis', '鸡巴', '阴茎', '肉棒', '阳具']) || mvuVal(src, ['鸡巴']),
      feet: mvuVal(bodyObj, ['feet', '足', '足部', '脚', '双足']) || mvuVal(src, ['足', '足部']),
      breasts: mvuVal(bodyObj, ['breasts', '胸部', '胸', '乳房', '双乳']) || mvuVal(src, ['胸部']),
      hips: mvuVal(bodyObj, ['hips', '臀', '臀部', '屁股']) || mvuVal(src, ['臀', '臀部']),
      vagina: mvuVal(bodyObj, ['vagina', '穴', '小穴', '阴道', '私处']) || mvuVal(src, ['穴', '小穴']),
      physiology,
    },
    inventory: extractMvuInventory(src) || undefined,
    bonds: bonds.length ? bonds : undefined,
  };
}

export function extractMvuDataDeep(root, settings, ctx = getSTContext()) {
  if (!root || typeof root !== 'object') return { sameNameHero: null, discardedHeroName: '', characters: [] };

  const activeCard = ctx?.characters?.[ctx?.characterId];
  const cardName = String(ctx?.name2 || activeCard?.name || '').trim();
  const userName = resolvePlayerName(ctx);

  const dedicated = getByPath(root, settings?.mvuPath?.replace(/^stat_data\./, '')) || root.grimoire;
  if (dedicated && Array.isArray(dedicated.characters) && dedicated.characters.length) {
    const clean = [];
    for (const rawC of dedicated.characters) {
      if (!rawC || typeof rawC !== 'object') continue;
      const isU = !!rawC.isUser || rawC.id === 'user';
      const nm = String(rawC.name || rawC.姓名 || '').trim();
      if (isU && nm && nm !== userName) continue; // 冲突主角直接舍弃
      if (!isU && isInvalidCharName(nm, cardName)) continue;
      clean.push(mapRawMvuNodeToChar(isU ? userName : nm, rawC, { isUser: isU, userName, cardName }));
    }
    if (clean.length) return { sameNameHero: null, discardedHeroName: '', characters: clean };
  }

  // 检测角色卡/状态栏内置主角节点
  let sameNameHero = null;
  let discardedHeroName = '';
  let heroNodeRef = null;

  const heroCandidates = [
    dedicated?.主角, root.主角, root.玩家, root.主控, root.求生者, root.幸存者,
    root.player, root.hero, root.protagonist,
  ];
  if (root.人物 && typeof root.人物 === 'object' && !Array.isArray(root.人物)) {
    if (typeof (root.人物.姓名 || root.人物.名字 || root.人物.name) === 'string') heroCandidates.push(root.人物);
  }
  for (const hc of heroCandidates) {
    if (!hc || typeof hc !== 'object' || Array.isArray(hc)) continue;
    const hName = String(hc.姓名 || hc.名字 || hc.name || '').trim();
    if (hName && !isInvalidCharName(hName, cardName)) {
      heroNodeRef = hc;
      if (hName === userName) {
        // 同名无冲突：增量补充到 {{user}}
        sameNameHero = mapRawMvuNodeToChar(userName, hc, { isUser: true, userName, cardName });
      } else {
        // 异名冲突：以人设预设主角为准，直接舍弃剔除角色卡主角！
        discardedHeroName = hName;
      }
      break;
    }
  }
  // 额外检查 队伍.队长 是否指向不同名的默认主角
  if (!discardedHeroName && root.队伍 && typeof root.队伍 === 'object' && typeof root.队伍.队长 === 'string') {
    const cap = root.队伍.队长.trim();
    if (cap && cap !== userName && heroNodeRef && (heroNodeRef.姓名 === cap || heroNodeRef.name === cap)) {
      discardedHeroName = cap;
    }
  }

  const foundMap = new Map();
  const tryCollect = (keyHint, obj, inCharBox = false) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    if (obj === heroNodeRef || isLikelyNonChar(obj)) return;
    const explicitName = obj.姓名 || obj.名字 || obj.角色名 || obj.name || (inCharBox ? obj.名称 : '');
    const nm = String(explicitName || (inCharBox && !HERO_KEYS_RE.test(keyHint) ? keyHint : '') || '').trim();
    if (!nm || isInvalidCharName(nm, cardName)) return;
    if (nm === userName) return;
    if (discardedHeroName && nm === discardedHeroName) return; // 直接剔除冲突的角色卡主角
    const marks = countCharMarks(obj);
    if (inCharBox ? marks < 1 : marks < 2) return;
    const prev = foundMap.get(nm);
    foundMap.set(nm, prev ? Object.assign({}, prev, obj) : obj);
  };

  const scanBox = (box, depth = 0) => {
    if (!box || typeof box !== 'object' || depth > 3) return;
    if (Array.isArray(box)) {
      box.slice(0, 60).forEach(it => {
        if (it && typeof it === 'object') {
          tryCollect('', it, true);
          if (it.成员) scanBox(it.成员, depth + 1);
          if (it.members) scanBox(it.members, depth + 1);
        }
      });
      return;
    }
    for (const [k, v] of Object.entries(box)) {
      if (!v || typeof v !== 'object' || SKIP_CONTAINER_RE.test(k)) continue;
      if (/^(成员|队友|同伴|同行者|列表|members|list|teammates|npcs|characters)$/i.test(k)) scanBox(v, depth + 1);
      else tryCollect(k, v, true);
    }
  };

  for (const bk of CHAR_CONTAINER_KEYS) {
    if (root[bk] && typeof root[bk] === 'object' && root[bk] !== heroNodeRef) scanBox(root[bk], 0);
    if (dedicated?.[bk] && typeof dedicated[bk] === 'object') scanBox(dedicated[bk], 0);
  }

  const seen = new Set();
  let budget = 1600;
  const walk = (node, depth, insideCharBox) => {
    if (!node || typeof node !== 'object' || depth > 5 || budget <= 0 || seen.has(node) || node === heroNodeRef) return;
    seen.add(node);
    budget--;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length && i < 60; i++) {
        const it = node[i];
        if (it && typeof it === 'object') { tryCollect('', it, insideCharBox); walk(it, depth + 1, insideCharBox); }
      }
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (!v || typeof v !== 'object' || SKIP_CONTAINER_RE.test(k) || HERO_KEYS_RE.test(k)) continue;
      const isBox = CHAR_CONTAINER_KEYS.includes(k) || /^(成员|队友|同伴|角色|人物|npcs?|party|team|members)$/i.test(k);
      if (!isBox) {
        const useHint = insideCharBox || (k.length >= 2 && k.length <= 8 && countCharMarks(v) >= 2);
        tryCollect(useHint ? k : '', v, insideCharBox);
      }
      walk(v, depth + 1, insideCharBox || isBox);
    }
  };
  walk(root, 0, false);

  const characters = [];
  for (const [nm, rawObj] of foundMap.entries()) {
    characters.push(mapRawMvuNodeToChar(nm, rawObj, { userName, cardName, discardedHeroName }));
  }

  return { sameNameHero, discardedHeroName, characters };
}

function stripJsComments(str) {
  return String(str || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

export function parseUpdateVariableBlock(text) {
  if (!text) return null;
  const cleaned = stripJsComments(text);
  const asJson = safeParseJSON(cleaned);
  if (asJson && typeof asJson === 'object') return asJson;

  const obj = {};
  let hit = false;
  const callRe = /_\.(set|assign|merge|insert|add)\(\s*['"]([^'"]+)['"]\s*,\s*([\s\S]*?)\s*\)\s*;?/g;
  let m;
  while ((m = callRe.exec(cleaned)) !== null) {
    const op = m[1];
    const path = m[2].replace(/^stat_data\./, '').replace(/^grimoire\./, '');
    const val = parseLooseJsValue(m[3].trim());
    if (op === 'set' || op === 'assign' || op === 'merge') {
      const existing = getByPath(obj, path);
      if ((op === 'assign' || op === 'merge') && existing && typeof existing === 'object' && val && typeof val === 'object') deepMergePlain(existing, val);
      else setByPath(obj, path, val);
      hit = true;
    } else if (op === 'insert') {
      const existing = getByPath(obj, path);
      if (Array.isArray(existing)) existing.push(val);
      else setByPath(obj, path, [val]);
      hit = true;
    }
  }
  return hit ? obj : null;
}

function parseLooseJsValue(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try { return JSON.parse(s); } catch (_) {}
  try {
    const fixed = s
      .replace(/,\s*([}\]])/g, '$1')
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, inner) => `"${inner.replace(/"/g, '\\"')}"`)
      .replace(/([{,]\s*)([\u4e00-\u9fa5a-zA-Z_][\u4e00-\u9fa5a-zA-Z0-9_]*)\s*:/g, '$1"$2":');
    return JSON.parse(fixed);
  } catch (_) {}
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
  if (s === 'true') return true;
  if (s === 'false') return false;
  return s.replace(/^['"]|['"]$/g, '');
}

export async function extractMVUUpdateFromST(settings, currentData) {
  const ctx = getSTContext();
  if (!ctx || isPreviewMode()) return { found: false, data: currentData, source: '', added: 0, updated: 0, discardedHeroName: '' };

  const sources = [];
  const hostVars = await readAllHostVariables(ctx);
  const statRoot = structuredCloneSafe(getStatRoot(hostVars));
  if (statRoot && Object.keys(statRoot).length) sources.push('stat_data');

  const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
  let directGrimoirePatch = null;
  for (let i = Math.max(0, chat.length - 6); i < chat.length; i++) {
    const m = chat[i];
    if (!m || m.is_user || !m.mes) continue;
    const gMatch = m.mes.match(/<grimoire_update\b[^>]*>([\s\S]*?)<\/grimoire_update>/i);
    if (gMatch?.[1]) {
      const parsed = safeParseJSON(stripJsComments(gMatch[1]));
      if (parsed && Array.isArray(parsed.characters)) {
        directGrimoirePatch = parsed;
        sources.push(`grimoire#${i + 1}`);
      }
    }
    const uvMatch = m.mes.match(/<UpdateVariable\b[^>]*>([\s\S]*?)<\/UpdateVariable>/i);
    if (uvMatch?.[1]) {
      const uvObj = parseUpdateVariableBlock(uvMatch[1]);
      if (uvObj) {
        deepMergePlain(statRoot, uvObj.stat_data || uvObj);
        sources.push(`UV#${i + 1}`);
      }
    }
  }

  let patchChars = [];
  let discardedHeroName = '';
  if (directGrimoirePatch) patchChars = patchChars.concat(directGrimoirePatch.characters);

  if (statRoot && Object.keys(statRoot).length) {
    const ext = extractMvuDataDeep(statRoot, settings, ctx);
    if (ext.sameNameHero) patchChars.push(ext.sameNameHero);
    if (ext.discardedHeroName) discardedHeroName = ext.discardedHeroName;
    patchChars = patchChars.concat(ext.characters);
  }

  const working = structuredCloneSafe(currentData);
  let removedHero = false;
  if (discardedHeroName) {
    working.ignoredNames = working.ignoredNames || {};
    working.ignoredNames[discardedHeroName] = 'card_hero';
    const before = working.characters.length;
    working.characters = working.characters.filter(c => c.isUser || c.name !== discardedHeroName);
    if (working.characters.length !== before) removedHero = true;
    redirectBondsToUser(working, discardedHeroName, resolvePlayerName(ctx));
  }

  if (!patchChars.length && !removedHero) {
    return { found: false, data: currentData, source: '', added: 0, updated: 0, discardedHeroName: '' };
  }

  const { data: nextData, added, updated } = mergePatchIntoData(
    working,
    { characters: patchChars },
    settings.inventoryScope,
    { ctx, preserveUserPersona: true }
  );

  if (added === 0 && updated === 0 && !removedHero) {
    return { found: false, data: currentData, source: sources.join(' + '), added: 0, updated: 0, discardedHeroName };
  }

  nextData.lastSyncAt = Date.now();
  nextData.lastSyncSource = `MVU (${sources.slice(-2).join(' + ') || 'stat_data'})`;
  return { found: true, data: nextData, source: sources.slice(-2).join(' + '), added, updated, discardedHeroName };
}

// =========================================================================
// 世界书采集（按角色名相关性精准打分）
// =========================================================================

async function collectWorldInfoRawObjects(ctx) {
  const results = [];
  const seen = new Set();
  const push = (book, title, keys, content) => {
    const c = String(content || '').trim();
    if (!c) return;
    const sig = c.slice(0, 90);
    if (seen.has(sig)) return;
    seen.add(sig);
    results.push({
      book: String(book || ''),
      title: String(title || ''),
      keys: (Array.isArray(keys) ? keys : []).map(x => String(x || '').trim()).filter(Boolean),
      content: c,
    });
  };

  try {
    const activeChar = ctx?.characters?.[ctx?.characterId];
    const charBook = activeChar?.data?.character_book;
    if (charBook?.entries) {
      const list = Array.isArray(charBook.entries) ? charBook.entries : Object.values(charBook.entries);
      for (const e of list) if (e && e.enabled !== false && !e.disable) push('角色卡内嵌', e.comment || e.name || '', e.keys || e.key || [], e.content);
    }

    for (const w of getHostWindows()) {
      try {
        const wbNames = new Set();
        if (typeof w.getCharWorldbookNames === 'function') {
          const r = await Promise.resolve(w.getCharWorldbookNames('current')).catch(() => null);
          if (Array.isArray(r)) r.forEach(x => wbNames.add(x));
          else if (r && typeof r === 'object') Object.values(r).forEach(v => {
            if (typeof v === 'string') wbNames.add(v);
            else if (Array.isArray(v)) v.forEach(x => wbNames.add(x));
          });
        }
        if (typeof w.getWorldbook === 'function') {
          for (const bn of wbNames) {
            if (!bn) continue;
            const list = await Promise.resolve(w.getWorldbook(bn)).catch(() => null);
            const arr = Array.isArray(list) ? list : (list && typeof list === 'object' ? Object.values(list) : []);
            for (const e of arr) if (e && e.enabled !== false && !e.disable) push(bn, e.comment || e.name || '', e.keys || e.key || [], e.content);
          }
        }
      } catch (_) {}
    }

    const worldNames = new Set();
    if (activeChar?.data?.extensions?.world) worldNames.add(activeChar.data.extensions.world);
    if (ctx?.chatMetadata?.world_info) worldNames.add(ctx.chatMetadata.world_info);
    if (Array.isArray(ctx?.worldInfo)) ctx.worldInfo.forEach(w => worldNames.add(w));

    let loadWI = ctx?.loadWorldInfo;
    if (!loadWI && !window.__CG_SINGLE_FILE__) {
      try {
        const wiMod = await import('../../../../world-info.js');
        loadWI = wiMod.loadWorldInfo;
        if (Array.isArray(wiMod.selected_world_info)) wiMod.selected_world_info.forEach(w => worldNames.add(w));
      } catch (_) {}
    }
    if (typeof loadWI === 'function') {
      for (const wName of worldNames) {
        if (!wName) continue;
        try {
          const wi = await loadWI(wName);
          for (const e of (wi?.entries ? Object.values(wi.entries) : [])) {
            if (e && !e.disable && e.enabled !== false) push(wName, e.comment || e.name || '', e.key || e.keys || [], e.content);
          }
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn('[ChronicleGrimoire] 世界书读取兜底:', err);
  }
  return results;
}

export async function collectLoreForNames(ctx, names = [], maxChars = 4600) {
  const all = await collectWorldInfoRawObjects(ctx);
  if (!all.length) return { text: '', count: 0 };
  const cleanNames = (names || []).map(x => String(x || '').trim()).filter(Boolean);
  const ranked = cleanNames.length
    ? all.map(e => {
        let score = 0;
        for (const nm of cleanNames) {
          if (e.title.includes(nm)) score += 6;
          if (e.keys.some(k => k === nm || k.includes(nm) || (k.length >= 2 && nm.includes(k)))) score += 5;
          if (e.content.includes(nm)) score += 1;
        }
        return { score, e };
      }).filter(x => x.score > 0).sort((a, b) => b.score - a.score)
    : all.map(e => ({ score: 1, e }));

  const parts = [];
  let used = 0;
  for (const { e } of ranked.slice(0, 16)) {
    const slice = e.content.slice(0, Math.min(1200, maxChars - used));
    if (!slice) break;
    parts.push(`- [${e.title || e.book || '世界书'}] ${slice}`);
    used += slice.length;
    if (used >= maxChars) break;
  }
  return { text: parts.join('\n\n'), count: parts.length };
}

// =========================================================================
// 分源上下文采集
// =========================================================================

export async function collectStructuredContext(settings, targetNames = []) {
  const ctx = getSTContext();
  if (!ctx || isPreviewMode()) {
    return {
      userName: '林澈', cardName: '', personaText: '', cardDigest: '',
      loreDigest: '', storyDigest: '', mvuDigest: '', bodyOnlyDigest: '',
      stats: { charCard: 0, worldInfo: 0, messages: 0, cotCount: 0 },
    };
  }

  const src = settings.sources || DEFAULT_SETTINGS.sources;
  const userName = resolvePlayerName(ctx);
  const stats = { charCard: 0, worldInfo: 0, messages: 0, cotCount: 0 };
  const personaText = src.persona ? getUserPersonaRaw(ctx).slice(0, 2400) : '';

  let cardName = '';
  let cardDigest = '';
  if (src.charCard) {
    const cardList = [];
    if (ctx.groupId && Array.isArray(ctx.groups)) {
      const grp = ctx.groups.find(g => g.id === ctx.groupId);
      for (const av of grp?.members || []) {
        const c = ctx.characters?.find(x => x.avatar === av);
        if (c) cardList.push(c);
      }
    } else if (ctx.characters?.[ctx.characterId]) {
      cardList.push(ctx.characters[ctx.characterId]);
    }
    cardName = String(ctx.name2 || cardList[0]?.name || '').trim();
    const blocks = [];
    for (const c of cardList) {
      stats.charCard++;
      blocks.push([
        `作品/角色卡标题（⚠️不可当成人名）：${c.name}`,
        c.description ? `设定描述：\n${String(c.description).slice(0, 2400)}` : '',
        c.personality ? `卡片性格/文风备注（⚠️文风要求不可填入角色性格）：\n${String(c.personality).slice(0, 800)}` : '',
        c.scenario ? `场景背景：\n${String(c.scenario).slice(0, 900)}` : '',
      ].filter(Boolean).join('\n'));
    }
    cardDigest = blocks.join('\n\n---\n\n').slice(0, 4200);
  }

  let loreDigest = '';
  if (src.worldInfo) {
    const lore = await collectLoreForNames(ctx, targetNames, 4400);
    loreDigest = lore.text;
    stats.worldInfo = lore.count;
  }

  let mvuDigest = '';
  try {
    const sr = getStatRoot(await readAllHostVariables(ctx));
    if (sr && Object.keys(sr).length) {
      const s = JSON.stringify(sr, (k, v) => {
        if (k.startsWith('$') || k === 'crystal_palace' || k === EXT_KEY || k === 'cp_palace') return undefined;
        if (typeof v === 'string' && v.length > 340) return v.slice(0, 340) + '…';
        return v;
      }, 2);
      if (s && s !== '{}') mvuDigest = s.length > 3600 ? s.slice(0, 3600) + '\n…' : s;
    }
  } catch (_) {}

  const chatArr = Array.isArray(ctx.chat) ? ctx.chat : [];
  const depth = Math.max(1, Number(settings.historyDepth) || 14);
  const recent = chatArr.slice(-depth);
  const fullBlocks = [];
  const bodyOnlyBlocks = [];
  recent.forEach((m, idx) => {
    if (m.is_system) return;
    const floor = chatArr.length - recent.length + idx + 1;
    const speaker = m.is_user ? `${userName} (USER)` : (m.name && !isCardTitleNotCharacter(m.name) ? m.name : 'AI正文');
    const { body, cot } = splitMessageBodyAndCoT(m);
    const lines = [`[#${floor} ${speaker}]`];
    if (src.cot && cot) { stats.cotCount++; lines.push(`<思维链>\n${cot.slice(0, 1400)}\n</思维链>`); }
    if (src.chatBody && body) {
      stats.messages++;
      lines.push(body.slice(0, 2200));
      bodyOnlyBlocks.push(`[#${floor} ${speaker}]\n${body.slice(0, 2000)}`);
    }
    if (lines.length > 1) fullBlocks.push(lines.join('\n'));
  });

  return {
    userName, cardName, personaText, cardDigest, loreDigest, mvuDigest,
    storyDigest: fullBlocks.join('\n\n').slice(-16000),
    bodyOnlyDigest: bodyOnlyBlocks.join('\n\n').slice(-11000),
    stats,
  };
}

export async function collectFullContext(settings, focusNames = []) {
  const sc = await collectStructuredContext(settings, focusNames);
  return {
    userName: sc.userName,
    digest: [
      sc.personaText ? `【{{user}} 人设（${sc.userName}）】\n${sc.personaText}` : '',
      sc.cardDigest ? `【角色卡背景参考】\n${sc.cardDigest}` : '',
      sc.loreDigest ? `【相关世界书设定】\n${sc.loreDigest}` : '',
      sc.mvuDigest ? `【实时状态栏变量】\n${sc.mvuDigest}` : '',
      sc.storyDigest ? `【最近聊天正文与思维链】\n${sc.storyDigest}` : '',
    ].filter(Boolean).join('\n\n====================\n\n'),
    stats: sc.stats,
  };
}

// =========================================================================
// MVU 规则提示词注入（带字数要求；不注入任何未要求的防OOC文本）
// =========================================================================

export function getEffectiveMvuRulePrompt(settings) {
  return applyWordLimitsToMvuPrompt(settings.mvuRulePrompt || DEFAULT_MVU_RULE_PROMPT, settings.wordLimits, settings.archiveDetail);
}

export function syncMVUPromptInjection(settings) {
  const ctx = getSTContext();
  if (!ctx || typeof ctx.setExtensionPrompt !== 'function') return;
  const promptType = ctx.extension_prompt_types?.IN_CHAT ?? 1;
  const role = ctx.extension_prompt_roles?.SYSTEM ?? 0;
  const depth = Math.max(0, Number(settings.mvuInjectDepth) || 2);
  const shouldInject = settings.mvuAutoInject && (settings.recordMode === 'mvu' || settings.recordMode === 'hybrid');
  try {
    ctx.setExtensionPrompt(EXT_KEY, shouldInject ? getEffectiveMvuRulePrompt(settings) : '', promptType, depth, false, role);
    // 清理废弃 v2.0.0 遗留的 cot 注入槽位
    ctx.setExtensionPrompt(`${EXT_KEY}_cot`, '', promptType, depth, false, role);
  } catch (err) {
    console.warn('[ChronicleGrimoire] MVU 提示词注入失败:', err);
  }
}

// =========================================================================
// 副 API (OpenAI 兼容接口) — 两阶段防污染精准检索
// =========================================================================

export function isSubApiReady(settings) {
  const sub = settings?.subApi;
  if (!sub) return false;
  const base = String(sub.baseUrl || '').trim();
  const model = String(sub.model || '').trim();
  if (!base || !model) return false;
  if (String(sub.apiKey || '').trim()) return true;
  return /localhost|127\.0\.0\.1|192\.168\.|10\.\d+\./i.test(base);
}

async function safeApiFetch(url, options, actionName = '副 API 请求') {
  try {
    return await fetch(url, options);
  } catch (err) {
    const raw = String(err?.message || err || '');
    if (/failed to fetch|load failed|networkerror|cors/i.test(raw)) {
      throw new Error(`${actionName}网络/跨域失败：请检查 Base URL、网络或中转站 CORS 跨域设置`);
    }
    throw new Error(`${actionName}异常：${raw.slice(0, 180)}`);
  }
}

export async function callOpenAICompatible(subApi, messages, { maxTokens, temperature } = {}) {
  const baseUrl = String(subApi.baseUrl || '').trim().replace(/\/+$/, '');
  if (!baseUrl) throw new Error('请先在设置中心填写副 API Base URL');
  if (!subApi.model?.trim()) throw new Error('请先在设置中心填写或选择模型名称');
  const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
  const headers = { 'Content-Type': 'application/json' };
  if (subApi.apiKey?.trim()) headers['Authorization'] = `Bearer ${subApi.apiKey.trim()}`;

  const resp = await safeApiFetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: subApi.model.trim(),
      messages,
      temperature: temperature ?? (Number(subApi.temperature) || 0.25),
      max_tokens: maxTokens ?? (Number(subApi.maxTokens) || 3200),
    }),
  }, '副 API 调用');

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`副 API 返回 ${resp.status}: ${errText.slice(0, 220)}`);
  }
  const json = await resp.json();
  const content = json?.choices?.[0]?.message?.content;
  if (!content) throw new Error('副 API 返回内容为空');
  return content;
}

export async function fetchSubApiModels(subApi) {
  const baseUrl = String(subApi.baseUrl || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
  if (!baseUrl) throw new Error('请先填写 Base URL');
  const headers = {};
  if (subApi.apiKey?.trim()) headers['Authorization'] = `Bearer ${subApi.apiKey.trim()}`;
  const resp = await safeApiFetch(`${baseUrl}/models`, { headers }, '拉取模型');
  if (!resp.ok) throw new Error(`拉取模型失败 (${resp.status})`);
  const json = await resp.json();
  const list = (Array.isArray(json?.data) ? json.data : []).map(x => x.id).filter(Boolean).sort();
  if (list.length) saveModelList(list);
  return list;
}

function estimateTokens(wordLimits, charCount, configuredMax) {
  const wl = { ...DEFAULT_WORD_LIMITS, ...(wordLimits || {}) };
  const perChar = (Number(wl.personality) || 50) + (Number(wl.innerThoughts) || 50) + (Number(wl.mentalState) || 45) + (Number(wl.appearance) || 90) + (Number(wl.outfit) || 70) + (Number(wl.background) || 140) + (Number(wl.privatePart) || 55) * 6 + (Number(wl.bondComment) || 45) * 3 + 180;
  return Math.min(16000, Math.max(Number(configuredMax) || 3200, Math.min(12000, Math.round(perChar * Math.max(1, charCount) * 1.45))));
}

export async function runSubApiExtraction(settings, currentData) {
  if (!isSubApiReady(settings)) {
    throw new Error('请先在设置中心填写副 API Base URL、API Key 与模型');
  }
  const ctx = getSTContext();
  const working = structuredCloneSafe(currentData);
  const ignoredMap = working.ignoredNames || {};
  const existingChars = working.characters || [];
  const existingNpcNames = existingChars.filter(c => !c.isUser).map(c => c.name);
  const baseCtx = await collectStructuredContext(settings, existingNpcNames);
  const userName = baseCtx.userName;
  const cardName = baseCtx.cardName;

  // 阶段 1：仅从正文与状态栏甄别真实登场角色（绝不喂角色卡简介）
  const discoveredNames = [];
  const discardedHeroes = new Set(Object.entries(ignoredMap).filter(([, v]) => v === 'card_hero').map(([k]) => k));
  const useTwoStage = settings.subApi?.twoStageDiscover !== false;

  if (useTwoStage && (baseCtx.bodyOnlyDigest.length >= 20 || baseCtx.mvuDigest.length >= 20)) {
    const discUserMsg = [
      `【唯一主角 {{user}}】：${userName}`,
      cardName ? `【角色卡标题（⚠️不可当成人名）】：${cardName}` : '',
      `【已登记角色】：${existingNpcNames.join('、') || '无'}`,
      Object.keys(ignoredMap).length ? `【已忽略名单】：${Object.keys(ignoredMap).join('、')}` : '',
      baseCtx.mvuDigest ? `【实时状态栏变量】：\n${baseCtx.mvuDigest}` : '',
      baseCtx.bodyOnlyDigest ? `【最近聊天正文】：\n${baseCtx.bodyOnlyDigest}` : '',
      `请识别已真实登场或已在队伍/状态栏中的具名人物；若存在与 ${userName} 冲突的角色卡内置主角，标记 isCardProtagonist: true。只输出 JSON。`,
    ].filter(Boolean).join('\n\n');

    try {
      const discRaw = await callOpenAICompatible(settings.subApi, [
        { role: 'system', content: DEFAULT_DISCOVER_SYSTEM_PROMPT },
        { role: 'user', content: discUserMsg },
      ], { temperature: 0.1, maxTokens: 1000 });
      const discJson = safeParseJSON(discRaw);
      for (const item of (Array.isArray(discJson?.discovered) ? discJson.discovered : [])) {
        const nm = String(item?.name || '').trim();
        if (!nm || nm === userName || isInvalidCharName(nm, cardName)) continue;
        if (item.isCardProtagonist) {
          // 冲突的角色卡主角直接舍弃剔除
          ignoredMap[nm] = 'card_hero';
          discardedHeroes.add(nm);
          continue;
        }
        if (ignoredMap[nm]) continue;
        if (!discoveredNames.includes(nm)) discoveredNames.push(nm);
      }
    } catch (err) {
      console.warn('[ChronicleGrimoire] 阶段1角色发现兜底:', err);
    }
  }

  working.ignoredNames = ignoredMap;
  if (discardedHeroes.size) {
    working.characters = working.characters.filter(c => c.isUser || !discardedHeroes.has(c.name));
    discardedHeroes.forEach(h => redirectBondsToUser(working, h, userName));
  }

  const targetNames = Array.from(new Set([...working.characters.filter(c => !c.isUser).map(c => c.name), ...discoveredNames]));

  let loreDigest = baseCtx.loreDigest;
  let wiCount = baseCtx.stats.worldInfo;
  if (settings.sources?.worldInfo && ctx && !isPreviewMode()) {
    const lore = await collectLoreForNames(ctx, [userName, ...targetNames], 4600);
    loreDigest = lore.text;
    wiCount = lore.count;
  }

  const slimExisting = {
    characters: working.characters.map(c => ({
      id: c.id, isUser: c.isUser, name: c.name, title: c.title,
      gender: c.gender, age: c.age, height: c.height, race: c.race,
      personality: c.personality, innerThoughts: c.innerThoughts, mentalState: c.mentalState,
      powerSystem: c.powerSystem, appearance: c.appearance,
      outfit: c.outfit, outfitComment: c.outfitComment, background: c.background, relationsSummary: c.relationsSummary,
      fatefulEncounters: c.fatefulEncounters,
      privateProfile: c.privateProfile,
      inventory: settings.inventoryScope === 'user_only' && !c.isUser ? undefined : c.inventory,
      bonds: c.bonds,
    })),
  };

  const rosterLines = [
    `- ${userName}（id: "user", isUser: true，唯一主角）`,
    ...targetNames.map(nm => {
      const ex = working.characters.find(c => c.name === nm);
      return `- ${nm}（${ex ? `id: "${ex.id}"` : '新角色'}）`;
    }),
  ].join('\n');

  const extractUserMsg = [
    `【唯一主角 {{user}}】：${userName}`,
    cardName ? `【角色卡标题（⚠️不可当成人名）】：${cardName}` : '',
    discardedHeroes.size ? `【已舍弃的角色卡冲突主角（⚠️严禁输出！他人对其关系请改连向 ${userName}）】：${Array.from(discardedHeroes).join('、')}` : '',
    `【物品记录范围】：${settings.inventoryScope === 'user_only' ? 'user_only' : 'all'}`,
    formatWordLimitRules(settings.wordLimits, settings.archiveDetail),
    `【目标角色名单（严格只输出这些人）】：\n${rosterLines}`,
    `【当前已有档案 JSON】：\n${JSON.stringify(slimExisting, null, 2)}`,
    baseCtx.personaText ? `【{{user}} 原始人设预设（按字段拆解，禁止原样塞进 background）】：\n${baseCtx.personaText}` : '',
    baseCtx.mvuDigest ? `【实时状态栏变量】：\n${baseCtx.mvuDigest}` : '',
    baseCtx.cardDigest ? `【角色卡背景参考（勿把文风说明当角色性格）】：\n${baseCtx.cardDigest}` : '',
    loreDigest ? `【相关世界书设定】：\n${loreDigest}` : '',
    baseCtx.storyDigest ? `【最近聊天正文与思维链】：\n${baseCtx.storyDigest}` : '',
    `请输出增量更新后的纯 JSON（顶层包含 "characters" 数组）。`,
  ].filter(Boolean).join('\n\n');

  const maxTok = estimateTokens(settings.wordLimits, targetNames.length + 1, settings.subApi.maxTokens);
  const rawOut = await callOpenAICompatible(settings.subApi, [
    { role: 'system', content: settings.subApi.customSystemPrompt || DEFAULT_SUB_API_SYSTEM_PROMPT },
    { role: 'user', content: extractUserMsg },
  ], { maxTokens: maxTok });

  const parsed = safeParseJSON(rawOut);
  if (!parsed || !Array.isArray(parsed.characters)) {
    throw new Error('副 API 返回的 JSON 格式不符合规范，请重试');
  }

  let filtered = parsed.characters.filter(c => {
    if (!c || typeof c !== 'object') return false;
    const nm = String(c.name || '').trim();
    if (c.isUser || c.id === 'user') return !nm || nm === userName;
    if (discardedHeroes.has(nm)) return false;
    return true;
  });
  if (useTwoStage && targetNames.length > 0) {
    const allow = new Set([userName, ...targetNames]);
    const strict = filtered.filter(c => c.isUser || c.id === 'user' || allow.has(String(c.name || '').trim()));
    if (strict.length) filtered = strict;
  }

  // 把 bonds 里指向被舍弃主角的连线重定向到 userName
  for (const c of filtered) {
    if (Array.isArray(c.bonds)) {
      c.bonds.forEach(b => {
        if (b && discardedHeroes.has(String(b.targetName || '').trim())) {
          b.targetId = 'user';
          b.targetName = userName;
        }
      });
    }
  }

  const { data: nextData, added, updated } = mergePatchIntoData(
    working,
    { characters: filtered },
    settings.inventoryScope,
    { ctx, preserveUserPersona: true, overwriteRawPersona: true }
  );
  nextData.lastSyncAt = Date.now();
  nextData.lastSyncSource = `副API (${settings.subApi.model})`;
  return { data: nextData, stats: { ...baseCtx.stats, worldInfo: wiCount, added, updated } };
}

// =========================================================================
// 人物日记主动生成
// =========================================================================

export async function generateCharacterDiary({ character, allCharacters = [], moods, direction, wordCount, dateLabel, settings }) {
  const { userName, digest } = await collectFullContext(settings, [character.name]);
  const targetWc = Math.max(100, Math.min(3000, Math.round(Number(wordCount || settings.wordLimits?.diary || 500))));
  const commenters = pickRandomCommenters(character, allCharacters);
  const { systemPrompt, userPrompt } = buildDiaryPrompt({
    character, userName, moods, direction, wordCount: targetWc, dateLabel, contextDigest: digest, commenters,
  });

  let rawText = '';
  let engine = '';
  if (isSubApiReady(settings)) {
    engine = `副API · ${settings.subApi.model}`;
    rawText = await callOpenAICompatible(settings.subApi, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.85, maxTokens: Math.min(12000, Math.max(1500, Math.round(targetWc * 3.0 + commenters.length * 140))) });
  } else {
    const ctx = getSTContext();
    if (ctx && typeof ctx.generateRaw === 'function') {
      engine = '主API';
      rawText = await ctx.generateRaw({ prompt: userPrompt, systemPrompt, quietToLoud: false });
    } else if (ctx && typeof ctx.generateQuietPrompt === 'function') {
      engine = '主API';
      rawText = await ctx.generateQuietPrompt(`${systemPrompt}\n\n${userPrompt}`, false, false);
    } else if (isPreviewMode()) {
      await new Promise(r => setTimeout(r, 520));
      const topic = direction?.trim() || '今晚的微风与那些没说出口的话';
      const draftDiary = {
        id: `diary_${Date.now().toString(36)}`,
        title: `关于「${topic.slice(0, 10)}」的手记`,
        dateLabel: dateLabel?.trim() || '星历402年 · 深夜',
        createdAt: formatDateTime(new Date()),
        moods: [...moods],
        pinned: false,
        content: `（独立预览示例日记；安装到酒馆后将结合真实正文与思维链生成约 ${targetWc} 字。）\n\n夜深了，油灯轻轻晃动。脑海里反复回想着「${topic}」，干脆坐起来写几句只有自己能看见的话。\n\n想起今天的种种细节，心情五味杂陈。等明天太阳升起来，我还是会装作若无其事推开门——今晚的心跳与吐槽，就留给这本典籍替我收好吧。`,
      };
      draftDiary.comments = commenters.slice(0, 5).map((cm, idx) => {
        const mock = buildMockCommentText(cm, character, draftDiary);
        return {
          id: `dcm_${Date.now().toString(36)}_${idx}`,
          authorId: cm.id,
          authorName: cm.name,
          relation: cm.relation,
          category: cm.category,
          content: mock.content,
          timeLabel: mock.timeLabel,
        };
      });
      return draftDiary;
    } else {
      throw new Error('未配置副 API 且当前环境未暴露主 API，请在设置中心填写副 API');
    }
  }

  const parsed = safeParseJSON(rawText);
  const content = parsed?.content ? String(parsed.content).trim() : String(rawText).replace(/```[\s\S]*?```/g, '').trim();
  const parsedComments = normalizeDiaryComments(parsed?.comments, commenters, allCharacters);
  return {
    id: `diary_${Date.now().toString(36)}`,
    title: parsed?.title?.trim() || `${character.name}的私密手记`,
    dateLabel: dateLabel?.trim() || parsed?.dateLabel?.trim() || formatDateTime(new Date()),
    createdAt: formatDateTime(new Date()),
    moods: [...moods],
    engine,
    pinned: false,
    content,
    comments: parsedComments,
  };
}

export async function generateDiaryComments({ diary, character, allCharacters = [], settings }) {
  const commenters = pickRandomCommenters(character, allCharacters);
  if (!commenters.length) return [];

  if (isSubApiReady(settings)) {
    const { systemPrompt, userPrompt } = buildDiaryCommentsPrompt({ diary, character, commenters });
    const raw = await callOpenAICompatible(settings.subApi, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.9, maxTokens: 900 });
    const parsed = safeParseJSON(raw);
    const out = normalizeDiaryComments(parsed?.comments, commenters, allCharacters);
    if (out.length) return out;
  } else {
    const ctx = getSTContext();
    const { systemPrompt, userPrompt } = buildDiaryCommentsPrompt({ diary, character, commenters });
    if (ctx && typeof ctx.generateRaw === 'function') {
      const raw = await ctx.generateRaw({ prompt: userPrompt, systemPrompt, quietToLoud: false });
      const parsed = safeParseJSON(raw);
      const out = normalizeDiaryComments(parsed?.comments, commenters, allCharacters);
      if (out.length) return out;
    } else if (ctx && typeof ctx.generateQuietPrompt === 'function') {
      const raw = await ctx.generateQuietPrompt(`${systemPrompt}\n\n${userPrompt}`, false, false);
      const parsed = safeParseJSON(raw);
      const out = normalizeDiaryComments(parsed?.comments, commenters, allCharacters);
      if (out.length) return out;
    } else {
      await new Promise(r => setTimeout(r, 300));
    }
  }

  return commenters.slice(0, 5).map((cm, idx) => {
    const mock = buildMockCommentText(cm, character, diary);
    return {
      id: `dcm_${Date.now().toString(36)}_${idx}`,
      authorId: cm.id,
      authorName: cm.name,
      relation: cm.relation,
      category: cm.category,
      content: mock.content,
      timeLabel: mock.timeLabel,
    };
  });
}

export async function generateOutfitCommentAI({ character, allCharacters = [], settings }) {
  const inv = character?.inventory || {};
  const cloth = inv.clothing || [];
  const equip = inv.equipment || [];
  const equippedClothing = cloth.filter(isItemEquipped).map(x => ({ ...x, _slotLabel: getSlotLabel(inferItemSlot(x, 'clothing')) }));
  const equippedEquipment = equip.filter(isItemEquipped).map(x => ({ ...x, _slotLabel: getSlotLabel(inferItemSlot(x, 'equipment')) }));
  const unequippedNames = [...cloth, ...equip].filter(x => !isItemEquipped(x)).map(x => x.name);
  const prevOutfit = String(character?.outfit || '').trim();
  const prevComment = String(character?.outfitComment || '').trim();
  const otherComments = (allCharacters || [])
    .filter(x => x && x.id !== character?.id && x.outfitComment)
    .map(x => `${x.name}：${x.outfitComment}`);
  const otherRawComments = (allCharacters || [])
    .filter(x => x && x.id !== character?.id && x.outfitComment)
    .map(x => x.outfitComment);

  const { systemPrompt, userPrompt } = buildOutfitCommentPrompt({
    character,
    equippedClothing,
    equippedEquipment,
    unequippedNames,
    prevOutfit,
    prevComment,
    otherComments,
  });

  const parsePair = (raw) => {
    const parsed = safeParseJSON(raw);
    const outProse = String(parsed?.outfit || parsed?.overview || '').replace(/^[「“"']+|[」”"']+$/g, '').trim();
    const outComment = String(parsed?.comment || '').replace(/^[「“"']+|[」”"']+$/g, '').trim();
    if (outProse || outComment) {
      return {
        outfit: outProse ? outProse.slice(0, 260) : composeOutfitProse(character, { avoidText: prevOutfit }),
        comment: outComment ? outComment.slice(0, 140) : buildLocalOutfitComment(character, { avoidText: prevComment, otherComments: otherRawComments, forceRotate: true }),
      };
    }
    return null;
  };

  if (isSubApiReady(settings)) {
    const raw = await callOpenAICompatible(settings.subApi, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.88, maxTokens: 520 });
    const res = parsePair(raw);
    if (res) return res;
  } else {
    const ctx = getSTContext();
    if (ctx && typeof ctx.generateRaw === 'function') {
      const raw = await ctx.generateRaw({ prompt: userPrompt, systemPrompt, quietToLoud: false });
      const res = parsePair(raw);
      if (res) return res;
    } else if (ctx && typeof ctx.generateQuietPrompt === 'function') {
      const raw = await ctx.generateQuietPrompt(`${systemPrompt}\n\n${userPrompt}`, false, false);
      const res = parsePair(raw);
      if (res) return res;
    }
  }

  return {
    outfit: composeOutfitProse(character, { avoidText: prevOutfit }),
    comment: buildLocalOutfitComment(character, { avoidText: prevComment, otherComments: otherRawComments, forceRotate: true }),
  };
}

// =========================================================================
// 智能增量合并（人设主角核心字段受保护，绝不被角色卡冲突主角改名/覆写）
// =========================================================================

export function mergePatchIntoData(
  currentData,
  patch,
  inventoryScope = 'all',
  { ctx = getSTContext(), preserveUserPersona = true, overwriteRawPersona = false } = {}
) {
  const next = structuredCloneSafe(currentData);
  if (!Array.isArray(next.characters)) next.characters = [];
  if (!next.ignoredNames || typeof next.ignoredNames !== 'object') next.ignoredNames = {};

  const activeCard = ctx?.characters?.[ctx?.characterId];
  const cardName = String(ctx?.name2 || activeCard?.name || '').trim();
  const userName = next.characters[0]?.name || resolvePlayerName(ctx);
  const incoming = Array.isArray(patch?.characters) ? patch.characters : [];

  let added = 0;
  let updated = 0;

  const isValidVal = (v) => {
    if (v === undefined || v === null) return false;
    const s = String(v).trim();
    return s !== '' && !/^(暂无|暂无记录|未知|未记录|未设|未设定|无变化|无|none|null|unknown)$/i.test(s);
  };

  for (const inc of incoming) {
    if (!inc || typeof inc !== 'object') continue;
    const isU = !!inc.isUser || inc.id === 'user';
    const rawName = String(inc.name || inc.姓名 || '').trim();

    if (isU) {
      // 主角永远以人设预设主角为准；如果 incoming 的名字不同，直接舍弃！
      if (preserveUserPersona && rawName && userName && userName !== '你' && rawName !== userName) {
        next.ignoredNames[rawName] = 'card_hero';
        continue;
      }
    } else {
      if (!rawName || isInvalidCharName(rawName, cardName)) continue;
      if (next.ignoredNames[rawName]) continue;
    }

    let target = next.characters.find(c =>
      (isU && (c.isUser || c.id === 'user')) ||
      (inc.id && inc.id !== 'user' && c.id === inc.id) ||
      (rawName && c.name === rawName)
    );

    const isNew = !target;
    if (!target) {
      target = createEmptyCharacter({
        id: isU ? 'user' : (inc.id || `char_${slugifyId(rawName)}`),
        isUser: isU,
        name: isU ? userName : rawName,
        gender: '',
      });
      next.characters.push(target);
      added++;
    }

    let changed = false;
    const gNorm = normalizeGender(inc.gender);
    if (gNorm && (!target.isUser || !target.gender) && target.gender !== gNorm) {
      target.gender = gNorm;
      changed = true;
    }

    const simpleKeys = ['title', 'age', 'height', 'race', 'personality', 'innerThoughts', 'mentalState', 'appearance', 'outfit', 'outfitComment', 'background', 'relationsSummary', 'accentColor'];
    const personaCoreKeys = new Set(['age', 'height', 'race', 'personality', 'background']);

    for (const k of simpleKeys) {
      if (!isValidVal(inc[k])) continue;
      const val = String(inc[k]).trim();
      if (k === 'personality' && /(写环境多于|写代价多于|不安慰.*不审判|叙事风格)/.test(val)) continue;
      if (k === 'background' && /【(?:基础|基本)信息】.*性别\s*[:：]/.test(val)) continue;
      if (k === 'background' && overwriteRawPersona && /【(?:基础|基本)信息】/.test(target.background || '')) {
        target.background = val;
        changed = true;
        continue;
      }
      // 主角已有的人设核心字段不被外部覆盖（仅空缺时补全；穿着/心里话/关系概述可随剧情更新）
      if (target.isUser && preserveUserPersona && personaCoreKeys.has(k) && String(target[k] || '').trim()) {
        continue;
      }
      if (target[k] !== val) { target[k] = val; changed = true; }
    }

    if (inc.body && typeof inc.body === 'object') {
      for (const bk of ['face', 'physique', 'penis', 'feet', 'breasts', 'hips', 'vagina', 'physiology']) {
        if (!isValidVal(inc.body[bk])) continue;
        const val = String(inc.body[bk]).trim();
        if (target.isUser && preserveUserPersona && (bk === 'face' || bk === 'physique') && String(target.body[bk] || '').trim()) {
          continue;
        }
        if (target.body[bk] !== val) { target.body[bk] = val; changed = true; }
      }
    }

    // 力量体系 / 财富
    if (inc.powerSystem && typeof inc.powerSystem === 'object') {
      const ps = inc.powerSystem;
      if (ps.mode === 'wealth' || ps.mode === 'supernatural') {
        if (target.powerSystem.mode !== ps.mode) { target.powerSystem.mode = ps.mode; changed = true; }
      }
      for (const pk of ['systemName', 'currentLevel', 'summary']) {
        if (isValidVal(ps[pk]) && target.powerSystem[pk] !== String(ps[pk]).trim()) {
          target.powerSystem[pk] = String(ps[pk]).trim();
          changed = true;
        }
      }
      if (Array.isArray(ps.milestones) && ps.milestones.length) {
        const curMs = target.powerSystem.milestones || [];
        const sigSet = new Set(curMs.map(x => `${x.time}::${x.stage}`));
        for (const m of ps.milestones) {
          const item = { time: String(m?.time || '').trim(), stage: String(m?.stage || '').trim(), note: String(m?.note || '').trim() };
          if (!item.stage && !item.note) continue;
          const sig = `${item.time}::${item.stage}`;
          if (!sigSet.has(sig)) { curMs.push(item); sigSet.add(sig); changed = true; }
        }
        target.powerSystem.milestones = curMs;
      }
    }

    // 命运的邂逅
    if (Array.isArray(inc.fatefulEncounters) && inc.fatefulEncounters.length) {
      const curFe = target.fatefulEncounters || [];
      for (const fe of inc.fatefulEncounters) {
        let tn = String(fe?.targetName || '').trim();
        if (next.ignoredNames[tn] === 'card_hero') tn = userName;
        if (!tn && !fe?.scene) continue;
        const exist = curFe.find(x => x.targetName && x.targetName === tn);
        const scene = isValidVal(fe?.scene) ? String(fe.scene).trim() : (exist?.scene || '');
        const roast = isValidVal(fe?.roast) ? String(fe.roast).trim() : (exist?.roast || '');
        if (exist) {
          if (exist.scene !== scene || exist.roast !== roast) { exist.scene = scene; exist.roast = roast; changed = true; }
        } else {
          curFe.push({ targetName: tn, scene, roast });
          changed = true;
        }
      }
      target.fatefulEncounters = curFe;
    }

    // 背面私密档案（仅收录实际发生过关系的对象）
    if (inc.privateProfile && typeof inc.privateProfile === 'object') {
      const pp = inc.privateProfile;
      for (const tk of ['preferences', 'weaknesses', 'scent']) {
        if (isValidVal(pp[tk]) && target.privateProfile[tk] !== String(pp[tk]).trim()) {
          target.privateProfile[tk] = String(pp[tk]).trim();
          changed = true;
        }
      }
      if (pp.body && typeof pp.body === 'object') {
        for (const bk of ['nakedFull', 'breasts', 'nipples', 'hips', 'vagina', 'anus', 'feet', 'penis', 'scrotum']) {
          if (isValidVal(pp.body[bk]) && target.privateProfile.body[bk] !== String(pp.body[bk]).trim()) {
            target.privateProfile.body[bk] = String(pp.body[bk]).trim();
            changed = true;
          }
        }
      }
      if (Array.isArray(pp.partners)) {
        const curP = target.privateProfile.partners || [];
        for (const rp of pp.partners) {
          let pName = String(rp?.name || '').trim();
          if (next.ignoredNames[pName] === 'card_hero') pName = userName;
          if (!pName || /^(无|无对象|暂无|none|null)$/i.test(pName)) continue;
          const exist = curP.find(x => x.name === pName);
          if (exist) {
            if (isValidVal(rp.relationType)) {
              const nr = normalizeRelationType(rp.relationType);
              if (exist.relationType !== nr) { exist.relationType = nr; changed = true; }
            }
            for (const fk of ['physiology', 'psychology', 'count', 'firstTime', 'firstDesc', 'lastTime', 'lastDesc', 'abilityRoast']) {
              if (!isValidVal(rp[fk])) continue;
              let nextVal = String(rp[fk]).trim();
              if (fk === 'count') {
                nextVal = normalizeExactCount(nextVal);
                // 已有明确数字次数时，绝不允许被模糊文本覆写
                if (isExactCountStr(exist.count) && !isExactCountStr(nextVal)) continue;
              }
              if (nextVal && exist[fk] !== nextVal) {
                exist[fk] = nextVal;
                changed = true;
              }
            }
          } else {
            curP.push(createEmptyPrivatePartner({ ...rp, name: pName }));
            changed = true;
          }
        }
        target.privateProfile.partners = curP;
      }
    }

    // 同步旧 body 增量到 appearance / privateProfile.body（防遗漏）
    if (inc.body && typeof inc.body === 'object') {
      if (!target.appearance && (isValidVal(inc.body.face) || isValidVal(inc.body.physique))) {
        target.appearance = [inc.body.face, inc.body.physique].filter(isValidVal).map(s => String(s).trim()).join('；');
        changed = true;
      }
      for (const bk of ['breasts', 'hips', 'vagina', 'feet', 'penis']) {
        if (isValidVal(inc.body[bk]) && !target.privateProfile.body[bk]) {
          target.privateProfile.body[bk] = String(inc.body[bk]).trim();
          changed = true;
        }
      }
    }

    if (inc.inventory && typeof inc.inventory === 'object' && (inventoryScope === 'all' || target.isUser)) {
      for (const cat of ['clothing', 'equipment', 'items', 'props', 'skills']) {
        if (!Array.isArray(inc.inventory[cat]) || !inc.inventory[cat].length) continue;
        const byName = new Map((target.inventory[cat] || []).map(it => [it.name, it]));
        for (const item of inc.inventory[cat]) {
          if (!item || !isValidVal(item.name)) continue;
          const iname = String(item.name).trim();
          const prev = byName.get(iname);
          if (prev) {
            const nq = item.qty !== undefined ? (Number(item.qty) || 1) : prev.qty;
            if (nq !== prev.qty) { prev.qty = nq; changed = true; }
            if (isValidVal(item.tag) && prev.tag !== String(item.tag).trim()) { prev.tag = String(item.tag).trim(); changed = true; }
            if (isValidVal(item.desc) && prev.desc !== String(item.desc).trim()) { prev.desc = String(item.desc).trim(); changed = true; }
            if ((cat === 'clothing' || cat === 'equipment') && isValidVal(item.slot) && prev.slot !== String(item.slot).trim()) {
              prev.slot = String(item.slot).trim(); changed = true;
            }
            if ((cat === 'clothing' || cat === 'equipment') && typeof item.equipped === 'boolean' && prev.equipped !== item.equipped) {
              prev.equipped = item.equipped; changed = true;
            }
          } else {
            const entryObj = {
              id: item.id || `it_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
              name: iname,
              qty: Number(item.qty) || 1,
              tag: isValidVal(item.tag) ? String(item.tag).trim() : '',
              desc: isValidVal(item.desc) ? String(item.desc).trim() : '',
            };
            if (cat === 'clothing' || cat === 'equipment') {
              entryObj.equipped = isItemEquipped(item);
              if (isValidVal(item.slot)) entryObj.slot = String(item.slot).trim();
            }
            byName.set(iname, entryObj);
            changed = true;
          }
        }
        const mergedList = Array.from(byName.values());
        if (cat === 'clothing' || cat === 'equipment') {
          // 若本轮增量有新穿戴的条目，优先保留本轮最新穿戴项，自动卸下同部位旧项
          const newlyEquippedNames = new Set(
            inc.inventory[cat].filter(x => x && isValidVal(x.name) && isItemEquipped(x)).map(x => String(x.name).trim())
          );
          for (let mi = 0; mi < mergedList.length; mi++) {
            if (newlyEquippedNames.has(mergedList[mi].name) && isItemEquipped(mergedList[mi])) {
              mergedList[mi].equippedAt = nextEquipStamp();
              enforceEquipExclusivity(mergedList, cat, mi);
            }
          }
          enforceEquipExclusivity(mergedList, cat);
        }
        target.inventory[cat] = mergedList;
      }
    }

    if (Array.isArray(inc.bonds) && inc.bonds.length) {
      for (const b of inc.bonds) {
        if (!b || (!b.targetName && !b.targetId)) continue;
        let tName = String(b.targetName || '').trim();
        if (next.ignoredNames[tName] === 'card_hero') tName = userName;
        if (tName === target.name) continue;
        if (tName && tName !== userName && isInvalidCharName(tName, cardName)) continue;

        const exist = target.bonds.find(x => (b.targetId && x.targetId === b.targetId) || (tName && x.targetName === tName));
        const rel = isValidVal(b.relation) ? String(b.relation).trim() : (exist?.relation || '相识');
        const aff = clamp0100(b.affinity ?? exist?.affinity ?? 50);
        const hos = clamp0100(b.hostility ?? exist?.hostility ?? 0);
        const cleanBond = {
          targetId: tName === userName ? 'user' : (b.targetId || exist?.targetId || ''),
          targetName: tName || exist?.targetName || '',
          relation: rel,
          category: inferBondCategory(rel, aff, hos, b.category || exist?.category),
          affinity: aff,
          hostility: hos,
          comment: isValidVal(b.comment) ? String(b.comment).trim() : (exist?.comment || ''),
        };
        if (exist) {
          if (JSON.stringify(exist) !== JSON.stringify(cleanBond)) { Object.assign(exist, cleanBond); changed = true; }
        } else {
          target.bonds.push(cleanBond);
          changed = true;
        }
      }
    }

    if (changed) {
      target.updatedAt = Date.now();
      if (!isNew) updated++;
    }
  }

  const nameToId = new Map(next.characters.map(c => [c.name, c.id]));
  for (const c of next.characters) {
    for (const b of c.bonds) {
      if (b.targetName && nameToId.has(b.targetName)) b.targetId = nameToId.get(b.targetName);
    }
  }

  ensureUserFirstAndNormalized(next, ctx);
  return { data: next, added, updated };
}

function inferBondCategory(relation, affinity, hostility, explicit) {
  if (['love', 'friend', 'neutral', 'enemy', 'complex'].includes(explicit)) return explicit;
  const rel = String(relation || '');
  if (/仇|敌|恨|杀|死敌|宿敌/.test(rel) || (hostility >= 60 && affinity < 35)) return 'enemy';
  if (affinity >= 55 && hostility >= 45) return 'complex';
  if (/夫妻|配偶|恋人|爱|妻|夫|暗恋|暧昧|伴侣|未婚|情/.test(rel) || affinity >= 80) return 'love';
  if (/友|兄|姐|弟|妹|父|母|师|徒|盟|搭档|队友|同伴|信任|亲人/.test(rel) || affinity >= 50) return 'friend';
  return 'neutral';
}

// =========================================================================
// 通用工具
// =========================================================================

export function safeParseJSON(text) {
  if (!text) return null;
  const s = String(text).trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  for (const c of [fenced?.[1]?.trim(), s].filter(Boolean)) {
    const cleaned = c.replace(/,\s*([}\]])/g, '$1');
    try { return JSON.parse(cleaned); } catch (_) {}
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first !== -1 && last > first) {
      try { return JSON.parse(cleaned.slice(first, last + 1)); } catch (__) {}
    }
  }
  return null;
}

function getByPath(obj, path) {
  if (!obj || !path) return undefined;
  return String(path).split('.').filter(Boolean).reduce((acc, k) => (acc && typeof acc === 'object' ? acc[k] : undefined), obj);
}

function setByPath(obj, path, value) {
  const keys = String(path).split('.').filter(Boolean);
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  if (keys.length) cur[keys[keys.length - 1]] = value;
}

function deepMergePlain(dst, src, depth = 0) {
  if (!src || typeof src !== 'object' || depth > 7) return dst;
  for (const [k, v] of Object.entries(src)) {
    if (v === undefined) continue;
    if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) {
      deepMergePlain(dst[k], v, depth + 1);
    } else {
      dst[k] = structuredCloneSafe(v);
    }
  }
  return dst;
}

function clamp0100(n) {
  const x = Number(n);
  return Number.isNaN(x) ? 0 : Math.max(0, Math.min(100, Math.round(x)));
}

export function slugifyId(str) {
  const raw = String(str || 'x').trim();
  const ascii = raw.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase();
  if (ascii && ascii.length >= 2) return ascii.slice(0, 24);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < raw.length; i++) { h ^= raw.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

export function structuredCloneSafe(obj) {
  try { return structuredClone(obj); } catch (_) { return JSON.parse(JSON.stringify(obj)); }
}

export function deepMergeSettings(base, override) {
  const out = structuredCloneSafe(base);
  if (!override || typeof override !== 'object') return out;
  for (const [k, v] of Object.entries(override)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object') {
      out[k] = deepMergeSettings(out[k], v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function formatDateTime(d) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
