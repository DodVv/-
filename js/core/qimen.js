(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var SAN_QI_LIU_YI = ['戊', '己', '庚', '辛', '壬', '癸', '丁', '丙', '乙'];
  var DOORS = ['休门', '生门', '伤门', '杜门', '景门', '死门', '惊门', '开门'];
  var STARS = ['天蓬', '天任', '天冲', '天辅', '天英', '天芮', '天柱', '天心'];
  var GODS = ['值符', '腾蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天'];

  // 洛书九宫（按界面九宫格从左上到右下顺序：巽4 离9 坤2 / 震3 中5 兑7 / 艮8 坎1 乾6）
  var PALACE_META = [
    { num: 4, gua: '巽', dir: '东南', wuxing: '木', ringIndex: 3 },
    { num: 9, gua: '离', dir: '正南', wuxing: '火', ringIndex: 4 },
    { num: 2, gua: '坤', dir: '西南', wuxing: '土', ringIndex: 5 },
    { num: 3, gua: '震', dir: '正东', wuxing: '木', ringIndex: 2 },
    { num: 5, gua: '中', dir: '中宫', wuxing: '土', ringIndex: -1 },
    { num: 7, gua: '兑', dir: '正西', wuxing: '金', ringIndex: 6 },
    { num: 8, gua: '艮', dir: '东北', wuxing: '土', ringIndex: 1 },
    { num: 1, gua: '坎', dir: '正北', wuxing: '水', ringIndex: 0 },
    { num: 6, gua: '乾', dir: '西北', wuxing: '金', ringIndex: 7 }
  ];

  // 小六壬六神（顺时针掐左手食指下->上->中指上->无名指上->下->中指下）
  var XIAOLIUREN_GODS = [
    {
      name: '大安',
      wuxing: '木',
      color: '#1E435A',
      nature: '大吉 · 安泰',
      finger: '食指根节（大安位）',
      fingerId: 'index-base',
      direction: '正东 / 东南',
      verdict: '身不动时，五行属木，事态稳固安泰。宜守正蓄势、按部就班，忌盲目折腾变阵。',
      advice: '先稳住基本盘，既有计划可推进；寻人得见，谋事可成但求稳不求急。'
    },
    {
      name: '留连',
      wuxing: '水',
      color: '#5C584F',
      nature: '平偏凶 · 迟滞',
      finger: '食指尖节（留连位）',
      fingerId: 'index-tip',
      direction: '正北',
      verdict: '事多纠缠拖延，暗中尚有未明之变量，急进易陷入泥淖。',
      advice: '暂缓拍板，核实关键信息与对方真实意图；宜复盘查漏，以静制动。'
    },
    {
      name: '速喜',
      wuxing: '火',
      color: '#B7281F',
      nature: '上吉 · 迅捷',
      finger: '中指尖节（速喜位）',
      fingerId: 'middle-tip',
      direction: '正南',
      verdict: '喜讯将至，贵人得力，时机就在眼前，宜果断出手把握窗口。',
      advice: '当断则断，通信、签约、表态皆利；早上或午时行动尤佳。'
    },
    {
      name: '赤口',
      wuxing: '金',
      color: '#B7392E',
      nature: '凶 · 口舌是非',
      finger: '无名指尖节（赤口位）',
      fingerId: 'ring-tip',
      direction: '正西',
      verdict: '主官非口舌、言语冲撞或条款暗藏锋芒，防情绪化决策。',
      advice: '少争辩、留书面凭据；重要合作须逐条核对边界，避开正面硬碰。'
    },
    {
      name: '小吉',
      wuxing: '水',
      color: '#2B6E68',
      nature: '中吉 · 合和',
      finger: '无名指根节（小吉位）',
      fingerId: 'ring-base',
      direction: '西南 / 正北',
      verdict: '和合顺遂，多得人助与协作之利，虽非暴发但细水长流。',
      advice: '主动联络盟友与同行者，合作共赢胜过单打独斗。'
    },
    {
      name: '空亡',
      wuxing: '土',
      color: '#716B60',
      nature: '下凶 · 虚耗',
      finger: '中指根节（空亡位）',
      fingerId: 'middle-base',
      direction: '中宫内敛',
      verdict: '音信难通、期望落空或方向失准，外求无益反耗心力。',
      advice: '宜止损收手、向内修整，重新校准目标后再行起局。'
    }
  ];

  var DOOR_DESC = {
    '休门': '吉门 · 宜休养生息、拜谒贵人、疏通关系与长线谋划。',
    '生门': '大吉 · 生发兴旺之象，利求财、立业、启动新项目。',
    '伤门': '平偏凶 · 主竞争、突破、行动冲击，宜攻坚克难，慎防摩擦。',
    '杜门': '平门 · 宜闭关钻研、保密蓄力、技术攻关，不宜高调张扬。',
    '景门': '中平 · 主文书、声名、方案呈现与传播，防虚火过旺。',
    '死门': '凶门 · 宜旧事了断、断舍离与复盘归零，忌盲目扩张。',
    '惊门': '凶门 · 主风波、质疑、突发变数，宜先备预案再发声。',
    '开门': '大吉 · 格局豁达通畅，利开创、面试、赴任与公开推进。'
  };

  function getShichenInfo(date) {
    var d = date || new Date();
    var h = d.getHours();
    var branchIdx = Math.floor(((h + 1) % 24) / 2); // 23-1点为子(0)
    var dayBase = Math.floor(d.getTime() / 86400000) + 17;
    var dayStemIdx = ((dayBase % 10) + 10) % 10;
    var dayBranchIdx = ((dayBase % 12) + 12) % 12;

    // 五鼠遁求时干
    var hourStemStart = (dayStemIdx % 5) * 2;
    var hourStemIdx = (hourStemStart + branchIdx) % 10;

    var yearOffset = d.getFullYear() - 1984;
    var yearStem = STEMS[((yearOffset % 10) + 10) % 10];
    var yearBranch = BRANCHES[((yearOffset % 12) + 12) % 12];

    var monthApprox = d.getMonth() + 1; // 1-12
    var dayApprox = d.getDate();

    return {
      date: d,
      yearGZ: yearStem + yearBranch,
      dayGZ: STEMS[dayStemIdx] + BRANCHES[dayBranchIdx],
      hourGZ: STEMS[hourStemIdx] + BRANCHES[branchIdx],
      hourBranch: BRANCHES[branchIdx],
      hourIndex: branchIdx + 1, // 1..12
      monthNum: monthApprox,
      dayNum: dayApprox,
      displayText: yearStem + yearBranch + '年 · ' + STEMS[dayStemIdx] + BRANCHES[dayBranchIdx] + '日 · ' + STEMS[hourStemIdx] + BRANCHES[branchIdx] + '时'
    };
  }

  function hashTextToThreeNums(text) {
    var clean = String(text || '').trim();
    if (!clean) return [3, 6, 9];
    var s1 = 0, s2 = 0, s3 = 0;
    for (var i = 0; i < clean.length; i++) {
      var code = clean.charCodeAt(i);
      s1 += code;
      s2 += code * (i + 1);
      s3 ^= code << (i % 5);
    }
    return [(Math.abs(s1) % 9) + 1, (Math.abs(s2) % 9) + 1, (Math.abs(s3) % 9) + 1];
  }

  function divinateXiaoLiuRen(mode, nums, questionText) {
    var info = getShichenInfo(new Date());
    var n1, n2, n3;
    if (mode === 'numbers' && nums && nums.length === 3) {
      n1 = Math.max(1, parseInt(nums[0], 10) || 1);
      n2 = Math.max(1, parseInt(nums[1], 10) || 1);
      n3 = Math.max(1, parseInt(nums[2], 10) || 1);
    } else if (mode === 'text' && questionText && questionText.trim().length > 0) {
      var arr = hashTextToThreeNums(questionText);
      n1 = arr[0];
      n2 = arr[1];
      n3 = arr[2];
    } else {
      n1 = info.monthNum;
      n2 = info.dayNum;
      n3 = info.hourIndex;
    }

    var idx1 = (n1 - 1) % 6;
    var idx2 = (idx1 + n2 - 1) % 6;
    var idx3 = (idx2 + n3 - 1) % 6;

    var g1 = XIAOLIUREN_GODS[idx1];
    var g2 = XIAOLIUREN_GODS[idx2];
    var g3 = XIAOLIUREN_GODS[idx3];

    return {
      shichen: info,
      inputs: [n1, n2, n3],
      steps: [
        { stage: '初传 · 起因', god: g1 },
        { stage: '中传 · 过程', god: g2 },
        { stage: '终传 · 归宿', god: g3 }
      ],
      finalGod: g3,
      summary: g1.name + '起势，经' + g2.name + '转折，终落【' + g3.name + '】——' + g3.verdict
    };
  }

  // 时家奇门简化排盘（保证九宫、三奇六仪、八门、九星、八神结构完整且随时辰动态流转）
  function buildQiMenPan(date, seedOffset) {
    var info = getShichenInfo(date || new Date());
    var month = info.date.getMonth() + 1;
    var isYang = month >= 1 && month <= 6; // 冬至后阳遁，夏至后阴遁（简律演示）
    var ju = ((info.dayNum + info.hourIndex + (seedOffset || 0)) % 9) + 1;
    var dunLabel = (isYang ? '阳遁' : '阴遁') + '第' + ju + '局';

    // 按洛书外八宫顺排八门八星八神
    var doorShift = (info.hourIndex + ju) % 8;
    var starShift = (info.hourIndex + Math.floor(ju / 2)) % 8;
    var godShift = (info.hourIndex + (isYang ? 1 : 5)) % 8;

    var zhiFuPalaceNum = PALACE_META.filter(function (p) { return p.ringIndex === starShift; })[0].num;
    var zhiShiDoor = DOORS[(doorShift + 1) % 8];

    var palaces = PALACE_META.map(function (meta, idx) {
      var earthStem = SAN_QI_LIU_YI[(meta.num + ju - 2 + 9) % 9];
      var heavenStem = SAN_QI_LIU_YI[(meta.num + ju + info.hourIndex) % 9];

      if (meta.num === 5) {
        return {
          num: 5,
          gua: meta.gua,
          dir: meta.dir,
          wuxing: meta.wuxing,
          earthStem: earthStem,
          heavenStem: heavenStem,
          door: '寄坤',
          star: '天禽',
          god: '中枢',
          isZhiFu: false,
          isZhiShi: false,
          detail: '中五宫乃太极枢机，寄宫坤二，宜守中庸之道、稳住核心阵地。'
        };
      }

      var rIdx = meta.ringIndex;
      var door = DOORS[(rIdx + doorShift) % 8];
      var star = STARS[(rIdx + starShift) % 8];
      var god = GODS[(rIdx + godShift) % 8];
      var isZhiFu = meta.num === zhiFuPalaceNum;
      var isZhiShi = door === zhiShiDoor;

      return {
        num: meta.num,
        gua: meta.gua,
        dir: meta.dir,
        wuxing: meta.wuxing,
        earthStem: earthStem,
        heavenStem: heavenStem,
        door: door,
        star: star,
        god: god,
        isZhiFu: isZhiFu,
        isZhiShi: isZhiShi,
        detail:
          meta.gua + meta.num + '宫（' + meta.dir + '·' + meta.wuxing + '）：天盘「' + heavenStem + '」临地盘「' + earthStem + '」，' +
          star + '星照临，' + god + '护持。' + (DOOR_DESC[door] || '')
      };
    });

    return {
      shichen: info,
      dunLabel: dunLabel,
      zhiFuPalaceNum: zhiFuPalaceNum,
      zhiShiDoor: zhiShiDoor,
      palaces: palaces
    };
  }

  ZQK.QiMen = {
    STEMS: STEMS,
    BRANCHES: BRANCHES,
    XIAOLIUREN_GODS: XIAOLIUREN_GODS,
    getShichenInfo: getShichenInfo,
    divinateXiaoLiuRen: divinateXiaoLiuRen,
    buildQiMenPan: buildQiMenPan
  };
})(typeof window !== 'undefined' ? window : globalThis);
