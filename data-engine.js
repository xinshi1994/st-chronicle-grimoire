// data-engine.js — MVU / 副API 双模数据引擎 + SillyTavern 全源上下文检索（角色卡/正文/思维链/世界书/人设）

import {
  DEFAULT_MVU_RULE_PROMPT,
  DEFAULT_SUB_API_SYSTEM_PROMPT,
  buildDiaryPrompt,
} from './prompts.js';

export const EXT_KEY = 'chronicle_grimoire_mvu';

export const DEFAULT_SETTINGS = {
  // 记录模式
  recordMode: 'hybrid', // 'mvu' | 'sub_api' | 'hybrid'
  autoRecord: true,
  inventoryScope: 'all', // 'user_only' | 'all'
  historyDepth: 12,
  sources: {
    charCard: true,
    chatBody: true,
    cot: true,
    worldInfo: true,
    persona: true,
  },
  // MVU 设置
  mvuPath: 'stat_data.grimoire',
  mvuAutoInject: false,
  mvuInjectDepth: 2,
  mvuRulePrompt: DEFAULT_MVU_RULE_PROMPT,
  // 副 API 设置
  subApi: {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
    temperature: 0.25,
    maxTokens: 2800,
    customSystemPrompt: DEFAULT_SUB_API_SYSTEM_PROMPT,
  },
  // 外观与美化
  theme: 'sapphire', // 'sapphire' | 'parchment' | 'crimson' | 'moonlight'
  fontFamily: 'serif', // 'system' | 'serif' | 'kai' | 'sans' | 'custom'
  customFont: '',
  fontSize: 14,
  panelScale: 100, // 75 - 115
  panelWidth: 920,
  // 悬浮书设置
  bookSize: 88,
  flipInterval: 3.5, // 默认 3.5 秒自动翻页
  bookFloat: true,
  bookGlow: true,
  bookAutoFlip: true,
  customCoverUrl: '',
  bookPos: null, // 兼容旧版 { x, y }
  bookPosMobile: null, // 手机端独立悬浮位置 { x, y }
  bookPosDesktop: null, // 电脑端独立悬浮位置 { x, y }
};

export function createEmptyCharacter(overrides = {}) {
  const id = overrides.id || (overrides.isUser ? 'user' : `char_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  return {
    id,
    isUser: !!overrides.isUser,
    name: overrides.name || (overrides.isUser ? '旅者' : '新角色'),
    title: overrides.title || (overrides.isUser ? '主角' : ''),
    avatar: overrides.avatar || '',
    accentColor: overrides.accentColor || '',
    gender: overrides.gender || '女',
    age: overrides.age || '',
    height: overrides.height || '',
    race: overrides.race || '',
    personality: overrides.personality || '',
    innerThoughts: overrides.innerThoughts || '',
    outfit: overrides.outfit || '',
    background: overrides.background || '',
    relationsSummary: overrides.relationsSummary || '',
    body: {
      face: '',
      physique: '',
      penis: '',
      breasts: '',
      hips: '',
      feet: '',
      vagina: '',
      physiology: '',
      ...(overrides.body || {}),
    },
    inventory: {
      clothing: Array.isArray(overrides.inventory?.clothing) ? overrides.inventory.clothing : [],
      items: Array.isArray(overrides.inventory?.items) ? overrides.inventory.items : [],
      props: Array.isArray(overrides.inventory?.props) ? overrides.inventory.props : [],
      skills: Array.isArray(overrides.inventory?.skills) ? overrides.inventory.skills : [],
    },
    bonds: Array.isArray(overrides.bonds) ? overrides.bonds : [],
    diaries: Array.isArray(overrides.diaries) ? overrides.diaries : [],
    updatedAt: overrides.updatedAt || Date.now(),
  };
}

export function createDemoData(userName = '林澈') {
  return {
    version: 1,
    lastSyncAt: Date.now(),
    lastSyncSource: 'demo',
    characters: [
      createEmptyCharacter({
        id: 'user',
        isUser: true,
        name: userName,
        title: '星垣书记官 · {{user}}',
        accentColor: '#f6d89c',
        gender: '男',
        age: '23岁',
        height: '181cm',
        race: '人类（星脉觉醒者）',
        personality: '沉静理智、洞察力敏锐，面对在意之人时总是不自觉放软态度',
        innerThoughts: '边境的星潮比古籍记载的来得更早……得尽快弄清雪莉尔瞒着我的事。',
        outfit: '深灰呢绒长风衣、银扣立领白衬衫、黑皮腰带、暗纹长裤、旧皮质短靴',
        background: '原王都档案院最年轻的书记官，因追查失落的《星辉典籍》残页被调往边境银松镇，与多年未见的青梅竹马重逢。',
        relationsSummary: '与雪莉尔是青梅竹马兼契约搭档；受绯夜关注；与莱因哈特处于亦敌亦友的微妙对峙。',
        body: {
          face: '轮廓利落清隽，黑发微碎，眼尾略狭长，灰蓝瞳孔在灯下透着冷静微光',
          physique: '肩宽腰窄的修长精瘦体型，常年奔波练出紧实线条，锁骨与手腕骨感分明',
          penis: '修长匀称，色泽健康偏淡红，脉络清晰（待剧情进一步描写补充）',
          physiology: '精神略显疲惫，左腕星痕有轻微发热感，心跳平稳',
        },
        inventory: {
          clothing: [
            { id: 'c1', name: '深灰呢绒长风衣', qty: 1, tag: '穿戴中', desc: '内衬缝有简易防风与隐匿符文' },
            { id: 'c2', name: '银扣立领衬衫', qty: 1, tag: '穿戴中', desc: '领口绣着档案院旧徽记' },
            { id: 'c3', name: '旧皮质短靴', qty: 1, tag: '穿戴中', desc: '鞋底磨损，沾着边境红泥' },
          ],
          items: [
            { id: 'i1', name: '银松镇通行徽章', qty: 1, tag: '随身', desc: '镇长签发的夜间巡行许可' },
            { id: 'i2', name: '鎏金怀表', qty: 1, tag: '珍贵', desc: '停在午夜三点十二分的旧物' },
            { id: 'i3', name: '便携墨水瓶与羽毛笔', qty: 1, tag: '常用', desc: '防水星露墨水' },
          ],
          props: [
            { id: 'p1', name: '残缺的星辉典籍', qty: 1, tag: '绑定', desc: '会自动记录接触者秘密与羁绊的古书' },
            { id: 'p2', name: '微光折射镜', qty: 2, tag: '消耗', desc: '可看穿低阶幻术与隐形墨迹' },
          ],
          skills: [
            { id: 's1', name: '古语破译', qty: 1, tag: '精通', desc: '快速解读失落纪元的文献与阵纹' },
            { id: 's2', name: '星痕共鸣', qty: 1, tag: '觉醒', desc: '短暂感知附近强烈的情绪波动' },
          ],
        },
        bonds: [
          {
            targetId: 'char_sheryl',
            targetName: '雪莉尔',
            relation: '青梅竹马 / 契约搭档',
            category: 'love',
            affinity: 84,
            hostility: 8,
            comment: '明明嘴硬得要命，每次熬夜查资料时桌角都会多出一杯温热的可可。',
          },
          {
            targetId: 'char_feiye',
            targetName: '绯夜',
            relation: '酒馆情报商 / 暧昧试探',
            category: 'complex',
            affinity: 62,
            hostility: 24,
            comment: '太危险也太迷人了，她的每句玩笑里大概都藏着三分真心和七分算计。',
          },
          {
            targetId: 'char_reinhard',
            targetName: '莱因哈特',
            relation: '边境骑士长 / 阵营对峙',
            category: 'enemy',
            affinity: 22,
            hostility: 68,
            comment: '固执得像块花岗岩，总盯着我的典籍不放，早晚会正面冲突。',
          },
          {
            targetId: 'char_mira',
            targetName: '米拉',
            relation: '药草学徒 / 信任后辈',
            category: 'friend',
            affinity: 71,
            hostility: 0,
            comment: '很让人安心的小姑娘，虽然偶尔会把止血草和辣椒粉混装。',
          },
        ],
        diaries: [],
      }),
      createEmptyCharacter({
        id: 'char_sheryl',
        isUser: false,
        name: '雪莉尔',
        title: '观测塔首席学徒',
        accentColor: '#8fcfff',
        gender: '女',
        age: '22岁',
        height: '166cm',
        race: '人类 / 微弱精灵血统',
        personality: '外冷内热、骄傲认真、嘴硬心软，面对感情异常笨拙',
        innerThoughts: '他刚才靠过来替我拂掉肩上雪花的时候，我心跳声大得简直要藏不住了……笨蛋，别随便对人做这种事啊。',
        outfit: '靛蓝鎏金滚边披肩、白色蕾丝领衬衫、深蓝百褶短裙、黑色丝质过膝袜、系带小皮鞋',
        background: '与主角在王都孤儿院相识，五年前独自申请调往边境观测塔，实为暗中替主角压制星痕反噬的线索。',
        relationsSummary: '深爱并暗中守护{{user}}；对绯夜抱有强烈警惕与醋意；敬重却防备莱因哈特。',
        body: {
          face: '白皙鹅蛋脸，银灰长发束成低马尾，浅冰蓝眼眸清冷如霜，羞窘时耳尖会迅速泛红',
          physique: '纤细高挑，腰肢盈盈一握，皮肤细腻如瓷，锁骨线条柔美',
          breasts: '饱满挺翘（约C+），被白衬衫收束出柔和弧度，呼吸急促时起伏明显',
          hips: '圆润紧致，与纤细腰线形成鲜明对比，穿百褶裙时摇曳轻盈',
          feet: '小巧白净，脚踝纤细优美，足弓弧度柔和，常裹在微凉的黑色过膝袜中',
          vagina: '未曾记录详细描写（偏敏感害羞体质）',
          physiology: '体温略低，因刚与主角近距离对视而心跳偏快、面颊微烫',
        },
        inventory: {
          clothing: [
            { id: 'sc1', name: '靛蓝鎏金披肩', qty: 1, tag: '穿戴中', desc: '观测塔制式披肩，绣有星轨暗纹' },
            { id: 'sc2', name: '黑色丝质过膝袜', qty: 1, tag: '穿戴中', desc: '袜口有蕾丝防滑暗带' },
            { id: 'sc3', name: '白色蕾丝领衬衫', qty: 1, tag: '穿戴中', desc: '熨烫得一丝不苟，带着淡淡雪松香' },
          ],
          items: [
            { id: 'si1', name: '观测塔铜钥匙', qty: 1, tag: '随身', desc: '可开启顶层天文台' },
            { id: 'si2', name: '旧发带', qty: 1, tag: '珍藏', desc: '五年前林澈送的淡蓝丝带，一直贴身收着' },
          ],
          props: [
            { id: 'sp1', name: '银月星盘', qty: 1, tag: '法器', desc: '用于校准星潮与释放冰霜结界' },
          ],
          skills: [
            { id: 'ss1', name: '霜辉屏障', qty: 1, tag: '精通', desc: '瞬发寒冰护盾，偏重防御' },
            { id: 'ss2', name: '星象占测', qty: 1, tag: '熟练', desc: '提前数小时预判异常魔力流动' },
          ],
        },
        bonds: [
          {
            targetId: 'user',
            targetName: userName,
            relation: '青梅竹马 / 隐秘深爱',
            category: 'love',
            affinity: 91,
            hostility: 12,
            comment: '一走就是五年连封正经信都不写，现在回来还装得这么镇定……可恶，偏偏我还是拿你一点办法都没有。',
          },
          {
            targetId: 'char_feiye',
            targetName: '绯夜',
            relation: '情敌预警 / 互相试探',
            category: 'enemy',
            affinity: 18,
            hostility: 74,
            comment: '那只狐狸精每次说话都要往他身上贴，衣领拉得那么低不冷吗？',
          },
          {
            targetId: 'char_mira',
            targetName: '米拉',
            relation: '邻居妹妹 / 照顾对象',
            category: 'friend',
            affinity: 76,
            hostility: 0,
            comment: '很乖的孩子，她煮的热可可配方确实比我的好喝一点点。',
          },
          {
            targetId: 'char_reinhard',
            targetName: '莱因哈特',
            relation: '上级监查 / 戒备',
            category: 'neutral',
            affinity: 34,
            hostility: 41,
            comment: '他虽然恪守骑士准则，但绝不会容忍任何威胁王庭秩序的变数。',
          },
        ],
        diaries: [
          {
            id: 'demo_diary_1',
            title: '雪松、热可可与没送出去的伞',
            dateLabel: '星历402年 · 霜降夜 · 小雪',
            createdAt: '示例日记',
            moods: ['sour', 'sweet', 'secret'],
            direction: '重逢后一起在观测塔避雪的心情',
            pinned: true,
            content:
              '今晚的雪下得比星盘推演的早了半个小时。\n\n本来只是照例去塔底锁门，结果一抬头就看见那个家伙站在屋檐下拍风衣上的雪。五年没见，他长高了一点，肩膀也没以前那么单薄了，倒是那副明明冷得指尖发红却还一脸从容的坏毛病一点没改。我原本在心里排练过无数次重逢时该怎么冷淡地寒暄，甚至连讽刺他“王都大书记官居然也肯屈尊来这种偏僻地方”的台词都背熟了，可话到嘴边，最后居然只憋出一句“门要锁了，还不进来”。\n\n真是没出息。\n\n后来在书房核对星潮日志的时候，他突然伸手拂掉我肩头没化完的雪花。距离近得我能闻到他身上淡淡的墨水和冷风味道。我当时一定僵硬得像块木头吧，连耳尖都在发烫，只能死死盯着手里的羊皮卷假装在算星轨误差。他要是敢笑话我，我就把银月星盘砸他头上。\n\n临走前我还是偷偷往他桌角放了一杯热可可，按他以前喜欢的口味少放了半勺糖。不过想起傍晚米拉说他在红灯笼酒馆和那个叫绯夜的女人聊了快一个钟头，我心里就莫名堵得慌——明天果然还是该往他的可可里多加一勺苦杏仁粉才对。',
          },
        ],
      }),
      createEmptyCharacter({
        id: 'char_feiye',
        isUser: false,
        name: '绯夜',
        title: '「夜蔷薇」酒馆老板娘',
        accentColor: '#ff9ec8',
        gender: '女',
        age: '26岁（自称）',
        height: '171cm',
        race: '混血魅魔（伪装人类）',
        personality: '慵懒妩媚、游刃有余、嘴毒又爱撩拨，极度护短',
        innerThoughts: '有趣的小书记官，身上居然带着这么古老的星脉气息……而且逗弄那个冰山小姑娘的反应实在太好玩了。',
        outfit: '酒红高开叉丝绒长裙、黑纱披帛、鎏金颈环、细跟红底高跟鞋',
        background: '掌控银松镇半数地下情报网的神秘女人，三年前突然买下夜蔷薇酒馆，暗中与王庭密探周旋。',
        relationsSummary: '对{{user}}兴致盎然；喜欢故意气雪莉尔；与莱因哈特是旧日宿敌。',
        body: {
          face: '明艳妖冶，波浪酒红长发垂落腰际，眼角一点泪痣，琥珀金瞳仿佛带着微醺笑意',
          physique: '成熟丰腴的沙漏型曲线，步态摇曳生姿，自带淡淡玫瑰与朗姆酒香',
          breasts: '傲人丰满（约E），丝绒低胸剪裁勾勒出深邃雪白沟壑，柔软富有弹性',
          hips: '饱满挺翘，高开叉裙摆随步伐若隐若现修长白皙大腿',
          feet: '纤长白嫩，涂着暗酒红豆蔻甲油，踩在细高跟中弧度撩人',
          vagina: '未曾记录详细描写',
          physiology: '微醺惬意，体香因情绪愉悦而略微浓郁',
        },
        inventory: {
          clothing: [
            { id: 'fc1', name: '酒红丝绒高开叉长裙', qty: 1, tag: '穿戴中', desc: '暗袋里藏着两柄淬毒银针' },
            { id: 'fc2', name: '鎏金颈环', qty: 1, tag: '穿戴中', desc: '压制魔族气息的伪装饰品' },
          ],
          items: [
            { id: 'fi1', name: '长杆雕花烟斗', qty: 1, tag: '常用', desc: '装的是宁神蔷薇草，并不呛人' },
          ],
          props: [
            { id: 'fp1', name: '暗号火漆印', qty: 1, tag: '情报', desc: '调动地下信使的信物' },
          ],
          skills: [
            { id: 'fs1', name: '微醺魅音', qty: 1, tag: '天赋', desc: '令心志不坚者不自觉吐露真话' },
          ],
        },
        bonds: [
          {
            targetId: 'user',
            targetName: userName,
            relation: '有趣客人 / 暧昧交易',
            category: 'love',
            affinity: 68,
            hostility: 15,
            comment: '难得见到被我凑这么近还能稳住呼吸的男人呢，不过他耳朵后面还是红了哦，嘻嘻。',
          },
          {
            targetId: 'char_sheryl',
            targetName: '雪莉尔',
            relation: '爱逗弄的小冰山',
            category: 'complex',
            affinity: 42,
            hostility: 36,
            comment: '护食护得像只炸毛的白猫，真想看看她彻底吃醋时会做出什么事来。',
          },
          {
            targetId: 'char_reinhard',
            targetName: '莱因哈特',
            relation: '旧日仇敌 / 互相拿捏',
            category: 'enemy',
            affinity: 10,
            hostility: 85,
            comment: '那条王庭的猎犬要是敢踏进我酒馆后院半步，我不介意请他喝一壶鹤顶红。',
          },
        ],
        diaries: [],
      }),
      createEmptyCharacter({
        id: 'char_reinhard',
        isUser: false,
        name: '莱因哈特',
        title: '银松驻防骑士长',
        accentColor: '#c9b8ff',
        gender: '男',
        age: '29岁',
        height: '189cm',
        race: '人类',
        personality: '铁面严苛、荣誉感极强、沉默寡言，内心背负旧战阴影',
        innerThoughts: '林澈带着档案院的禁书来到边境绝非巧合。若星潮失控，我必须先于议会做出决断。',
        outfit: '白银雕纹半身甲、深黑骑士大氅、配剑长带、铁护膝战靴',
        background: '出身古老骑士世家，曾亲历五年前北境星渊溃堤惨案，对任何禁忌典籍与魔族血脉抱持极端警惕。',
        relationsSummary: '严密监视{{user}}；视绯夜为必须清除的隐患；对雪莉尔略有前辈式的克制关照。',
        body: {
          face: '英挺冷硬，浅金短发，左眉骨有一道淡银旧疤，眼神锐利如鹰',
          physique: '高大魁梧，久经沙场的厚实肌肉线条，肩背与胸膛伤痕交错',
          penis: '未曾记录详细描写',
          physiology: '精力充沛，旧伤在阴雪天偶有隐痛',
        },
        inventory: {
          clothing: [
            { id: 'rc1', name: '银纹半身骑士甲', qty: 1, tag: '穿戴中', desc: '刻有圣光加固铭文' },
          ],
          items: [
            { id: 'ri1', name: '王庭密令封筒', qty: 1, tag: '机密', desc: '尚未拆封的紧急处置授权' },
          ],
          props: [
            { id: 'rp1', name: '誓约长剑「霜断」', qty: 1, tag: '武器', desc: '高纯度秘银锻造' },
          ],
          skills: [
            { id: 'rs1', name: '圣辉剑术', qty: 1, tag: '大师', desc: '兼具破魔与压制威慑力' },
          ],
        },
        bonds: [
          {
            targetId: 'user',
            targetName: userName,
            relation: '重点监视对象 / 理念冲突',
            category: 'enemy',
            affinity: 24,
            hostility: 66,
            comment: '这小子眼神很稳，不像贪婪之徒……但越是冷静的学者，犯起疯来越危险。',
          },
          {
            targetId: 'char_feiye',
            targetName: '绯夜',
            relation: '死敌 / 怀疑为魔族',
            category: 'enemy',
            affinity: 5,
            hostility: 92,
            comment: '只差一份确凿证据。夜蔷薇酒馆里那股甜腻的香气令人作呕。',
          },
          {
            targetId: 'char_sheryl',
            targetName: '雪莉尔',
            relation: '合作者 / 担忧',
            category: 'friend',
            affinity: 52,
            hostility: 15,
            comment: '很有天赋的年轻学者，只希望她别为了某个男人搭上自己的前途。',
          },
        ],
        diaries: [],
      }),
      createEmptyCharacter({
        id: 'char_mira',
        isUser: false,
        name: '米拉',
        title: '镇南药草铺学徒',
        accentColor: '#9ce6d4',
        gender: '女',
        age: '18岁',
        height: '155cm',
        race: '半兽人（垂耳兔亚种）',
        personality: '元气软萌、迷糊热心、有点小八卦，最爱甜食',
        innerThoughts: '雪莉尔姐姐嘴上说讨厌林澈哥哥，结果今天又来买他最喜欢的肉桂可可豆啦！好甜好甜~',
        outfit: '奶白针织毛衣、草绿碎花围裙、棕色灯芯绒短裤、绒边短靴',
        background: '土生土长的银松镇少女，从小帮奶奶打理药草铺，是全镇消息最灵通的吃瓜小能手。',
        relationsSummary: '非常崇拜{{user}}与雪莉尔，是两人的头号CP粉。',
        body: {
          face: '圆润可爱的娃娃脸，暖棕微卷短发，头顶一对毛茸茸的垂耳，琥珀圆眼亮晶晶',
          physique: '娇小玲珑、软乎乎的少女体型，手脚小巧',
          breasts: '小巧青涩（约B），穿宽松针织衫时若隐若现柔和轮廓',
          hips: '圆润小巧，身后偶尔藏着一团毛绒短尾',
          feet: '小小一只，白嫩带点粉意，冬天爱穿厚羊毛袜',
          vagina: '未曾记录详细描写',
          physiology: '活力满满，刚刚偷吃了一块蜂蜜松饼',
        },
        inventory: {
          clothing: [
            { id: 'mc1', name: '草绿碎花围裙', qty: 1, tag: '穿戴中', desc: '口袋塞满干花和糖果' },
          ],
          items: [
            { id: 'mi1', name: '肉桂可可豆', qty: 6, tag: '食材', desc: '雪莉尔常来回购的限定款' },
            { id: 'mi2', name: '蜂蜜松饼', qty: 2, tag: '零食', desc: '还是温热的' },
          ],
          props: [
            { id: 'mp1', name: '急救药草包', qty: 3, tag: '恢复', desc: '但愿里面没有混进辣椒粉' },
          ],
          skills: [
            { id: 'ms1', name: '草药辨识', qty: 1, tag: '熟练', desc: '闭着眼也能闻出常见草药年份' },
          ],
        },
        bonds: [
          {
            targetId: 'user',
            targetName: userName,
            relation: '憧憬的大哥哥',
            category: 'friend',
            affinity: 79,
            hostility: 0,
            comment: '林澈哥哥说话好温柔呀！快点把雪莉尔姐姐娶回家吧，我免费送一年份可可豆！',
          },
          {
            targetId: 'char_sheryl',
            targetName: '雪莉尔',
            relation: '最喜欢的姐姐',
            category: 'friend',
            affinity: 88,
            hostility: 0,
            comment: '雪莉尔姐姐每次装凶的时候耳朵都红红的，超级可爱！',
          },
        ],
        diaries: [],
      }),
    ],
  };
}

// ---------- SillyTavern 上下文桥接 ----------

export function getSTContext() {
  try {
    if (window.SillyTavern && typeof window.SillyTavern.getContext === 'function') {
      return window.SillyTavern.getContext();
    }
  } catch (_) {}
  return null;
}

export function isPreviewMode() {
  return !getSTContext() || !!window.__CG_PREVIEW_MODE__;
}

export function loadSettings() {
  const ctx = getSTContext();
  let saved = null;
  if (ctx?.extensionSettings?.[EXT_KEY]) {
    saved = ctx.extensionSettings[EXT_KEY];
  } else {
    try {
      const raw = localStorage.getItem(`${EXT_KEY}_settings`);
      if (raw) saved = JSON.parse(raw);
    } catch (_) {}
  }
  return deepMergeSettings(DEFAULT_SETTINGS, saved || {});
}

export function saveSettings(settings) {
  const ctx = getSTContext();
  if (ctx?.extensionSettings) {
    ctx.extensionSettings[EXT_KEY] = structuredCloneSafe(settings);
    try { ctx.saveSettingsDebounced?.(); } catch (_) {}
  }
  try {
    localStorage.setItem(`${EXT_KEY}_settings`, JSON.stringify(settings));
  } catch (_) {}
}

function getChatStorageKey() {
  const ctx = getSTContext();
  if (!ctx) return `${EXT_KEY}_preview_chat`;
  const chatId = ctx.chatId || ctx.getCurrentChatId?.() || `char_${ctx.characterId ?? 'none'}`;
  return `${EXT_KEY}_chat_${chatId}`;
}

export function loadChatData() {
  const ctx = getSTContext();
  let data = null;
  if (ctx?.chatMetadata?.[EXT_KEY]) {
    data = ctx.chatMetadata[EXT_KEY];
  } else {
    try {
      const raw = localStorage.getItem(getChatStorageKey());
      if (raw) data = JSON.parse(raw);
    } catch (_) {}
  }

  if (!data || !Array.isArray(data.characters) || data.characters.length === 0) {
    if (isPreviewMode()) {
      data = createDemoData(ctx?.name1 || '林澈');
    } else {
      data = initEmptyChatDataFromST(ctx);
    }
  }
  ensureUserFirstAndNormalized(data, ctx);
  return data;
}

export function saveChatData(data) {
  const ctx = getSTContext();
  const clean = structuredCloneSafe(data);
  if (ctx?.chatMetadata) {
    ctx.chatMetadata[EXT_KEY] = clean;
    try {
      ctx.saveMetadata?.();
    } catch (_) {
      try { ctx.saveChatDebounced?.(); } catch (__) {}
    }
  }
  try {
    localStorage.setItem(getChatStorageKey(), JSON.stringify(clean));
  } catch (_) {}
}

export function getUserAvatarFromST(ctx) {
  try {
    const domImg = document.querySelector('#user_avatar_block .avatar.selected img, .user_avatar_block .avatar.selected img');
    if (domImg?.src) return domImg.src;
    if (ctx?.userAvatar) return `/User Avatars/${encodeURIComponent(ctx.userAvatar)}`;
    if (window.user_avatar) return `/User Avatars/${encodeURIComponent(window.user_avatar)}`;
  } catch (_) {}
  return '';
}

export function getCharAvatarFromST(charObj) {
  try {
    if (charObj?.avatar && charObj.avatar !== 'none') {
      return `/characters/${encodeURIComponent(charObj.avatar)}`;
    }
  } catch (_) {}
  return '';
}

export function initEmptyChatDataFromST(ctx) {
  const userName = ctx?.name1 || '你';
  const userPersona =
    ctx?.powerUserSettings?.persona_description ||
    document.querySelector('#persona_description')?.value ||
    '';

  const chars = [
    createEmptyCharacter({
      id: 'user',
      isUser: true,
      name: userName,
      title: '主角 · {{user}}',
      avatar: getUserAvatarFromST(ctx),
      accentColor: '#f6d89c',
      background: userPersona ? userPersona.slice(0, 400) : '',
    }),
  ];

  // 自动添加当前主角色卡（或群聊角色）
  if (ctx?.groupId && Array.isArray(ctx.groups)) {
    const grp = ctx.groups.find(g => g.id === ctx.groupId);
    if (grp && Array.isArray(grp.members)) {
      for (const av of grp.members) {
        const c = ctx.characters?.find(x => x.avatar === av);
        if (c) {
          chars.push(createEmptyCharacter({
            id: `char_${slugifyId(c.name)}`,
            name: c.name,
            avatar: getCharAvatarFromST(c),
            personality: (c.personality || '').slice(0, 200),
            background: (c.description || '').slice(0, 320),
          }));
        }
      }
    }
  } else if (ctx?.characters && ctx.characterId !== undefined && ctx.characters[ctx.characterId]) {
    const c = ctx.characters[ctx.characterId];
    chars.push(createEmptyCharacter({
      id: `char_${slugifyId(c.name)}`,
      name: c.name,
      avatar: getCharAvatarFromST(c),
      personality: (c.personality || '').slice(0, 200),
      background: (c.description || '').slice(0, 320),
    }));
  }

  return {
    version: 1,
    lastSyncAt: 0,
    lastSyncSource: 'init',
    characters: chars,
  };
}

export function ensureUserFirstAndNormalized(data, ctx = getSTContext()) {
  if (!Array.isArray(data.characters)) data.characters = [];
  data.characters = data.characters.map(c => createEmptyCharacter(c));

  let userIdx = data.characters.findIndex(c => c.isUser || c.id === 'user');
  if (userIdx === -1) {
    data.characters.unshift(createEmptyCharacter({
      id: 'user',
      isUser: true,
      name: ctx?.name1 || '旅者',
      title: '主角 · {{user}}',
      avatar: getUserAvatarFromST(ctx),
      accentColor: '#f6d89c',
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

  // 在真实 ST 环境中同步 {{user}} 头像（若未手动自定义）
  if (ctx && !isPreviewMode()) {
    const u = data.characters[0];
    if (ctx.name1 && (!u.name || u.name === '旅者' || u.name === '你')) {
      u.name = ctx.name1;
    }
    if (!u.avatar) {
      const av = getUserAvatarFromST(ctx);
      if (av) u.avatar = av;
    }
    // 尝试匹配主角色卡头像
    const activeChar = ctx.characters?.[ctx.characterId];
    if (activeChar) {
      const found = data.characters.find(c => !c.isUser && c.name === activeChar.name);
      if (found && !found.avatar) {
        found.avatar = getCharAvatarFromST(activeChar);
      }
    }
  }
}

// ---------- 提取思维链 (CoT) 与清洗正文 ----------

export function splitMessageBodyAndCoT(msg) {
  const rawText = String(msg?.mes || '');
  const cotParts = [];

  // SillyTavern 原生 reasoning 字段
  if (msg?.extra?.reasoning) cotParts.push(String(msg.extra.reasoning).trim());
  if (msg?.reasoning) cotParts.push(String(msg.reasoning).trim());

  let body = rawText;
  const tagPatterns = [
    /<thinking>([\s\S]*?)<\/thinking>/gi,
    /<thought>([\s\S]*?)<\/thought>/gi,
    /<think>([\s\S]*?)<\/think>/gi,
    /<cot>([\s\S]*?)<\/cot>/gi,
    /<reasoning>([\s\S]*?)<\/reasoning>/gi,
  ];
  for (const re of tagPatterns) {
    body = body.replace(re, (_, inner) => {
      if (inner && inner.trim()) cotParts.push(inner.trim());
      return '';
    });
  }

  // 清除变量更新标签避免干扰正文
  body = body
    .replace(/<grimoire_update>[\s\S]*?<\/grimoire_update>/gi, '')
    .replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, '')
    .trim();

  return {
    body,
    cot: cotParts.join('\n---\n').trim(),
    raw: rawText,
  };
}

// ---------- 采集全源上下文（角色卡 / 正文 / 思维链 / 世界书 / 人设） ----------

export async function collectFullContext(settings) {
  const ctx = getSTContext();
  if (!ctx || isPreviewMode()) {
    return {
      userName: '林澈',
      digest: '（当前处于独立浏览器演示预览模式。安装在 SillyTavern 后，将自动读取当前角色卡设定、世界书条目、User人设、聊天正文与思维链。）',
      stats: { charCard: 0, worldInfo: 0, messages: 0, cotCount: 0 },
    };
  }

  const src = settings.sources || DEFAULT_SETTINGS.sources;
  const sections = [];
  const stats = { charCard: 0, worldInfo: 0, messages: 0, cotCount: 0 };
  const userName = ctx.name1 || 'User';

  // 1. User 人设设定
  if (src.persona) {
    const persona =
      ctx.powerUserSettings?.persona_description ||
      document.querySelector('#persona_description')?.value ||
      '';
    if (persona.trim()) {
      sections.push(`【{{user}} 人设（${userName}）】\n${persona.trim().slice(0, 1800)}`);
    }
  }

  // 2. 角色卡设定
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
    for (const c of cardList) {
      stats.charCard++;
      const parts = [
        `角色名：${c.name}`,
        c.description ? `描述/正文设定：\n${c.description}` : '',
        c.personality ? `性格：${c.personality}` : '',
        c.scenario ? `场景背景：${c.scenario}` : '',
        c.data?.creator_notes ? `作者备注：${c.data.creator_notes}` : '',
        c.data?.system_prompt ? `系统提示：${c.data.system_prompt}` : '',
      ].filter(Boolean).join('\n');
      sections.push(`【角色卡设定 · ${c.name}】\n${parts.slice(0, 4200)}`);
    }
  }

  // 3. 世界书 / Lorebook
  if (src.worldInfo) {
    const wiTexts = await collectWorldInfoEntries(ctx);
    if (wiTexts.length > 0) {
      stats.worldInfo = wiTexts.length;
      sections.push(`【世界书设定（共 ${wiTexts.length} 条）】\n${wiTexts.join('\n\n').slice(0, 4800)}`);
    }
  }

  // 4. 聊天正文 & 思维链
  const chatArr = Array.isArray(ctx.chat) ? ctx.chat : [];
  const depth = Math.max(1, Number(settings.historyDepth) || 12);
  const recent = chatArr.slice(-depth);
  if (recent.length > 0 && (src.chatBody || src.cot)) {
    const msgBlocks = [];
    recent.forEach((m, idx) => {
      if (m.is_system) return;
      const floor = chatArr.length - recent.length + idx + 1;
      const speaker = m.is_user ? `${userName} (USER)` : (m.name || ctx.name2 || 'CHAR');
      const { body, cot } = splitMessageBodyAndCoT(m);
      const lines = [`[#${floor} ${speaker}]`];
      if (src.cot && cot) {
        stats.cotCount++;
        lines.push(`<思维链>\n${cot.slice(0, 1800)}\n</思维链>`);
      }
      if (src.chatBody && body) {
        stats.messages++;
        lines.push(body.slice(0, 2600));
      }
      if (lines.length > 1) msgBlocks.push(lines.join('\n'));
    });
    if (msgBlocks.length) {
      sections.push(`【最近聊天记录与思维链】\n${msgBlocks.join('\n\n')}`);
    }
  }

  return {
    userName,
    digest: sections.join('\n\n====================\n\n'),
    stats,
  };
}

async function collectWorldInfoEntries(ctx) {
  const results = [];
  const seen = new Set();
  const pushEntry = (title, content) => {
    const c = String(content || '').trim();
    if (!c) return;
    const key = c.slice(0, 80);
    if (seen.has(key)) return;
    seen.add(key);
    results.push(title ? `- [${title}] ${c}` : `- ${c}`);
  };

  try {
    // 方式 A：角色卡内嵌 character_book
    const activeChar = ctx.characters?.[ctx.characterId];
    const charBook = activeChar?.data?.character_book;
    if (charBook?.entries) {
      const list = Array.isArray(charBook.entries)
        ? charBook.entries
        : Object.values(charBook.entries);
      for (const e of list) {
        if (e && e.enabled !== false && !e.disable) {
          const title = e.comment || (Array.isArray(e.keys) ? e.keys.slice(0, 3).join('/') : '');
          pushEntry(title, e.content);
        }
      }
    }

    // 方式 B：通过 SillyTavern loadWorldInfo 加载绑定世界书 & 全局选中世界书
    const worldNames = new Set();
    const charWorld = activeChar?.data?.extensions?.world;
    if (charWorld) worldNames.add(charWorld);
    if (ctx.chatMetadata?.world_info) worldNames.add(ctx.chatMetadata.world_info);
    if (Array.isArray(ctx.worldInfo)) ctx.worldInfo.forEach(w => worldNames.add(w));

    // 尝试动态读取 ST world-info.js 的 loadWorldInfo（安全兜底）
    let loadWI = ctx.loadWorldInfo;
    if (!loadWI) {
      try {
        const wiMod = await import('../../../../world-info.js');
        loadWI = wiMod.loadWorldInfo;
        if (Array.isArray(wiMod.selected_world_info)) {
          wiMod.selected_world_info.forEach(w => worldNames.add(w));
        }
      } catch (_) {}
    }

    if (typeof loadWI === 'function') {
      for (const wName of worldNames) {
        if (!wName) continue;
        try {
          const wi = await loadWI(wName);
          const entries = wi?.entries ? Object.values(wi.entries) : [];
          for (const e of entries) {
            if (e && !e.disable) {
              const title = e.comment || (Array.isArray(e.key) ? e.key.slice(0, 3).join('/') : '');
              pushEntry(`${wName}:${title}`, e.content);
            }
          }
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn('[ChronicleGrimoire] 世界书读取兜底:', err);
  }

  return results.slice(0, 36);
}

// ---------- MVU 提示词注入 & MVU 变量读取 ----------

export function syncMVUPromptInjection(settings) {
  const ctx = getSTContext();
  if (!ctx || typeof ctx.setExtensionPrompt !== 'function') return;

  const shouldInject =
    settings.mvuAutoInject &&
    (settings.recordMode === 'mvu' || settings.recordMode === 'hybrid');

  try {
    const promptType = ctx.extension_prompt_types?.IN_CHAT ?? 1;
    const role = ctx.extension_prompt_roles?.SYSTEM ?? 0;
    ctx.setExtensionPrompt(
      EXT_KEY,
      shouldInject ? (settings.mvuRulePrompt || DEFAULT_MVU_RULE_PROMPT) : '',
      promptType,
      Math.max(0, Number(settings.mvuInjectDepth) || 2),
      false,
      role
    );
  } catch (err) {
    console.warn('[ChronicleGrimoire] MVU 提示词注入失败:', err);
  }
}

export function extractMVUUpdateFromST(settings, currentData) {
  const ctx = getSTContext();
  if (!ctx) return { found: false, patch: null, source: '' };

  let mergedPatch = null;
  let source = '';

  // 1. 尝试读取 JS-Slash-Runner / TavernHelper MVU 变量
  try {
    const th = window.TavernHelper;
    if (th && typeof th.getVariables === 'function') {
      const vars = th.getVariables({ type: 'chat' }) || th.getVariables({ type: 'message' });
      const node = getByPath(vars, settings.mvuPath) || getByPath(vars, 'stat_data');
      if (node) {
        const normalized = normalizeExternalMVUObject(node);
        if (normalized) {
          mergedPatch = normalized;
          source = 'TavernHelper MVU';
        }
      }
    }
  } catch (_) {}

  // 2. 尝试读取消息级 msg.variables[swipe_id].stat_data
  const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
  for (let i = chat.length - 1; i >= Math.max(0, chat.length - 6); i--) {
    const m = chat[i];
    if (!m || m.is_user) continue;
    const swipeId = m.swipe_id ?? 0;
    const mvuVars = m.variables?.[swipeId];
    if (mvuVars) {
      const node = getByPath(mvuVars, settings.mvuPath) || getByPath(mvuVars, 'stat_data');
      const normalized = normalizeExternalMVUObject(node);
      if (normalized) {
        mergedPatch = normalized;
        source = `Message#${i + 1} MVU stat_data`;
        break;
      }
    }
  }

  // 3. 解析最近消息中的 <grimoire_update>...</grimoire_update> 或 <UpdateVariable> JSON
  for (let i = Math.max(0, chat.length - 5); i < chat.length; i++) {
    const m = chat[i];
    if (!m || m.is_user || !m.mes) continue;
    const blockMatch = m.mes.match(/<grimoire_update>([\s\S]*?)<\/grimoire_update>/i);
    if (blockMatch?.[1]) {
      const parsed = safeParseJSON(blockMatch[1]);
      if (parsed) {
        mergedPatch = parsed;
        source = `<grimoire_update> (#${i + 1})`;
      }
    }
    const uvMatch = m.mes.match(/<UpdateVariable>([\s\S]*?)<\/UpdateVariable>/i);
    if (uvMatch?.[1]) {
      const uvParsed = parseUpdateVariableBlock(uvMatch[1]);
      if (uvParsed) {
        mergedPatch = uvParsed;
        source = `<UpdateVariable> (#${i + 1})`;
      }
    }
  }

  if (!mergedPatch) return { found: false, patch: null, source: '' };
  const nextData = mergePatchIntoData(currentData, mergedPatch, settings.inventoryScope);
  nextData.lastSyncAt = Date.now();
  nextData.lastSyncSource = `MVU (${source})`;
  return { found: true, data: nextData, source };
}

function parseUpdateVariableBlock(text) {
  // 先尝试直接 JSON
  const asJson = safeParseJSON(text);
  if (asJson) return normalizeExternalMVUObject(asJson);

  // 兼容 MVU 常见 _.set('角色.xxx', '值') / _.assign(...) 语句
  const setRe = /_\.set\(\s*['"]([^'"]+)['"]\s*,\s*([\s\S]*?)\s*\);/g;
  const obj = {};
  let hit = false;
  let m;
  while ((m = setRe.exec(text)) !== null) {
    const path = m[1].replace(/^stat_data\./, '').replace(/^grimoire\./, '');
    let valRaw = m[2].trim();
    // 去掉可能的注释尾
    let val = valRaw;
    try {
      val = JSON.parse(valRaw.replace(/^'([\s\S]*)'$/, '"$1"'));
    } catch (_) {
      val = valRaw.replace(/^['"]|['"]$/g, '');
    }
    setByPath(obj, path, val);
    hit = true;
  }
  return hit ? normalizeExternalMVUObject(obj) : null;
}

function normalizeExternalMVUObject(obj) {
  if (!obj || typeof obj !== 'object') return null;
  if (Array.isArray(obj.characters)) return { characters: obj.characters };

  // 兼容通用 MVU 角色卡键值对：{ "角色A": { 好感度: 80, 穿着: "...", 心里话: "..." } }
  const chars = [];
  for (const [k, v] of Object.entries(obj)) {
    if (!v || typeof v !== 'object' || Array.isArray(v) || k.startsWith('$') || k === '_meta') continue;
    const isLikelyChar =
      '性别' in v || 'gender' in v || '好感' in v || '好感度' in v ||
      '穿着' in v || 'outfit' in v || '心里话' in v || 'innerThoughts' in v ||
      '身体' in v || 'body' in v || '年龄' in v || 'age' in v;
    if (!isLikelyChar) continue;

    chars.push({
      id: k === 'user' || k === '主角' || k === '{{user}}' ? 'user' : `char_${slugifyId(k)}`,
      isUser: k === 'user' || k === '主角' || k === '{{user}}',
      name: v.name || v.姓名 || k,
      title: v.title || v.身份 || v.称号 || '',
      gender: v.gender || v.性别 || '',
      age: String(v.age ?? v.年龄 ?? ''),
      height: String(v.height ?? v.身高 ?? ''),
      race: v.race || v.种族 || '',
      personality: v.personality || v.性格 || '',
      innerThoughts: v.innerThoughts || v.心里话 || v.内心想法 || '',
      outfit: v.outfit || v.穿着 || v.服装 || '',
      background: v.background || v.背景 || '',
      relationsSummary: v.relationsSummary || v.人物关系 || '',
      body: {
        face: v.body?.face || v.身体?.脸 || v.脸 || '',
        physique: v.body?.physique || v.身体?.身材 || v.身材 || '',
        penis: v.body?.penis || v.身体?.鸡巴 || v.鸡巴 || '',
        breasts: v.body?.breasts || v.身体?.胸部 || v.胸部 || '',
        hips: v.body?.hips || v.身体?.臀 || v.臀 || '',
        feet: v.body?.feet || v.身体?.足 || v.足 || '',
        vagina: v.body?.vagina || v.身体?.穴 || v.穴 || '',
        physiology: v.body?.physiology || v.身体?.生理状态 || v.生理状态 || '',
      },
    });
  }
  return chars.length ? { characters: chars } : null;
}

// ---------- 副 API (OpenAI 兼容接口) 调用 ----------

async function safeApiFetch(url, options, actionName = '副 API 请求') {
  try {
    return await fetch(url, options);
  } catch (err) {
    const raw = String(err?.message || err || '');
    if (/failed to fetch|load failed|networkerror|cors/i.test(raw)) {
      throw new Error(`${actionName}网络/跨域失败：请检查 Base URL、网络连接，或确认该中转站允许浏览器直连跨域 (CORS)`);
    }
    throw new Error(`${actionName}异常：${raw.slice(0, 180)}`);
  }
}

export async function callOpenAICompatible(subApi, messages, { maxTokens, temperature } = {}) {
  const baseUrl = String(subApi.baseUrl || '').trim().replace(/\/+$/, '');
  if (!baseUrl) throw new Error('请先在设置中心填写副 API Base URL');
  if (!subApi.model) throw new Error('请先在设置中心填写或选择模型名称');

  const endpoint = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;

  const headers = { 'Content-Type': 'application/json' };
  if (subApi.apiKey?.trim()) {
    headers['Authorization'] = `Bearer ${subApi.apiKey.trim()}`;
  }

  const resp = await safeApiFetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: subApi.model.trim(),
      messages,
      temperature: temperature ?? (Number(subApi.temperature) || 0.25),
      max_tokens: maxTokens ?? (Number(subApi.maxTokens) || 2800),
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

  const resp = await safeApiFetch(`${baseUrl}/models`, { headers }, '拉取模型列表');
  if (!resp.ok) throw new Error(`拉取模型失败 (${resp.status})`);
  const json = await resp.json();
  const arr = Array.isArray(json?.data) ? json.data : [];
  return arr.map(x => x.id).filter(Boolean).sort();
}

export async function runSubApiExtraction(settings, currentData) {
  const { userName, digest, stats } = await collectFullContext(settings);
  if (!settings.subApi?.apiKey?.trim() && !/localhost|127\.0\.0\.1/.test(settings.subApi?.baseUrl || '')) {
    throw new Error('请先在「设置中心」配置副 API Key（本地接口如 Ollama/LMStudio 可留空）');
  }

  // 精简已有档案，避免把超长日记和 base64 头像发给副 API 浪费 token
  const slimExisting = {
    characters: (currentData.characters || []).map(c => ({
      id: c.id,
      isUser: c.isUser,
      name: c.name,
      title: c.title,
      gender: c.gender,
      age: c.age,
      height: c.height,
      race: c.race,
      personality: c.personality,
      innerThoughts: c.innerThoughts,
      outfit: c.outfit,
      background: c.background,
      relationsSummary: c.relationsSummary,
      body: c.body,
      inventory: settings.inventoryScope === 'user_only' && !c.isUser ? undefined : c.inventory,
      bonds: c.bonds,
    })),
  };

  const sysPrompt = settings.subApi.customSystemPrompt || DEFAULT_SUB_API_SYSTEM_PROMPT;
  const userMsg = [
    `【当前主角 {{user}}】：${userName}`,
    `【物品记录范围】：${settings.inventoryScope === 'user_only' ? 'user_only（仅记录 user 的物品/道具/技能/服饰）' : 'all（全角色记录）'}`,
    `【当前已有档案 JSON】：\n${JSON.stringify(slimExisting, null, 2)}`,
    `【本次检索上下文材料】：\n${digest}`,
    `请输出增量更新后的纯 JSON（顶层包含 "characters" 数组）。`,
  ].join('\n\n');

  const rawOut = await callOpenAICompatible(settings.subApi, [
    { role: 'system', content: sysPrompt },
    { role: 'user', content: userMsg },
  ]);

  const parsed = safeParseJSON(rawOut);
  if (!parsed || !Array.isArray(parsed.characters)) {
    throw new Error('副 API 返回的 JSON 格式不符合规范，请重试或更换更稳定的模型');
  }

  const nextData = mergePatchIntoData(currentData, parsed, settings.inventoryScope);
  nextData.lastSyncAt = Date.now();
  nextData.lastSyncSource = `副API (${settings.subApi.model})`;
  return { data: nextData, stats };
}

// ---------- 人物日记主动生成（优先副API，其次ST主API，预览模式支持离线演示） ----------

export async function generateCharacterDiary({ character, moods, direction, wordCount, dateLabel, settings }) {
  const { userName, digest } = await collectFullContext(settings);
  const { systemPrompt, userPrompt } = buildDiaryPrompt({
    character,
    userName,
    moods,
    direction,
    wordCount,
    dateLabel,
    contextDigest: digest,
  });

  let rawText = '';
  let engine = '';

  const hasSubApi =
    settings.subApi?.baseUrl &&
    settings.subApi?.model &&
    (settings.subApi?.apiKey?.trim() || /localhost|127\.0\.0\.1/.test(settings.subApi.baseUrl));

  if (hasSubApi) {
    engine = `副API · ${settings.subApi.model}`;
    rawText = await callOpenAICompatible(
      settings.subApi,
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { temperature: 0.85, maxTokens: Math.max(1200, Math.round((wordCount || 500) * 3.2)) }
    );
  } else {
    const ctx = getSTContext();
    if (ctx && typeof ctx.generateRaw === 'function') {
      engine = 'SillyTavern 主API';
      rawText = await ctx.generateRaw({
        prompt: userPrompt,
        systemPrompt,
        quietToLoud: false,
      });
    } else if (ctx && typeof ctx.generateQuietPrompt === 'function') {
      engine = 'SillyTavern 主API';
      rawText = await ctx.generateQuietPrompt(`${systemPrompt}\n\n${userPrompt}`, false, false);
    } else if (isPreviewMode()) {
      // 预览模式下生成一篇有代入感的离线示例日记
      await new Promise(r => setTimeout(r, 900));
      const moodLabel = moods.length ? moods.join(' / ') : '随笔';
      const topic = direction?.trim() || '今晚的微风与那些没说出口的话';
      return {
        id: `diary_${Date.now().toString(36)}`,
        title: `关于「${topic.slice(0, 10)}」的深夜记录`,
        dateLabel: dateLabel?.trim() || '星历402年 · 深夜 · 微风',
        createdAt: formatDateTime(new Date()),
        moods: [...moods],
        direction: direction?.trim() || '',
        engine: '预览演示引擎',
        pinned: false,
        content: `（当前为独立预览模式生成的示例日记；在 SillyTavern 中配置副 API 或直接使用主 API 后，将结合真实剧情正文与思维链实时生成约 ${wordCount || 500} 字的专属日记。）\n\n夜深了，油灯的火苗轻轻晃了一下，把墨水瓶的影子拉得很长。其实本来没打算动笔的，只是脑子里反复回想着「${topic}」，翻来覆去怎么也睡不着，干脆坐起来写几句只有自己能看见的话。\n\n以我平时${character.personality ? `「${character.personality.slice(0, 18)}」` : ''}的性子，大概永远不会当面承认这些细碎的念头吧。${character.innerThoughts ? `就连白天我也一直在想：“${character.innerThoughts}”` : ''}\n\n想起${userName}和身边的每一个人，情绪像被打翻的颜料一样搅在一起（基调：${moodLabel}）。明明提醒过自己要保持分寸、别轻易把软肋露出来，可每次看到熟悉的神情，那道防线还是悄悄松动了一寸。窗外的星光落进纸页里，泛着一点点微凉的蓝金色。\n\n算了，今天先写到这里吧。等明天太阳升起来，我还是会装作若无其事的样子推开门——至于今晚这页纸上的心跳与吐槽，就交给这本谁也打不开的记录册替我保守秘密好了。`,
      };
    } else {
      throw new Error('未配置副 API 且当前 SillyTavern 版本未暴露主 API 生成接口，请在「设置中心」填写副 API');
    }
  }

  const parsed = safeParseJSON(rawText);
  const content = parsed?.content
    ? String(parsed.content).trim()
    : String(rawText).replace(/```[\s\S]*?```/g, '').trim();

  return {
    id: `diary_${Date.now().toString(36)}`,
    title: parsed?.title?.trim() || `${character.name}的私密手记`,
    dateLabel: dateLabel?.trim() || parsed?.dateLabel?.trim() || formatDateTime(new Date()),
    createdAt: formatDateTime(new Date()),
    moods: [...moods],
    direction: direction?.trim() || '',
    engine,
    pinned: false,
    content,
  };
}

// ---------- 智能增量合并 ----------

export function mergePatchIntoData(currentData, patch, inventoryScope = 'all') {
  const next = structuredCloneSafe(currentData);
  if (!Array.isArray(next.characters)) next.characters = [];
  const incoming = Array.isArray(patch?.characters) ? patch.characters : [];

  const isValidVal = (v) => {
    if (v === undefined || v === null) return false;
    const s = String(v).trim();
    return s !== '' && s !== '暂无记录' && s !== '未知' && s !== '无变化';
  };

  for (const inc of incoming) {
    if (!inc || typeof inc !== 'object') continue;
    const isU = !!inc.isUser || inc.id === 'user';
    let target = next.characters.find(c =>
      (isU && (c.isUser || c.id === 'user')) ||
      (inc.id && c.id === inc.id) ||
      (inc.name && c.name === inc.name)
    );

    if (!target) {
      target = createEmptyCharacter({
        id: isU ? 'user' : (inc.id || `char_${slugifyId(inc.name || 'npc')}`),
        isUser: isU,
        name: inc.name || '未命名角色',
      });
      next.characters.push(target);
    }

    const simpleKeys = [
      'name', 'title', 'gender', 'age', 'height', 'race',
      'personality', 'innerThoughts', 'outfit', 'background', 'relationsSummary', 'accentColor',
    ];
    for (const k of simpleKeys) {
      if (isValidVal(inc[k])) target[k] = String(inc[k]).trim();
    }

    if (inc.body && typeof inc.body === 'object') {
      const bodyKeys = ['face', 'physique', 'penis', 'breasts', 'hips', 'feet', 'vagina', 'physiology'];
      for (const bk of bodyKeys) {
        if (isValidVal(inc.body[bk])) {
          target.body[bk] = String(inc.body[bk]).trim();
        }
      }
    }

    // 物品记录按 scope 合并
    if (inc.inventory && typeof inc.inventory === 'object') {
      if (inventoryScope === 'all' || target.isUser) {
        for (const cat of ['clothing', 'items', 'props', 'skills']) {
          if (!Array.isArray(inc.inventory[cat]) || inc.inventory[cat].length === 0) continue;
          const existingList = target.inventory[cat] || [];
          const byName = new Map(existingList.map(it => [it.name, it]));
          for (const item of inc.inventory[cat]) {
            if (!item || !item.name) continue;
            const prev = byName.get(item.name);
            if (prev) {
              if (item.qty !== undefined) prev.qty = Number(item.qty) || 1;
              if (isValidVal(item.tag)) prev.tag = String(item.tag).trim();
              if (isValidVal(item.desc)) prev.desc = String(item.desc).trim();
            } else {
              byName.set(item.name, {
                id: item.id || `it_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
                name: String(item.name).trim(),
                qty: Number(item.qty) || 1,
                tag: String(item.tag || '').trim(),
                desc: String(item.desc || '').trim(),
              });
            }
          }
          target.inventory[cat] = Array.from(byName.values());
        }
      }
    }

    // 羁绊合并
    if (Array.isArray(inc.bonds) && inc.bonds.length > 0) {
      for (const b of inc.bonds) {
        if (!b || (!b.targetName && !b.targetId)) continue;
        const exist = target.bonds.find(x =>
          (b.targetId && x.targetId === b.targetId) ||
          (b.targetName && x.targetName === b.targetName)
        );
        const cleanBond = {
          targetId: b.targetId || exist?.targetId || '',
          targetName: b.targetName || exist?.targetName || '',
          relation: isValidVal(b.relation) ? String(b.relation).trim() : (exist?.relation || '相识'),
          category: ['love', 'friend', 'neutral', 'enemy', 'complex'].includes(b.category)
            ? b.category
            : (exist?.category || 'neutral'),
          affinity: clamp0100(b.affinity ?? exist?.affinity ?? 50),
          hostility: clamp0100(b.hostility ?? exist?.hostility ?? 0),
          comment: isValidVal(b.comment) ? String(b.comment).trim() : (exist?.comment || ''),
        };
        if (exist) {
          Object.assign(exist, cleanBond);
        } else {
          target.bonds.push(cleanBond);
        }
      }
    }

    target.updatedAt = Date.now();
  }

  // 解析并回填 bonds 中的 targetId
  const nameToId = new Map(next.characters.map(c => [c.name, c.id]));
  for (const c of next.characters) {
    for (const b of c.bonds) {
      if (!b.targetId && b.targetName && nameToId.has(b.targetName)) {
        b.targetId = nameToId.get(b.targetName);
      }
    }
  }

  ensureUserFirstAndNormalized(next);
  return next;
}

// ---------- 工具函数 ----------

export function safeParseJSON(text) {
  if (!text) return null;
  const s = String(text).trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fenced?.[1]?.trim(), s].filter(Boolean);

  for (const c of candidates) {
    try {
      return JSON.parse(c);
    } catch (_) {
      const first = c.indexOf('{');
      const last = c.lastIndexOf('}');
      if (first !== -1 && last > first) {
        try {
          return JSON.parse(c.slice(first, last + 1));
        } catch (__) {}
      }
    }
  }
  return null;
}

function getByPath(obj, path) {
  if (!obj || !path) return undefined;
  return String(path).split('.').reduce((acc, k) => (acc && typeof acc === 'object' ? acc[k] : undefined), obj);
}

function setByPath(obj, path, value) {
  const keys = String(path).split('.').filter(Boolean);
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
    cur = cur[k];
  }
  if (keys.length) cur[keys[keys.length - 1]] = value;
}

function clamp0100(n) {
  const x = Number(n);
  if (Number.isNaN(x)) return 0;
  return Math.max(0, Math.min(100, Math.round(x)));
}

export function slugifyId(str) {
  const raw = String(str || 'x').trim();
  const ascii = raw.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase();
  if (ascii && ascii.length >= 2) return ascii.slice(0, 24);
  let h = 0;
  for (let i = 0; i < raw.length; i++) h = ((h << 5) - h + raw.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}

export function structuredCloneSafe(obj) {
  try {
    return structuredClone(obj);
  } catch (_) {
    return JSON.parse(JSON.stringify(obj));
  }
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
