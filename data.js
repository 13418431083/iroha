// ========== 内容数据 ==========
const TASKS = {
  water:   { name: '喝满 8 杯水', icon: '💧', exp: 20, desc: '约 1500–2000ml，在水杯处点击记录（心衰/透析者遵医嘱）', type: 'water' },
  sleep:   { name: '23:00 前入睡', icon: '🌙', exp: 20, desc: '熬夜会打乱身体修复节律' },
  nohold:  { name: '有尿意不憋尿', icon: '🚻', exp: 10, desc: '憋尿增加尿路感染风险' },
  walk:    { name: '步行 30 分钟', icon: '🚶', exp: 15, desc: '快走、散步都算数' },
  salt:    { name: '今日控盐 < 5g', icon: '🧂', exp: 20, desc: '少咸菜、少酱料、少加工肉' },
  sugar:   { name: '不喝含糖饮料', icon: '🥤', exp: 15, desc: '奶茶、可乐暂时说再见' },
  exercise:{ name: '八段锦 / 深蹲 15 分钟', icon: '🧘', exp: 20, desc: '温和锻炼核心与下肢' },
  warm:    { name: '腰腹保暖 · 泡脚', icon: '♨️', exp: 10, desc: '水温 40℃ 左右，15 分钟' },
  bp:      { name: '记录一次血压', icon: '🩺', exp: 15, desc: '高血压是伤肾的头号凶手之一' },
  nopill:  { name: '不乱吃止痛药 / 偏方', icon: '💊', exp: 10, desc: '许多药物需经肾代谢，遵医嘱' },
};

const PHASES = [
  { name: '第一章 · 初遇', range: [1, 7],  boss: '熬夜魔王', bossIcon: '🦇', tasks: ['water', 'sleep', 'nohold', 'walk'] },
  { name: '第二章 · 盐之迷宫', range: [8, 14], boss: '高盐怪', bossIcon: '🧂', tasks: ['water', 'sleep', 'nohold', 'salt', 'sugar'] },
  { name: '第三章 · 觉醒试炼', range: [15, 21], boss: '久坐史莱姆', bossIcon: '🟢', tasks: ['water', 'sleep', 'salt', 'exercise', 'warm'] },
  { name: '终章 · 守护契约', range: [22, 30], boss: '混沌药丸', bossIcon: '💀', tasks: ['water', 'sleep', 'salt', 'exercise', 'bp', 'nopill'] },
];

// 形态（按天数自动切换），每个形态对应一件“形态装”
const FORMS = [
  { id: 'base',    name: '初始形态', from: 1,  img: 'rena.webp' },
  { id: 'star',    name: '星辉之翼', from: 8,  img: 'img/rena-star.webp' },
  { id: 'wing',    name: '羽翼绽放', from: 18, img: 'img/rena-wing.webp' },
  { id: 'goddess', name: '守护女神', from: 26, img: 'img/rena-goddess.webp' },
];

// 衣柜：形态装（达天数自动解锁，不可购买）+ 商店服装（星星币购买）
const OUTFITS = [
  ...FORMS.map((f, i) => ({ id: f.id, name: f.name, img: f.img, form: i, from: f.from })),
  ...[
    ['nurse', '护士装', 150], ['maid', '女仆装', 160], ['miko', '巫女装', 180], ['witch', '小魔女装', 180],
    ['xmas', '圣诞装', 150], ['summer', '夏日装', 120], ['winter', '冬日装', 120], ['pajama', '睡衣装', 80],
    ['sport', '运动装', 80], ['school', '学院装', 100],
  ].map(([id, name, price]) => ({ id, name, price, img: `img/rena-${id}.webp` })),
];
const FORM_OUTFIT_IDS = FORMS.map(f => f.id);

const FACES = {
  happy: 'img/rena-face-happy.webp', worried: 'img/rena-face-worried.webp',
  pout: 'img/rena-face-pout.webp', wink: 'img/rena-face-wink.webp',
  pout2: 'img/rena-face-pout2.webp',
};

const STORIES = [
  '初次见面！我是蕾娜 Rena，来自“仁之国”的守护精灵～我的力量被熬夜魔王偷走了，你愿意帮我吗？(｡•́︿•̀｡)',
  '昨天谢谢你！今天也要多喝水哦，水是我魔力的源泉～💧',
  '听说熬夜魔王最怕早睡的人……今晚 23 点前，我们一起钻被窝好不好？',
  '我感觉魔力在一点点回来了！你看，我的头发更有光泽了吧？✨',
  '“不憋尿”是守护者的基本修养哦！……好啦好啦，我知道这句台词有点害羞 (*/ω＼*)',
  '走路的时候我会躲在你口袋里看风景～今天也一起散步吧！',
  '第一周完成！熬夜魔王被击退啦！我……我得到了新的魔杖！🌟',
  '欢迎来到盐之迷宫！这里的高盐怪会藏在咸菜和酱料里，要小心！',
  '今天的饭菜有点淡？没关系，可以用葱姜蒜和柠檬来提味哦～',
  '奶茶的诱惑……我、我也很想喝！但是我们约好了的！(ง •̀_•́)ง',
  '你知道吗？一包方便面的调料包就可能接近一天的盐量！好可怕！',
  '坚持了 11 天的你，在我眼里闪闪发光哦～',
  '高盐怪开始虚弱了！再加把劲！',
  '盐之迷宫通关！我感觉背后痒痒的……好像要长出什么东西了？',
  '晚上泡个脚，暖暖的，我最喜欢这个时间了 ♨️',
  '久坐史莱姆会黏在椅子上的人身上！每坐一小时就起来动一动吧！',
  '八段锦的“两手攀足固肾腰”，我也跟着练了！腰好舒服～',
  '哇！是翅膀！我的羽翼觉醒了！谢谢你一直陪着我～🪽',
  '有时候会想偷懒对吧？没关系，偶尔休息也可以，但别放弃哦。',
  '史莱姆被你打得只剩一小团了！',
  '第三章通关！最终决战就要开始了……我有点紧张。',
  '终章：混沌药丸会伪装成“神奇偏方”，千万不要乱吃来路不明的药哦！',
  '量血压的时候要放松，坐好休息 5 分钟再测，数据才准～',
  '你已经坚持了 24 天，这份毅力就是最强的魔法！',
  '我想把你记录的血压画成星座……这样是不是很浪漫？',
  '倒计时 5 天！王冠出现了……我进化成守护女神形态啦！👑',
  '偶尔也要去医院做个体检哦，尿常规和肾功能检查都很便宜的！',
  '还有 3 天……不管结果如何，你都是我最重要的伙伴。',
  '明天就是最后一天了！今晚一定要早睡！约好了哦！',
  '🎉 契约完成！我进化成完全体守护女神啦！这 30 天的习惯，就是我送给你的礼物——以后也要好好照顾自己哦，我会一直在这里！💖',
];

const TIPS = [
  '健康成年人每天饮水约 1500–2000ml，以尿液呈淡黄色为宜。',
  '慢性肾病早期几乎没有症状，定期体检是发现它的关键。',
  '规律作息有助于稳定血压，而血压与肾脏健康密切相关。',
  '尿液中持续出现泡沫且久不消散，建议就医检查尿蛋白。',
  '长期憋尿会让细菌在膀胱中繁殖，增加尿路感染风险。',
  '每周 150 分钟中等强度运动，有助于控制血压、血糖和体重。',
  '肥胖是慢性肾病的独立危险因素，保持健康体重很重要。',
  '世界卫生组织建议成人每日食盐摄入少于 5 克。',
  '酱油、蚝油、味精、咸菜、腊肉都是“隐形盐”大户。',
  '含糖饮料会增加肥胖、糖尿病风险，而糖尿病是肾病首要病因之一。',
  '看营养成分表：钠 400mg ≈ 盐 1g。',
  '蛋白质要适量且优质，如鱼、蛋、奶、瘦肉、大豆；过量反而增加肾负担。',
  '高尿酸可能损伤肾脏，少吃动物内脏、浓肉汤，限制啤酒。',
  '新鲜蔬果富含钾，健康人有益；但肾功能不全者需遵医嘱限钾。',
  '吸烟会损伤血管，加速肾功能下降。戒烟永远不晚。',
  '久坐会影响代谢，建议每坐 1 小时起身活动 3–5 分钟。',
  '八段锦是温和的传统健身功法，适合大多数人日常练习。',
  '“补肾偏方”中可能含有马兜铃酸等肾毒性成分，切勿乱服。',
  '布洛芬等止痛药长期大量服用可能伤肾，需遵医嘱使用。',
  '剧烈运动后大量出汗要及时补水，避免脱水。',
  '腰痛不一定是肾病，多数是腰肌劳损；但伴随血尿、水肿要就医。',
  '血压建议控制在 130/80 mmHg 以下（具体目标遵医嘱）。',
  '测血压前避免咖啡、吸烟、运动，静坐 5 分钟后测量。',
  '血肌酐、eGFR（肾小球滤过率）是评估肾功能的重要指标。',
  '尿常规中的“尿蛋白”“潜血”异常时，应进一步复查。',
  '糖尿病、高血压、有肾病家族史的人属于高危人群，每年应查肾功能。',
  '感冒、扁桃体炎后出现水肿或血尿，要警惕肾炎。',
  '饮酒过量会升高血压和尿酸，男性每日酒精不超过 25g。',
  '良好的情绪和睡眠同样是健康的一部分，别给自己太大压力。',
  '恭喜完成 30 天！好习惯坚持 66 天会变得更加自然，继续加油！',
];

const FORTUNES = [
  { name: '大吉', weight: 15, coins: 30, color: '#ff6b9d', line: '今天的你闪闪发光！做什么都会顺利～' },
  { name: '中吉', weight: 30, coins: 20, color: '#ffa94d', line: '好运在向你招手，多喝一杯水运气更好哦！' },
  { name: '小吉', weight: 35, coins: 10, color: '#51cf66', line: '平平淡淡也是一种幸福，稳稳地前进吧～' },
  { name: '末吉', weight: 20, coins: 5,  color: '#74c0fc', line: '运气在积蓄中！完成任务就能转运！' },
];

const EVENTS = [
  null, null, null,
  { id: 'double', icon: '🌠', name: '流星雨之夜', desc: '今日所有任务 EXP ×2！', mult: 2 },
  { id: 'coins',  icon: '💰', name: '星星币雨', desc: '今日可额外领取 50 星星币！', coins: 50 },
  { id: 'ticket', icon: '🎫', name: 'Rena 的礼物', desc: 'Rena 捡到了一张补签券送给你！', ticket: 1 },
  { id: 'bonus',  icon: '🍀', name: '幸运草', desc: '今日盲盒奖励翻倍！', chestMult: 2 },
];

const RARITY = { N: '#a0aec0', R: '#4dabf7', SR: '#b197fc', SSR: '#ffb703' };

// 舞台背景主题（星星币商店）
const THEMES = [
  { id: 'default',  name: '纯白云朵',   icon: '☁️', price: 0,   bg: 'rgba(255,255,255,.85)' },
  { id: 'sakura',   name: '樱花物语',   icon: '🌸', price: 40, bg: 'linear-gradient(160deg,#ffe3ec 0%,#ffc8dd 55%,#ffafcc 100%)' },
  { id: 'mint',     name: '薄荷汽水',   icon: '🫧', price: 50, bg: 'linear-gradient(160deg,#e3fafc 0%,#a0e7e5 60%,#b2f2bb 100%)' },
  { id: 'sunset',   name: '橘子黄昏',   icon: '🌇', price: 60, bg: 'linear-gradient(170deg,#fff3bf 0%,#ffd8a8 50%,#ffafcc 100%)' },
  { id: 'lavender', name: '薰衣草之梦', icon: '💜', price: 80, bg: 'linear-gradient(160deg,#f3e8ff 0%,#d0bfff 55%,#bde0fe 100%)' },
  { id: 'starry',   name: '星空夜想曲', icon: '🌌', price: 120, bg: 'radial-gradient(circle at 30% 20%,#fff 0 1px,transparent 2px),radial-gradient(circle at 70% 60%,#fff 0 1px,transparent 2px),radial-gradient(circle at 50% 85%,#fff 0 1px,transparent 2px),linear-gradient(180deg,#3b2f63 0%,#7b5ea7 55%,#f7a8c8 100%)', dark: true },
];

const ACHIEVEMENTS = [
  { id: 'first',    rarity: 'N',   icon: '🌱', name: '契约成立',     desc: '完成第一个任务', check: s => s.totalTasks >= 1 },
  { id: 'fullday',  rarity: 'N',   icon: '⭐', name: '完美的一天',   desc: '完成某天全部任务', check: s => s.fullDays >= 1 },
  { id: 'fortune',  rarity: 'N',   icon: '🎐', name: '抽签初体验',   desc: '第一次每日抽签', check: s => s.fortunes >= 1 },
  { id: 'chest',    rarity: 'N',   icon: '🎁', name: '开箱达人',     desc: '开启第一个盲盒', check: s => s.chests >= 1 },
  { id: 'streak3',  rarity: 'R',   icon: '🔥', name: '三日之约',     desc: '连续 3 天完美打卡', check: s => s.maxStreak >= 3 },
  { id: 'water7',   rarity: 'R',   icon: '💧', name: '水之子',       desc: '累计 7 天喝满 8 杯水', check: s => s.taskDays.water >= 7 },
  { id: 'sleep5',   rarity: 'R',   icon: '🌙', name: '早睡公主',     desc: '累计 5 天 23 点前入睡', check: s => s.taskDays.sleep >= 5 },
  { id: 'lv5',      rarity: 'R',   icon: '🎀', name: '小有所成',     desc: '达到 Lv.5', check: s => s.level >= 5 },
  { id: 'streak7',  rarity: 'SR',  icon: '🌈', name: '七日奇迹',     desc: '连续 7 天完美打卡', check: s => s.maxStreak >= 7 },
  { id: 'salt7',    rarity: 'SR',  icon: '🧂', name: '盐之克星',     desc: '累计 7 天控盐成功', check: s => s.taskDays.salt >= 7 },
  { id: 'move10',   rarity: 'SR',  icon: '🏃', name: '元气满满',     desc: '累计 10 天完成运动类任务', check: s => (s.taskDays.walk + s.taskDays.exercise) >= 10 },
  { id: 'lv10',     rarity: 'SR',  icon: '💎', name: '星辉守护者',   desc: '达到 Lv.10', check: s => s.level >= 10 },
  { id: 'daikichi3',rarity: 'SR',  icon: '🏮', name: '欧皇降临',     desc: '累计抽到 3 次大吉', check: s => s.daikichi >= 3 },
  { id: 'streak14', rarity: 'SSR', icon: '👑', name: '半月不辍',     desc: '连续 14 天完美打卡', check: s => s.maxStreak >= 14 },
  { id: 'full20',   rarity: 'SSR', icon: '🪽', name: '羽翼之证',     desc: '累计 20 天完美打卡', check: s => s.fullDays >= 20 },
  { id: 'final',    rarity: 'SSR', icon: '🌸', name: '守护女神',     desc: '完成 30 天契约', check: s => s.day30Full },
  { id: 'voice28',  rarity: 'N',   icon: '🎧', name: '侧耳倾听',     desc: '收集 28 句蕾娜语音（奖励 30 🪙）',  coins: 30,  check: s => s.heard >= 28 },
  { id: 'voice56',  rarity: 'R',   icon: '🎵', name: '声入人心',     desc: '收集 56 句蕾娜语音（奖励 60 🪙）',  coins: 60,  check: s => s.heard >= 56 },
  { id: 'voice84',  rarity: 'SR',  icon: '📻', name: '如数家珍',     desc: '收集 84 句蕾娜语音（奖励 100 🪙）', coins: 100, check: s => s.heard >= 84 },
  { id: 'voice112', rarity: 'SSR', icon: '👑', name: '蕾娜的知音',   desc: '全收集 112 句蕾娜语音（奖励 200 🪙）', coins: 200, check: s => s.heard >= 112 },
  // 隐藏成就
  { id: 'night',    rarity: 'R',   icon: '🦉', name: '被抓包了！',   desc: '深夜 0–4 点打开网站', hidden: true, check: s => s.night >= 1 },
  { id: 'poke',     rarity: 'N',   icon: '👆', name: '别戳啦！',     desc: '戳 Rena 20 次', hidden: true, check: s => s.pokes >= 20 },
  { id: 'makeup',   rarity: 'N',   icon: '🩹', name: '亡羊补牢',     desc: '使用一次补签券', hidden: true, check: s => s.makeups >= 1 },
  { id: 'rich',     rarity: 'SR',  icon: '🪙', name: '小富婆',       desc: '持有 500 星星币', hidden: true, check: s => s.coins >= 500 },
];

const POKE_LINES = [
  '呀！突然戳我干嘛啦～', '今天喝水了吗？💧', '嘿嘿，被你发现我在偷懒了～',
  '要一起加油哦！', '戳、戳太多会长不高的！(╯°□°)╯', '摸摸头……好舒服～',
  '我的发饰是腰豆形状的，可爱吧？', '你今天也很棒！', '再戳我就要生气了哦！(｀へ´)',
  '星星币可以留着，以后给我买新衣服嘛～',
];

const GREETINGS = {
  morning: ['早安！新的一天，先喝一杯温水吧～☀️', '早上好！昨晚睡得好吗？'],
  noon:    ['中午啦！午饭记得少放盐哦～🍱', '吃饱了也别马上躺下，走走更健康！'],
  evening: ['晚上好～今天的任务完成了吗？🌆', '泡个脚放松一下吧♨️'],
  night:   ['已经很晚了！快去睡觉！(╬◣д◢) 熬夜魔王会回来的！', '呜……你还不睡吗？我都困了……😴'],
};
