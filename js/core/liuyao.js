(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  // 八经卦（二进制 bits 自下而上：[初爻, 中爻, 上爻]，1=阳 0=阴 -> index = b0 + b1*2 + b2*4）
  var TRIGRAMS = [
    { idx: 0, name: '坤', nature: '地', wuxing: '土', sym: '☷', lines: [0, 0, 0] }, // 000
    { idx: 1, name: '震', nature: '雷', wuxing: '木', sym: '☳', lines: [1, 0, 0] }, // 001 (初阳)
    { idx: 2, name: '坎', nature: '水', wuxing: '水', sym: '☵', lines: [0, 1, 0] }, // 010 (中阳)
    { idx: 3, name: '兑', nature: '泽', wuxing: '金', sym: '☱', lines: [1, 1, 0] }, // 011 (初二阳)
    { idx: 4, name: '艮', nature: '山', wuxing: '土', sym: '☶', lines: [0, 0, 1] }, // 100 (上阳)
    { idx: 5, name: '离', nature: '火', wuxing: '火', sym: '☲', lines: [1, 0, 1] }, // 101 (上下阳)
    { idx: 6, name: '巽', nature: '风', wuxing: '木', sym: '☴', lines: [0, 1, 1] }, // 110 (二三阳)
    { idx: 7, name: '乾', nature: '天', wuxing: '金', sym: '☰', lines: [1, 1, 1] }  // 111
  ];

  // 64 卦全表：键为 "上卦idx_下卦idx" -> [全名, 简名, 卦辞要义, 实务策略建议, 倾向]
  var HEX_TABLE = {
    '7_7': ['乾为天', '乾', '元亨利贞，天行健，君子以自强不息。', '势头刚健主动，宜立定长远目标果断推进，但防亢龙有悔、过刚易折。', '上吉'],
    '0_0': ['坤为地', '坤', '厚德载物，顺承天时，先迷后得主。', '宜守正蓄势、借力平台与团队，先听后定，不宜单枪匹马盲动。', '中吉'],
    '2_1': ['水雷屯', '屯', '刚柔始交而难生，动乎险中，大亨贞。', '万事开头难，当前处于初创磨合期，宜先打基础、寻得力助手，切忌急进。', '平'],
    '4_2': ['山水蒙', '蒙', '山下出泉，蒙；果行育德，启蒙明理。', '信息尚未完全透明，宜先做一线调查、请教内行，弄清边界再拍板。', '平'],
    '2_7': ['水天需', '需', '云上于天，需；待时而动，饮食宴乐。', '时机未到勿硬闯，当下最值钱的是耐心蓄力与打磨硬实力，静待窗口开启。', '中吉'],
    '7_2': ['天水讼', '讼', '天与水违行，讼；作事谋始，终凶。', '易生意见分歧或合同扯皮，关键条款务必白纸黑字留痕，宜和解止损。', '慎'],
    '0_2': ['地水师', '师', '地中有水，师；容民畜众，贞丈人吉。', '需讲纪律与分工，明确唯一负责人，集中优势资源打一场有把握的仗。', '中吉'],
    '2_0': ['水地比', '比', '地上有水，比；亲比辅佐，原筮元永贞。', '重在合作结盟与彼此成就，主动靠拢核心伙伴，选对圈子事半功倍。', '上吉'],
    '6_7': ['风天小畜', '小畜', '密云不雨，自我西郊，懿文德。', '小有积累但尚未成大雨之势，宜把细节与口碑做扎实，不急于求大成。', '中平'],
    '7_3': ['天泽履', '履', '履虎尾，不咥人，亨；辨上下定民志。', '如履薄冰但守规矩即可化险为夷，按章办事、谨守底线便能平稳过关。', '中吉'],
    '0_7': ['地天泰', '泰', '天地交而万物通，小往大来，吉亨。', '上下通气、内外顺畅的黄金窗口期，抓紧落地关键决策，同时居安思危。', '上吉'],
    '7_0': ['天地否', '否', '天地不交，否；俭德辟难，不可荣以禄。', '沟通受阻或大环境偏冷，宜收缩战线、保守现金流与精力，静待转机。', '慎'],
    '7_5': ['天火同人', '同人', '同人于野，亨；利涉大川，志同道合。', '破局关键在于打破小圈子、公开透明协作，与同频伙伴共创可成大事。', '上吉'],
    '5_7': ['火天大有', '大有', '火在天上，大有；遏恶扬善，顺天休命。', '资源与声望齐聚之象，宜大度分享成果、稳固核心优势，忌傲慢失察。', '上吉'],
    '0_4': ['地山谦', '谦', '地中有山，谦；裒多益寡，称物平施。', '谦逊务实最得人心，越是有实力越要低调沉稳，六爻皆吉的稳赢之策。', '上吉'],
    '1_0': ['雷地豫', '豫', '雷出地奋，豫；顺势而动，预则立。', '顺势利导、气氛向好，宜提前做好预案乘势而起，切勿安逸松懈。', '中吉'],
    '3_1': ['泽雷随', '随', '泽中有雷，随；随时变通，元亨利贞。', '不必死守旧方案，顺应形势与反馈灵活调整节奏，顺势者省力。', '中吉'],
    '4_6': ['山风蛊', '蛊', '山下有风，蛊；振民育德，除旧布新。', '积弊已显，正是刮骨疗毒、彻底清理历史技术债或关系账的好时机。', '平'],
    '0_3': ['地泽临', '临', '泽上有地，临；教思无穷，稳步逼近。', '运势上升、主动权在握，宜趁势推进主线目标，并提前防范后续反转。', '上吉'],
    '6_0': ['风地观', '观', '风行地上，观；省方观民，审势而后动。', '此刻看清全局比仓促出手重要，多观察、多复盘样本，再定下一步。', '中平'],
    '5_1': ['火雷噬嗑', '噬嗑', '雷电噬嗑，明罚敕法，咬碎梗阻。', '中间有明确卡点必须果断清除，拖延只会变坏，直面核心矛盾一次性解决。', '中平'],
    '4_5': ['山火贲', '贲', '山下有火，贲；明庶政，重文饰而守本质。', '包装呈现与体验质感能加分，但切忌华而不实，内容过硬才是根本。', '中吉'],
    '4_0': ['山地剥', '剥', '山附于地，剥；厚下安宅，顺而止之。', '旧模式正在衰减剥落，不宜逆势强撑，宜减法止损、守住基本盘。', '慎'],
    '0_1': ['地雷复', '复', '雷在地中，复；一阳来复，出入无疾。', '低谷已过、生机初现，像冬至一阳生，宜循序渐进恢复节奏，勿操之过急。', '中吉'],
    '7_1': ['天雷无妄', '无妄', '天下雷行，物与无妄；守正不妄为。', '摒弃侥幸与投机心理，按客观规律一步一步做，自然无灾且有收获。', '中吉'],
    '4_7': ['山天大畜', '大畜', '天在山中，大畜；多识前言往行以畜其德。', '厚积薄发之象，当前积累已够深厚，可准备跨出关键一步、承接大任。', '上吉'],
    '4_1': ['山雷颐', '颐', '山下有雷，颐；慎言语，节饮食。', '重点在于管住输入与输出：谨言慎行、养护精力，选对滋养自己的事。', '中平'],
    '3_6': ['泽风大过', '大过', '泽灭木，大过；栋桡之象，独立不惧。', '负荷过重或面临非常规大考，需要果断减压或采取破格非常之策。', '慎'],
    '2_2': ['坎为水', '坎', '水洊至，习坎；常德行，习教事。', '连环考验期，切忌惊慌乱阵脚，稳住心神用专业和经验逐关趟过去。', '慎'],
    '5_5': ['离为火', '离', '明两作，离；大人以继明照于四方。', '思路清明、容易被看见，但火性需有所依附，绑定可靠平台方能长久发光。', '中吉'],
    '3_4': ['泽山咸', '咸', '山上有泽，咸；以虚受人，感应相通。', '彼此默契与感召力强，适合洽谈、合作与情感沟通，真诚敞开最有效。', '上吉'],
    '1_6': ['雷风恒', '恒', '雷风恒，立不易方，久于其道。', '成败在于长期主义与稳定执行，选定方向后坚持日拱一卒，切忌频繁换赛道。', '中吉'],
    '7_4': ['天山遁', '遁', '天下有山，遁；知进退，以退为进。', '锋芒太露反而不利，暂时战略退让、避开无谓消耗，正是为了更好蓄势。', '平'],
    '1_7': ['雷天大壮', '大壮', '雷在天上，大壮；非礼弗履，壮而守度。', '能量充沛、进展神速，切记有理有节，别因一时兴盛用力过猛而触礁。', '中吉'],
    '5_0': ['火地晋', '晋', '明出地上，晋；自昭明德，步步高升。', '如日初升，能见度与机会同步提升，主动展示成果易获上位者赏识。', '上吉'],
    '0_5': ['地火明夷', '明夷', '明入地中，明夷；晦其明也，内文明而外柔顺。', '环境暂不利于高调出头，宜藏锋守拙、保全核心实力，待云开见日。', '慎'],
    '6_5': ['风火家人', '家人', '风自火出，家人；言有物而行有恒。', '先理顺内部秩序与核心团队分工，后院稳固、规则清晰，外部自然顺遂。', '中吉'],
    '5_3': ['火泽睽', '睽', '上火下泽，睽；求同存异，小事吉。', '立场或视角存在偏差，大合难成但小事可成，接受差异、分区协作更务实。', '平'],
    '2_4': ['水山蹇', '蹇', '山上有水，蹇；反身修德，见险而止。', '前方有明显阻力，强行硬冲代价高，宜先停下校准方向、向贵人借路。', '慎'],
    '1_2': ['雷水解', '解', '雷雨作，解；赦过宥罪，困境初解。', '僵局即将松动，抓住破冰契机迅速处理遗留问题，轻装上阵勿再纠缠旧账。', '上吉'],
    '4_3': ['山泽损', '损', '山下有泽，损；惩忿窒欲，先损后益。', '主动做减法、舍弃次要利益换取核心筹码，短期投入是为了长期更大回报。', '中平'],
    '6_1': ['风雷益', '益', '风雷益，见善则迁，有过则改。', '利好叠加、投入产出比高，适合启动新计划、拓展合作或升级技能。', '上吉'],
    '3_7': ['泽天夬', '夬', '泽上于天，夬；扬于王庭，果断决断。', '到了必须公开表态与切割的节点，当断则断，但需讲究方式避免激化对立。', '中平'],
    '7_6': ['天风姤', '姤', '天下有风，姤；不期而遇，防微杜渐。', '将遇突发变量或意外机遇，保持敏锐，对看似诱人的短期机会多做核实。', '平'],
    '3_0': ['泽地萃', '萃', '泽上于地，萃；除戎器，戒不虞。', '人脉与资源向中心汇聚，宜借势整合、做大平台，同时备好应急预案。', '中吉'],
    '0_6': ['地风升', '升', '地中生木，升；顺德积小以高大。', '脚踏实地稳步攀升之象，不求一夜暴富，每一步夯实都会兑现为跃升。', '上吉'],
    '3_2': ['泽水困', '困', '泽无水，困；致命遂志，穷则思变。', '资源紧张或受限于客观条件，与其抱怨不如精简目标、用极简方案突围。', '慎'],
    '2_6': ['水风井', '井', '木上有水，井；劳民劝相，深耕不竭。', '深挖一口井胜过浅挖十个坑，把核心产品/专业能力打磨到位，价值自会源源不断。', '中吉'],
    '3_5': ['泽火革', '革', '泽中有火，革；治历明时，顺势变革。', '旧方式已难以为继，需有魄力重构流程或转型，先造共识再动刀更稳。', '中吉'],
    '5_6': ['火风鼎', '鼎', '木上有火，鼎；正位凝命，鼎新定局。', '局势渐趋稳定且具规模，宜建立长效机制、三足鼎立分权协作，成大器之象。', '上吉'],
    '1_1': ['震为雷', '震', '洊雷震，恐惧修省，震来虩虩。', '突如其来的震动反而是警醒与破局契机，保持镇定、迅速复盘即可化震为机。', '中平'],
    '4_4': ['艮为山', '艮', '兼山艮，思不出其位，当止则止。', '懂得止步与聚焦边界，守好自己的一亩三分地，不贪多、不越界方能安稳。', '中平'],
    '6_4': ['风山渐', '渐', '山上有木，渐；居贤德善俗，循序渐进。', '好事多磨、循序渐进，按阶段里程碑稳步推进，切忌跳过必要前置步骤。', '上吉'],
    '1_3': ['雷泽归妹', '归妹', '泽上有雷，归妹；永终知敝，戒冲动。', '切忌仅凭一时情绪或短期诱惑做承诺，先看清长期归属与权责再决定。', '慎'],
    '1_5': ['雷火丰', '丰', '雷电皆至，丰；日中则昃，盛时思稳。', '成果丰硕、声势达峰，宜乘胜收拢战果，提前为下一阶段布局防盛极而衰。', '上吉'],
    '5_4': ['火山旅', '旅', '山上有火，旅；明慎用刑，客行守谨。', '变动奔波或身处新环境，保持低姿态与高适应力，切忌喧宾夺主。', '平'],
    '6_6': ['巽为风', '巽', '随风巽，申命行事，柔顺渗透。', '硬碰硬不如春风化雨，靠持续沟通、细致渗透与反复对齐逐步拿下目标。', '中吉'],
    '3_3': ['兑为泽', '兑', '丽泽兑，朋友讲习，和悦共赢。', '气氛融洽、利于沟通表达与合作成交，注意言辞分寸避免流于口头空谈。', '上吉'],
    '6_2': ['风水涣', '涣', '风行水上，涣；享于帝立庙，散解郁结。', '旧有僵局与隔阂正在消散，同时注意别让团队注意力发散，需重聚核心共识。', '中平'],
    '2_3': ['水泽节', '节', '泽上有水，节；制数度，议德行。', '有节制才有可持续，定好预算、时间盒与止损线，不过度透支即可长远。', '中吉'],
    '6_3': ['风泽中孚', '中孚', '泽上有风，中孚；诚信立身，豚鱼吉。', '至诚感通，靠真实数据、靠谱履约和坦诚沟通赢得信任，无往不利。', '上吉'],
    '1_4': ['雷山小过', '小过', '山上有雷，小过；行过乎恭，可小事不可大事。', '适合把小事做到超预期，暂不宜豪赌大盘，稳扎稳打、宁可保守半步。', '平'],
    '2_5': ['水火既济', '既济', '水在火上，既济；初吉终乱，思患预防。', '阶段目标已近达成，最容易在最后 10% 松懈出岔子，务必做好收尾与防御。', '中吉'],
    '5_2': ['火水未济', '未济', '火在水上，未济；慎辨物居方，新章将启。', '尚未尘埃落定，意味着一切仍有重塑与翻盘空间，理顺先后次序即能开新局。', '中平']
  };

  var YAO_POS_NAMES = ['初', '二', '三', '四', '五', '上'];

  function trigramFromBits(b0, b1, b2) {
    return TRIGRAMS[(b0 ? 1 : 0) + (b1 ? 2 : 0) + (b2 ? 4 : 0)];
  }

  function lookupHexagram(bits6) {
    var lower = trigramFromBits(bits6[0], bits6[1], bits6[2]);
    var upper = trigramFromBits(bits6[3], bits6[4], bits6[5]);
    var key = upper.idx + '_' + lower.idx;
    var info = HEX_TABLE[key] || ['乾为天', '乾', '元亨利贞', '守正笃行', '中平'];
    return {
      key: key,
      upper: upper,
      lower: lower,
      fullName: info[0],
      shortName: info[1],
      judgement: info[2],
      advice: info[3],
      luck: info[4],
      bits: bits6.slice()
    };
  }

  // 投掷三枚古铜钱：back=1 (背面, 数值3), face=0 (字面, 数值2)
  function castOneYao() {
    var coins = [
      Math.random() < 0.5 ? 1 : 0,
      Math.random() < 0.5 ? 1 : 0,
      Math.random() < 0.5 ? 1 : 0
    ];
    return buildYaoFromCoins(coins);
  }

  function buildYaoFromCoins(coins) {
    var backs = (coins[0] ? 1 : 0) + (coins[1] ? 1 : 0) + (coins[2] ? 1 : 0);
    // 传统金钱卦：背=3, 字=2
    // 3背=9 老阳(动), 2背1字=8 少阴(静), 1背2字=7 少阳(静), 0背3字=6 老阴(动)
    var sum = backs * 3 + (3 - backs) * 2;
    var isYang = sum === 7 || sum === 9;
    var isMoving = sum === 6 || sum === 9;
    var typeLabel = sum === 9 ? '老阳' : sum === 8 ? '少阴' : sum === 7 ? '少阳' : '老阴';
    var mark = sum === 9 ? '○' : sum === 6 ? '×' : '';
    var coinDesc = backs === 3 ? '三背' : backs === 2 ? '二背一字' : backs === 1 ? '一背二字' : '三字';
    return {
      coins: coins.slice(),
      backs: backs,
      sum: sum,
      isYang: isYang,
      isMoving: isMoving,
      changedYang: isMoving ? !isYang : isYang,
      typeLabel: typeLabel,
      mark: mark,
      coinDesc: coinDesc
    };
  }

  function buildResult(yaos, question) {
    if (!yaos || yaos.length < 6) return null;
    var baseBits = yaos.map(function (y) { return y.isYang ? 1 : 0; });
    var changedBits = yaos.map(function (y) { return y.changedYang ? 1 : 0; });
    var baseHex = lookupHexagram(baseBits);
    var movingIndices = [];
    for (var i = 0; i < 6; i++) {
      if (yaos[i].isMoving) movingIndices.push(i);
    }
    var changedHex = movingIndices.length ? lookupHexagram(changedBits) : null;
    var movingLabels = movingIndices.map(function (idx) {
      var numChar = yaos[idx].isYang ? '九' : '六';
      return idx === 0 ? ('初' + numChar) : idx === 5 ? ('上' + numChar) : (numChar + YAO_POS_NAMES[idx]);
    });

    var title = changedHex
      ? (baseHex.fullName + ' 之 ' + changedHex.fullName)
      : (baseHex.fullName + '（六爻静卦）');

    var summaryParts = [
      '得本卦【' + baseHex.fullName + '】（' + baseHex.upper.name + '上' + baseHex.lower.name + '下，' + baseHex.luck + '）：' + baseHex.judgement,
      baseHex.advice
    ];
    if (changedHex) {
      summaryParts.push('动爻：' + movingLabels.join('、') + '，变出之卦【' + changedHex.fullName + '】——' + changedHex.advice);
    } else {
      summaryParts.push('六爻皆静，直以本卦卦辞为纲，守定当前节奏即可。');
    }

    return {
      question: (question || '').trim(),
      yaos: yaos.slice(),
      baseHex: baseHex,
      changedHex: changedHex,
      movingIndices: movingIndices,
      movingLabels: movingLabels,
      title: title,
      summary: summaryParts.join(' '),
      createdAt: new Date().toISOString()
    };
  }

  // =========================================================================
  // Web Audio 古钱碰撞与落盘清音（受全局 ZQK.State.data.audioEnabled 控制）
  // =========================================================================
  var coinAudioCtx = null;
  function getAudioCtx() {
    if (!ZQK.State || !ZQK.State.data.audioEnabled) return null;
    var Ctx = root.AudioContext || root.webkitAudioContext;
    if (!Ctx) return null;
    try {
      if (!coinAudioCtx) coinAudioCtx = new Ctx();
      if (coinAudioCtx.state === 'suspended') coinAudioCtx.resume();
      return coinAudioCtx;
    } catch (_) {
      return null;
    }
  }

  function playShakeClink(intensity) {
    var ctx = getAudioCtx();
    if (!ctx) return;
    try {
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var osc2 = ctx.createOscillator();
      var gain = ctx.createGain();
      var baseF = 1650 + Math.random() * 680;
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(baseF, now);
      osc2.frequency.setValueAtTime(baseF * 1.48, now);
      var vol = 0.018 + (intensity || 0.5) * 0.022;
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.075);
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.08);
      osc2.stop(now + 0.08);
    } catch (_) {}
  }

  function playCoinBounce(pitchMul, volume) {
    var ctx = getAudioCtx();
    if (!ctx) return;
    try {
      var now = ctx.currentTime;
      var freqs = [1920 * pitchMul, 2860 * pitchMul, 4120 * pitchMul];
      var master = ctx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(volume || 0.045, now + 0.004);
      master.gain.exponentialRampToValueAtTime(0.0004, now + 0.26);
      master.connect(ctx.destination);
      for (var i = 0; i < freqs.length; i++) {
        var o = ctx.createOscillator();
        o.type = i === 0 ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(freqs[i], now);
        o.frequency.exponentialRampToValueAtTime(freqs[i] * 0.985, now + 0.24);
        o.connect(master);
        o.start(now);
        o.stop(now + 0.27);
      }
    } catch (_) {}
  }

  // =========================================================================
  // 玄龟摇钱 2K 双通道古籍雕版资产加载与主题着色缓存（与首页 handArtV1 同源）
  // =========================================================================
  var ASSET_VER = 'ly1';
  var LIUYAO_ASSETS = {
    shellMask: null,
    shellInk: null,
    shellAccent: null,
    coinFrontMask: null,
    coinFrontInk: null,
    coinFrontAccent: null,
    coinBackMask: null,
    coinBackInk: null,
    coinBackAccent: null,
    trayInk: null,
    trayAccent: null
  };

  function loadImg(src) {
    var img = new Image();
    img.decoding = 'async';
    img.src = src;
    return img;
  }

  function isImgReady(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  if (typeof Image !== 'undefined') {
    LIUYAO_ASSETS.shellMask = loadImg('assets/liuyao/turtle-shell-mask.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.shellInk = loadImg('assets/liuyao/turtle-shell-ink.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.shellAccent = loadImg('assets/liuyao/turtle-shell-accent.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.coinFrontMask = loadImg('assets/liuyao/coin-front-mask.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.coinFrontInk = loadImg('assets/liuyao/coin-front-ink.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.coinFrontAccent = loadImg('assets/liuyao/coin-front-accent.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.coinBackMask = loadImg('assets/liuyao/coin-back-mask.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.coinBackInk = loadImg('assets/liuyao/coin-back-ink.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.coinBackAccent = loadImg('assets/liuyao/coin-back-accent.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.trayInk = loadImg('assets/liuyao/bagua-tray-ink.webp?v=' + ASSET_VER);
    LIUYAO_ASSETS.trayAccent = loadImg('assets/liuyao/bagua-tray-accent.webp?v=' + ASSET_VER);
  }

  var spriteCache = {};
  var tintScratch = null;

  function makeCanvas(w, h) {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function tintLayer(img, w, h, fillFactory) {
    if (!tintScratch) tintScratch = makeCanvas(w, h);
    if (tintScratch.width !== w || tintScratch.height !== h) {
      tintScratch.width = w;
      tintScratch.height = h;
    }
    var tctx = tintScratch.getContext('2d');
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.globalCompositeOperation = 'source-over';
    tctx.globalAlpha = 1;
    tctx.clearRect(0, 0, w, h);
    tctx.imageSmoothingEnabled = true;
    if (tctx.imageSmoothingQuality) tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(img, 0, 0, w, h);
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = fillFactory(tctx, w, h);
    tctx.fillRect(0, 0, w, h);
    tctx.globalCompositeOperation = 'source-over';
    return tintScratch;
  }

  function getShellSprite(isNight) {
    var key = 'shell:' + (isNight ? 'night' : 'day');
    if (spriteCache[key]) return spriteCache[key];
    if (!isImgReady(LIUYAO_ASSETS.shellMask) || !isImgReady(LIUYAO_ASSETS.shellInk)) return null;
    var S = 512;
    var c = makeCanvas(S, S);
    if (!c) return null;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';

    // 1. 闭合体量剪影底（夜观深砚玄玉 / 昼览暖白绢本宣纸，附左上受光立体塑形）
    ctx.drawImage(LIUYAO_ASSETS.shellMask, 0, 0, S, S);
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    var bodyGrad = ctx.createLinearGradient(0, S * 0.08, 0, S * 0.94);
    if (isNight) {
      bodyGrad.addColorStop(0, '#181E2C');
      bodyGrad.addColorStop(0.52, '#0F131E');
      bodyGrad.addColorStop(1, '#07090F');
    } else {
      bodyGrad.addColorStop(0, '#FAF7F0');
      bodyGrad.addColorStop(0.55, '#F3EFE4');
      bodyGrad.addColorStop(1, '#E9E2D2');
    }
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(0, 0, S, S);

    // 穹顶侧光（左上柔亮，右下深沉，塑造玄龟隆脊体量）
    var domeGrad = ctx.createRadialGradient(S * 0.37, S * 0.32, S * 0.04, S * 0.50, S * 0.52, S * 0.44);
    if (isNight) {
      domeGrad.addColorStop(0, 'rgba(244, 224, 178, 0.14)');
      domeGrad.addColorStop(0.45, 'rgba(230, 194, 122, 0.03)');
      domeGrad.addColorStop(0.82, 'rgba(3, 5, 10, 0.38)');
      domeGrad.addColorStop(1, 'rgba(2, 3, 7, 0.54)');
    } else {
      domeGrad.addColorStop(0, 'rgba(255, 254, 248, 0.48)');
      domeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
      domeGrad.addColorStop(0.84, 'rgba(36, 40, 44, 0.10)');
      domeGrad.addColorStop(1, 'rgba(26, 30, 34, 0.18)');
    }
    ctx.fillStyle = domeGrad;
    ctx.fillRect(0, 0, S, S);
    ctx.restore();

    // 2. 古籍雕版线稿着色叠加（与首页左掌手稿完全同款色阶）
    var inked = tintLayer(LIUYAO_ASSETS.shellInk, S, S, function (tctx, w, h) {
      var g = tctx.createLinearGradient(w * 0.18, h * 0.10, w * 0.82, h * 0.92);
      if (isNight) {
        g.addColorStop(0, '#FAF0D7');
        g.addColorStop(0.40, '#EAD29B');
        g.addColorStop(0.75, '#C8A564');
        g.addColorStop(1, '#988159');
      } else {
        g.addColorStop(0, '#163950');
        g.addColorStop(0.55, '#1F4B66');
        g.addColorStop(1, '#2D556D');
      }
      return g;
    });
    ctx.save();
    ctx.globalAlpha = isNight ? 0.98 : 0.96;
    ctx.drawImage(inked, 0, 0, S, S);
    ctx.restore();

    // 3. 中脊朱砂星印点睛
    if (isImgReady(LIUYAO_ASSETS.shellAccent)) {
      var acc = tintLayer(LIUYAO_ASSETS.shellAccent, S, S, function () {
        return isNight ? '#EE584A' : '#B7281F';
      });
      ctx.save();
      ctx.globalAlpha = isNight ? 0.95 : 0.92;
      ctx.drawImage(acc, 0, 0, S, S);
      ctx.restore();
    }

    spriteCache[key] = c;
    return c;
  }

  function getCoinSprite(isBack, isNight) {
    var key = 'coin:' + (isBack ? 'back' : 'front') + ':' + (isNight ? 'night' : 'day');
    if (spriteCache[key]) return spriteCache[key];
    var maskImg = isBack ? LIUYAO_ASSETS.coinBackMask : LIUYAO_ASSETS.coinFrontMask;
    var inkImg = isBack ? LIUYAO_ASSETS.coinBackInk : LIUYAO_ASSETS.coinFrontInk;
    var accImg = isBack ? LIUYAO_ASSETS.coinBackAccent : LIUYAO_ASSETS.coinFrontAccent;
    if (!isImgReady(maskImg) || !isImgReady(inkImg)) return null;

    var S = 256;
    var c = makeCanvas(S, S);
    if (!c) return null;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';

    // 1. 古铜钱体（方孔 100% 透明镂空）
    ctx.drawImage(maskImg, 0, 0, S, S);
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    var cg = ctx.createRadialGradient(S * 0.36, S * 0.32, S * 0.06, S * 0.50, S * 0.50, S * 0.48);
    if (isNight) {
      cg.addColorStop(0, '#46351E');
      cg.addColorStop(0.56, '#271C0F');
      cg.addColorStop(1, '#140E08');
    } else {
      cg.addColorStop(0, '#F4EBD4');
      cg.addColorStop(0.58, '#E4D4AF');
      cg.addColorStop(1, '#CBB585');
    }
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, S, S);
    ctx.restore();

    // 2. 钱文「開元通寶」/ 背面仰月卷云纹线刻（昼览对比度增强，42px 实寸清晰可辨）
    var inked = tintLayer(inkImg, S, S, function (tctx, w, h) {
      var g = tctx.createLinearGradient(w * 0.14, h * 0.12, w * 0.86, h * 0.88);
      if (isNight) {
        g.addColorStop(0, '#FCEEC8');
        g.addColorStop(0.45, '#E9C87D');
        g.addColorStop(0.85, '#C4984A');
        g.addColorStop(1, '#9E7837');
      } else {
        g.addColorStop(0, '#231607');
        g.addColorStop(0.52, '#3C270D');
        g.addColorStop(1, '#5A3C18');
      }
      return g;
    });
    ctx.save();
    ctx.globalAlpha = isNight ? 0.99 : 0.98;
    ctx.drawImage(inked, 0, 0, S, S);
    ctx.restore();

    // 3. 朱砂阳印（背面仰月怀中朱砂点，阴阳一眼区分）
    if (isImgReady(accImg)) {
      var acc = tintLayer(accImg, S, S, function () {
        if (isBack) return isNight ? '#F25A4B' : '#B7281F';
        return isNight ? 'rgba(232, 198, 126, 0.56)' : 'rgba(128, 86, 34, 0.48)';
      });
      ctx.save();
      ctx.globalAlpha = isBack ? 0.98 : 0.85;
      ctx.drawImage(acc, 0, 0, S, S);
      ctx.restore();
    }

    spriteCache[key] = c;
    return c;
  }

  function getTraySprite(isNight) {
    var key = 'tray:' + (isNight ? 'night' : 'day');
    if (spriteCache[key]) return spriteCache[key];
    if (!isImgReady(LIUYAO_ASSETS.trayInk)) return null;
    var S = 512;
    var c = makeCanvas(S, S);
    if (!c) return null;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';

    var inked = tintLayer(LIUYAO_ASSETS.trayInk, S, S, function (tctx, w, h) {
      var g = tctx.createLinearGradient(0, 0, w, h);
      if (isNight) {
        g.addColorStop(0, '#E8C67D');
        g.addColorStop(0.5, '#CBB07A');
        g.addColorStop(1, '#8CC4D6');
      } else {
        g.addColorStop(0, '#224960');
        g.addColorStop(0.5, '#5E5338');
        g.addColorStop(1, '#8A6326');
      }
      return g;
    });
    ctx.save();
    ctx.globalAlpha = isNight ? 0.68 : 0.62;
    ctx.drawImage(inked, 0, 0, S, S);
    ctx.restore();

    if (isImgReady(LIUYAO_ASSETS.trayAccent)) {
      var acc = tintLayer(LIUYAO_ASSETS.trayAccent, S, S, function () {
        return isNight ? '#EE584A' : '#B7281F';
      });
      ctx.save();
      ctx.globalAlpha = isNight ? 0.86 : 0.82;
      ctx.drawImage(acc, 0, 0, S, S);
      ctx.restore();
    }

    spriteCache[key] = c;
    return c;
  }

  // =========================================================================
  // 玄龟摇钱 2× HiDPI 写实物理动画舞台
  // =========================================================================
  function createStage(canvas, opts) {
    var options = opts || {};
    var destroyed = false;
    var rafId = 0;
    var phase = 'idle'; // 'idle' | 'shaking' | 'pouring' | 'settled'
    var phaseStart = 0;
    var lastClinkAt = 0;
    var pendingYao = null;
    var settledYao = null;
    var onTossDone = null;

    var coinsState = [
      { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, flip: 0, vflip: 0, vrot: 0, side: 1, bounces: 0, settled: true, targetX: -54, targetY: 42 },
      { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, flip: 0, vflip: 0, vrot: 0, side: 1, bounces: 0, settled: true, targetX: 0, targetY: 56 },
      { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, flip: 0, vflip: 0, vrot: 0, side: 0, bounces: 0, settled: true, targetX: 54, targetY: 42 }
    ];
    var sparks = [];
    var ripples = [];

    function getPal() {
      var isDay = (ZQK.State && ZQK.State.data.colorMode === 'day');
      if (isDay) {
        return {
          isNight: false,
          bgTop: '#F7F4EA',
          bgBot: '#ECE6D6',
          ringGold: 'rgba(176, 130, 52, 0.36)',
          ringCyan: 'rgba(30, 67, 90, 0.28)',
          shellDark: '#3B2C1F',
          shellMid: '#6E5035',
          shellLight: '#9C764D',
          shellRim: '#C79B52',
          shellLine: 'rgba(246, 232, 198, 0.62)',
          cinnabar: '#B7281F',
          coinGold1: '#E5BE70',
          coinGold2: '#B58435',
          coinEdge: '#7D571D',
          coinText: '#4F3410',
          textMain: '#1E435A',
          textSub: 'rgba(30, 29, 26, 0.68)'
        };
      }
      return {
        isNight: true,
        bgTop: '#121722',
        bgBot: '#090C13',
        ringGold: 'rgba(230, 194, 122, 0.34)',
        ringCyan: 'rgba(119, 187, 209, 0.28)',
        shellDark: '#1C1612',
        shellMid: '#3C2B1D',
        shellLight: '#694B30',
        shellRim: '#D8B168',
        shellLine: 'rgba(240, 208, 138, 0.68)',
        cinnabar: '#EE584A',
        coinGold1: '#F1D08A',
        coinGold2: '#B8893D',
        coinEdge: '#6E4C1B',
        coinText: '#3A240B',
        textMain: '#F2E8D5',
        textSub: 'rgba(236, 224, 200, 0.72)'
      };
    }

    function spawnSparks(cx, cy, count) {
      for (var i = 0; i < count; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 25 + Math.random() * 85;
        sparks.push({
          x: cx + (Math.random() - 0.5) * 32,
          y: cy + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          life: 1,
          r: 1.2 + Math.random() * 1.8,
          isRed: i % 5 === 0
        });
      }
    }

    function spawnRipple(x, y, radiusMax) {
      ripples.push({ x: x, y: y, t: 0, maxR: radiusMax || 32 });
    }

    function drawCopperTray(ctx, cx, cy, R, timeSec, pal) {
      ctx.save();
      ctx.translate(cx, cy);

      // 案台柔光
      var bgGrad = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.18);
      bgGrad.addColorStop(0, pal.isNight ? 'rgba(230, 194, 122, 0.08)' : 'rgba(182, 136, 59, 0.10)');
      bgGrad.addColorStop(0.7, pal.isNight ? 'rgba(119, 187, 209, 0.04)' : 'rgba(30, 67, 90, 0.04)');
      bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.18, 0, Math.PI * 2);
      ctx.fill();

      // 极细透视八卦铜盘（压扁为 0.76 营造俯视案台纵深）
      ctx.scale(1, 0.76);
      ctx.save();
      ctx.rotate(timeSec * 0.065);

      var traySprite = getTraySprite(pal.isNight);
      if (traySprite) {
        // bagua-tray-ink 外径占画布 486/512 ≈ 0.949
        var drawSize = (R / 0.474) * 1.06;
        ctx.drawImage(traySprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      } else {
        ctx.strokeStyle = pal.ringGold;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = pal.ringCyan;
        ctx.lineWidth = 0.85;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        for (var i = 0; i < 24; i++) {
          var a = (i / 24) * Math.PI * 2;
          var r0 = i % 3 === 0 ? R * 0.88 : R * 0.94;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
          ctx.strokeStyle = i % 3 === 0 ? pal.ringGold : pal.ringCyan;
          ctx.lineWidth = i % 3 === 0 ? 1.1 : 0.7;
          ctx.stroke();
        }
        var guaNames = ['离', '坤', '兑', '乾', '坎', '艮', '震', '巽'];
        ctx.font = '11px "ZQK XiaoWei", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = pal.isNight ? 'rgba(230, 194, 122, 0.56)' : 'rgba(30, 67, 90, 0.56)';
        for (var g = 0; g < 8; g++) {
          var ga = -Math.PI / 2 + (g / 8) * Math.PI * 2;
          ctx.save();
          ctx.rotate(ga + Math.PI / 2);
          ctx.fillText(guaNames[g], 0, -R * 0.90);
          ctx.restore();
        }
      }
      ctx.restore();

      ctx.restore();
    }

    // 古籍雕版双通道玄龟甲壳（带矢量安全回退）
    function drawTurtleShell(ctx, x, y, scale, rotRad, tilt, shakeGlow, pal) {
      ctx.save();
      ctx.translate(x, y);

      // 案台投影
      ctx.save();
      ctx.translate(5, 40 * scale - tilt * 12);
      ctx.scale(1.06, 0.42);
      var sh = ctx.createRadialGradient(0, 0, 8, 0, 0, 58 * scale);
      sh.addColorStop(0, pal.isNight ? 'rgba(0,0,0,0.62)' : 'rgba(30,24,18,0.26)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.arc(0, 0, 58 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.rotate(rotRad);
      ctx.scale(scale, scale * (1 - tilt * 0.12));

      // 摇动时背甲边缘泛起鎏金与朱砂微芒
      if (shakeGlow > 0.02) {
        var gl = ctx.createRadialGradient(0, 0, 14, 0, 0, 82);
        gl.addColorStop(0, 'rgba(230, 194, 122, ' + (shakeGlow * 0.42).toFixed(3) + ')');
        gl.addColorStop(0.65, 'rgba(238, 88, 74, ' + (shakeGlow * 0.18).toFixed(3) + ')');
        gl.addColorStop(1, 'rgba(230, 194, 122, 0)');
        ctx.fillStyle = gl;
        ctx.beginPath();
        ctx.arc(0, 0, 82, 0, Math.PI * 2);
        ctx.fill();
      }

      var shellSprite = getShellSprite(pal.isNight);
      if (shellSprite) {
        // 1024 画布内龟甲高约 812px (79.3%)，映射到 ~148px 基准盒使甲壳高度约 118px，饱满大气
        var box = 148;
        ctx.drawImage(shellSprite, -box * 0.5, -box * 0.5, box, box);
        ctx.restore();
        return;
      }

      // 矢量安全回退（图片加载前首帧零闪烁）
      ctx.beginPath();
      ctx.moveTo(0, -54);
      ctx.bezierCurveTo(32, -52, 46, -24, 44, 6);
      ctx.bezierCurveTo(42, 34, 24, 52, 0, 56);
      ctx.bezierCurveTo(-24, 52, -42, 34, -44, 6);
      ctx.bezierCurveTo(-46, -24, -32, -52, 0, -54);
      ctx.closePath();

      var bodyGrad = ctx.createRadialGradient(-12, -16, 4, 0, 4, 62);
      bodyGrad.addColorStop(0, pal.shellLight);
      bodyGrad.addColorStop(0.55, pal.shellMid);
      bodyGrad.addColorStop(1, pal.shellDark);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = pal.shellRim;
      ctx.stroke();

      ctx.restore();
    }

    // 绘制一枚带 3D 翻转透视与真实方孔镂空的古籍雕版开元通宝
    function drawCoin(ctx, c, cx, cy, pal) {
      var sx = cx + c.x;
      var sy = cy + c.y;
      var r = 21.5;

      // 地面投影（离地越高影越淡越远）
      ctx.save();
      ctx.translate(sx, sy + 7);
      var shadowScale = Math.max(0.45, 1 - c.z / 140);
      ctx.scale(shadowScale, shadowScale * 0.55);
      ctx.fillStyle = pal.isNight
        ? 'rgba(0, 0, 0, ' + (0.50 * shadowScale).toFixed(2) + ')'
        : 'rgba(30, 24, 18, ' + (0.24 * shadowScale).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 铜钱本体（含高度 z 与 3D 翻转压扁）
      var cosF = Math.cos(c.flip);
      var syScale = Math.max(0.14, Math.abs(cosF));
      var showingBack = c.settled ? (c.side === 1) : (cosF >= 0);

      ctx.save();
      ctx.translate(sx, Math.max(56, sy - c.z));
      ctx.rotate(c.rot);
      ctx.scale(1, syScale);

      var coinSprite = getCoinSprite(showingBack, pal.isNight);
      if (coinSprite) {
        // 铜钱厚度侧边（仅在倾斜翻转时显现，带方孔镂空不封死中心）
        if (syScale < 0.88) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, 2.8, r, 0, Math.PI * 2);
          ctx.fillStyle = pal.isNight ? '#5C4321' : '#8A6732';
          ctx.fill();
          ctx.restore();
        }
        // 512 画布中铜钱外径 R_out=224 (448/512=0.875)，因此 drawBox = 2*r / 0.875
        var coinBox = (r * 2) / 0.875;
        ctx.drawImage(coinSprite, -coinBox * 0.5, -coinBox * 0.5, coinBox, coinBox);
      } else {
        // 矢量安全回退
        if (syScale < 0.85) {
          ctx.beginPath();
          ctx.arc(0, 2.6, r, 0, Math.PI * 2);
          ctx.fillStyle = pal.coinEdge;
          ctx.fill();
        }
        var cg = ctx.createRadialGradient(-5, -6, 2, 0, 0, r);
        cg.addColorStop(0, pal.coinGold1);
        cg.addColorStop(0.68, pal.coinGold2);
        cg.addColorStop(1, pal.coinEdge);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = cg;
        ctx.fill();
        var hole = 5.4;
        ctx.fillStyle = pal.isNight ? '#0E121B' : '#EAE3D2';
        ctx.fillRect(-hole, -hole, hole * 2, hole * 2);
      }
      ctx.restore();

      // 落地稳态后标出「背 · 阳」/「字 · 阴」微标签（与铜钱底缘保持清晰间距）
      if (c.settled && phase === 'settled') {
        ctx.save();
        ctx.font = '600 10.5px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = c.side === 1 ? pal.cinnabar : pal.textSub;
        ctx.fillText(c.side === 1 ? '背 · 阳' : '字 · 阴', sx, sy + 35);
        ctx.restore();
      }
    }

    function launchCoins(yao) {
      var slots = [
        { x: -72 + (Math.random() - 0.5) * 10, y: 30 + (Math.random() - 0.5) * 6 },
        { x: (Math.random() - 0.5) * 10, y: 44 + (Math.random() - 0.5) * 6 },
        { x: 72 + (Math.random() - 0.5) * 10, y: 30 + (Math.random() - 0.5) * 6 }
      ];
      for (var i = 0; i < 3; i++) {
        var c = coinsState[i];
        c.x = (i - 1) * 9;
        c.y = -4;
        c.z = 26 + i * 6;
        c.vx = (slots[i].x - c.x) * 1.55;
        c.vy = (slots[i].y - c.y) * 1.55;
        c.vz = 72 + Math.random() * 34;
        c.rot = Math.random() * Math.PI * 2;
        c.vrot = (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 4);
        c.flip = Math.random() * Math.PI;
        c.vflip = 16 + Math.random() * 8;
        c.side = yao.coins[i];
        c.bounces = 0;
        c.settled = false;
        c.targetX = slots[i].x;
        c.targetY = slots[i].y;
      }
    }

    function triggerToss(yao, doneCb) {
      pendingYao = yao || castOneYao();
      onTossDone = doneCb || null;
      phase = 'shaking';
      phaseStart = performance.now();
      lastClinkAt = 0;
      for (var i = 0; i < 3; i++) {
        coinsState[i].settled = false;
      }
      playShakeClink(0.9);
      return pendingYao;
    }

    function setSettled(yao) {
      settledYao = yao || null;
      phase = yao ? 'settled' : 'idle';
      var xs = [-72, 0, 72];
      var ys = [30, 44, 30];
      for (var i = 0; i < 3; i++) {
        var c = coinsState[i];
        c.x = xs[i];
        c.y = ys[i];
        c.z = 0;
        c.rot = (i - 1) * 0.25;
        c.flip = 0;
        c.side = yao ? yao.coins[i] : (i % 2);
        c.settled = true;
      }
    }

    var lastTick = performance.now();
    function frame(now) {
      if (destroyed) return;
      rafId = requestAnimationFrame(frame);
      if (!canvas || !canvas.isConnected) {
        destroyed = true;
        return;
      }
      var rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;

      var dpr = Math.min(root.devicePixelRatio || 1, 2);
      var cw = Math.round(rect.width * dpr);
      var ch = Math.round(rect.height * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      var ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var dt = Math.min(0.04, (now - lastTick) * 0.001);
      lastTick = now;
      var timeSec = now * 0.001;
      var w = rect.width;
      var h = rect.height;
      var cx = w * 0.5;
      var cy = h * 0.52;
      var pal = getPal();

      // 透明清屏：让古籍雕版玄龟与八卦铜盘完全浮空融于无框星仪宇宙
      ctx.clearRect(0, 0, w, h);

      var trayR = Math.min(w * 0.40, h * 0.44);
      drawCopperTray(ctx, cx, cy + 12, trayR, timeSec, pal);

      // 状态推进
      var shellX = cx;
      var shellY = cy - 26;
      var shellRot = Math.sin(timeSec * 1.4) * 0.03;
      var shellTilt = 0;
      var shakeGlow = 0;

      if (phase === 'shaking') {
        var el = (now - phaseStart) * 0.001;
        var dur = 0.66;
        var p = Math.min(1, el / dur);
        var env = Math.sin(p * Math.PI);
        shellX = cx + Math.sin(el * 54) * 16 * env + Math.cos(el * 31) * 5;
        shellY = cy - 34 + Math.cos(el * 46) * 9 * env - env * 10;
        shellRot = Math.sin(el * 42) * 0.34 * env;
        shellTilt = env * 0.25;
        shakeGlow = env;

        if (now - lastClinkAt > 88) {
          lastClinkAt = now;
          playShakeClink(env);
          spawnSparks(shellX, shellY + 12, 4);
        }
        if (el >= dur) {
          phase = 'pouring';
          phaseStart = now;
          launchCoins(pendingYao);
          spawnSparks(cx, cy - 16, 14);
        }
      } else if (phase === 'pouring') {
        var el2 = (now - phaseStart) * 0.001;
        var pourEnv = Math.max(0, 1 - el2 / 0.55);
        shellX = cx - pourEnv * 14;
        shellY = cy - 34 - pourEnv * 10;
        shellRot = -0.68 * pourEnv;
        shellTilt = pourEnv * 0.5;
        shakeGlow = pourEnv * 0.6;

        var allSettled = true;
        for (var i = 0; i < 3; i++) {
          var c = coinsState[i];
          if (c.settled) continue;
          allSettled = false;
          c.vz -= 540 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.rot += c.vrot * dt;
          c.flip += c.vflip * dt;
          // 轻微向目标点收拢防止飞出画面
          c.vx += (c.targetX - c.x) * 1.4 * dt;
          c.vy += (c.targetY - c.y) * 1.4 * dt;
          c.vx *= Math.pow(0.28, dt);
          c.vy *= Math.pow(0.28, dt);

          if (c.z <= 0) {
            c.z = 0;
            c.bounces += 1;
            if (Math.abs(c.vz) > 48 && c.bounces <= 3) {
              c.vz = -c.vz * 0.44;
              c.vflip *= 0.58;
              c.vrot *= 0.62;
              playCoinBounce(0.92 + i * 0.11, 0.05 / c.bounces);
              spawnRipple(cx + c.x, cy + c.y, 26 + (3 - c.bounces) * 8);
            } else {
              c.vz = 0;
              c.vx = 0;
              c.vy = 0;
              c.flip = 0;
              c.settled = true;
              playCoinBounce(1.0 + i * 0.08, 0.024);
              spawnRipple(cx + c.x, cy + c.y, 22);
            }
          }
        }
        if (allSettled || el2 > 1.25) {
          for (var j = 0; j < 3; j++) {
            coinsState[j].z = 0;
            coinsState[j].flip = 0;
            coinsState[j].settled = true;
          }
          settledYao = pendingYao;
          phase = 'settled';
          if (onTossDone) {
            var cb = onTossDone;
            onTossDone = null;
            cb(settledYao);
          }
        }
      } else if (phase === 'settled') {
        shellY = cy - 48;
      }

      // 落地涟漪
      for (var ri = ripples.length - 1; ri >= 0; ri--) {
        var rp = ripples[ri];
        rp.t += dt * 2.1;
        if (rp.t >= 1) { ripples.splice(ri, 1); continue; }
        ctx.save();
        ctx.translate(rp.x, rp.y);
        ctx.scale(1, 0.58);
        ctx.beginPath();
        ctx.arc(0, 0, 8 + rp.t * rp.maxR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(230, 194, 122, ' + ((1 - rp.t) * 0.65).toFixed(3) + ')';
        ctx.lineWidth = 1.4 * (1 - rp.t * 0.5);
        ctx.stroke();
        ctx.restore();
      }

      // 龟壳（按 356px 超大玄龟祭坛自适应缩放，威武居中偏上）
      var shellScale = Math.min(1.28, Math.max(0.86, h / 255));
      drawTurtleShell(ctx, shellX, shellY, shellScale, shellRot, shellTilt, shakeGlow, pal);

      // 铜钱（pouring 与 settled 时可见；idle 时静止陈列三钱于案台前）
      if (phase !== 'shaking') {
        for (var ci = 0; ci < 3; ci++) {
          drawCoin(ctx, coinsState[ci], cx, cy, pal);
        }
      }

      // 金粉火花粒子
      for (var si = sparks.length - 1; si >= 0; si--) {
        var sp = sparks[si];
        sp.life -= dt * 1.9;
        if (sp.life <= 0) { sparks.splice(si, 1); continue; }
        sp.vy += 120 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        ctx.fillStyle = sp.isRed
          ? 'rgba(238, 88, 74, ' + (sp.life * 0.85).toFixed(3) + ')'
          : 'rgba(241, 208, 138, ' + (sp.life * 0.9).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * sp.life, 0, Math.PI * 2);
        ctx.fill();
      }

      // 顶部状态浮标（带半透明胶囊底衬，与下方龟甲铜钱分层）
      ctx.save();
      ctx.font = '11.5px "ZQK XiaoWei", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      var caption = phase === 'shaking'
        ? '玄龟纳气 · 三钱相击…'
        : phase === 'pouring'
          ? '倾甲落钱 · 定爻成型…'
          : (settledYao
            ? ('落盘：' + settledYao.coinDesc + ' → ' + settledYao.typeLabel + (settledYao.mark ? ' ' + settledYao.mark + '（动爻）' : '（静爻）'))
            : '诚心默念所问之事 · 点击下方摇动玄龟甲壳');
      var capW = ctx.measureText(caption).width + 24;
      ctx.fillStyle = pal.isNight ? 'rgba(9, 13, 21, 0.72)' : 'rgba(250, 247, 239, 0.84)';
      ctx.beginPath();
      ctx.roundRect(cx - capW * 0.5, 6, capW, 22, 999);
      ctx.fill();
      ctx.fillStyle = pal.textSub;
      ctx.fillText(caption, cx, 21);
      ctx.restore();
    }

    setSettled(options.initialYao || null);
    rafId = requestAnimationFrame(frame);

    return {
      triggerToss: triggerToss,
      setSettled: setSettled,
      isBusy: function () { return phase === 'shaking' || phase === 'pouring'; },
      destroy: function () {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
      }
    };
  }

  ZQK.LiuYao = {
    TRIGRAMS: TRIGRAMS,
    YAO_POS_NAMES: YAO_POS_NAMES,
    castOneYao: castOneYao,
    buildYaoFromCoins: buildYaoFromCoins,
    lookupHexagram: lookupHexagram,
    buildResult: buildResult,
    createStage: createStage
  };
})(typeof window !== 'undefined' ? window : globalThis);
