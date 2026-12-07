// ⚠️ 此文件由 server-chart 的 npm run gen:harmony-sample 自动生成，请勿手改。
// 数据来源：server-chart 引擎实测排盘（1990-06-15 14:30 男，东经 116.4°）。
import type { ChartAnalysis, ChartData, ChartMeta } from '../model/ChartData';

export const SAMPLE_META: ChartMeta = {
  "trueSolarUsed": true,
  "longitude": 116.4,
  "longitudeCorrectionMinutes": -14.4,
  "equationOfTimeMinutes": -0.05,
  "branch": 7,
  "dayOffset": 0,
  "unknownTime": false,
  "warnings": []
};

export const SAMPLE_CHART: ChartData = {
  "birthInfo": {
    "year": 1990,
    "month": 6,
    "day": 15,
    "hour": 7,
    "gender": "male"
  },
  "lunarInfo": {
    "lunarYear": 1990,
    "lunarMonth": 5,
    "lunarDay": 23,
    "isLeapMonth": false,
    "fourPillars": [
      "庚午",
      "壬午",
      "辛亥",
      "乙未"
    ]
  },
  "mingGongBranch": 11,
  "shenGongBranch": 1,
  "wuxingJuName": "土五局",
  "palaces": [
    {
      "branch": 0,
      "stem": 4,
      "name": "父母",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "廉贞",
          "type": "major",
          "brightnessRaw": "平"
        },
        {
          "name": "天相",
          "type": "major",
          "brightnessRaw": "庙"
        },
        {
          "name": "解神",
          "type": "lucky",
          "brightnessRaw": "庙"
        },
        {
          "name": "恩光",
          "type": "lucky",
          "brightnessRaw": "平"
        },
        {
          "name": "天哭",
          "type": "sha",
          "brightnessRaw": "平"
        },
        {
          "name": "天虚",
          "type": "sha",
          "brightnessRaw": "陷"
        }
      ],
      "daXianAge": [
        15,
        24
      ]
    },
    {
      "branch": 1,
      "stem": 5,
      "name": "福德",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": true,
      "stars": [
        {
          "name": "天梁",
          "type": "major",
          "brightnessRaw": "旺"
        },
        {
          "name": "天魁",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "台辅",
          "type": "lucky"
        },
        {
          "name": "天刑",
          "type": "sha",
          "brightnessRaw": "陷"
        },
        {
          "name": "龙德",
          "type": "minor"
        },
        {
          "name": "大耗",
          "type": "sha",
          "brightnessRaw": "平"
        }
      ],
      "daXianAge": [
        25,
        34
      ]
    },
    {
      "branch": 2,
      "stem": 4,
      "name": "田宅",
      "isEmpty": false,
      "isCurrentDaXian": true,
      "isShenGong": false,
      "stars": [
        {
          "name": "七杀",
          "type": "major",
          "brightnessRaw": "庙"
        },
        {
          "name": "天厨",
          "type": "minor"
        },
        {
          "name": "蜚廉",
          "type": "sha"
        }
      ],
      "daXianAge": [
        35,
        44
      ]
    },
    {
      "branch": 3,
      "stem": 5,
      "name": "官禄",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "天同",
          "type": "major",
          "brightnessRaw": "平",
          "siHua": "忌"
        },
        {
          "name": "文昌",
          "type": "lucky",
          "brightnessRaw": "利"
        },
        {
          "name": "天喜",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "咸池",
          "type": "minor",
          "brightnessRaw": "平"
        },
        {
          "name": "天德",
          "type": "lucky",
          "brightnessRaw": "平"
        }
      ],
      "daXianAge": [
        45,
        54
      ]
    },
    {
      "branch": 4,
      "stem": 6,
      "name": "仆役",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "武曲",
          "type": "major",
          "brightnessRaw": "庙",
          "siHua": "权"
        },
        {
          "name": "地空",
          "type": "sha",
          "brightnessRaw": "陷"
        },
        {
          "name": "凤阁",
          "type": "lucky",
          "brightnessRaw": "陷"
        },
        {
          "name": "寡宿",
          "type": "sha",
          "brightnessRaw": "陷"
        },
        {
          "name": "天伤",
          "type": "sha",
          "brightnessRaw": "平"
        },
        {
          "name": "年解",
          "type": "lucky",
          "brightnessRaw": "庙"
        }
      ],
      "daXianAge": [
        55,
        64
      ]
    },
    {
      "branch": 5,
      "stem": 7,
      "name": "迁移",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "太阳",
          "type": "major",
          "brightnessRaw": "旺",
          "siHua": "禄"
        },
        {
          "name": "天姚",
          "type": "minor",
          "brightnessRaw": "平"
        },
        {
          "name": "天才",
          "type": "lucky",
          "brightnessRaw": "庙"
        },
        {
          "name": "天巫",
          "type": "lucky"
        },
        {
          "name": "破碎",
          "type": "minor",
          "brightnessRaw": "陷"
        }
      ],
      "daXianAge": [
        65,
        74
      ]
    },
    {
      "branch": 6,
      "stem": 8,
      "name": "疾厄",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "破军",
          "type": "major",
          "brightnessRaw": "庙"
        },
        {
          "name": "右弼",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "地劫",
          "type": "sha",
          "brightnessRaw": "庙"
        },
        {
          "name": "三台",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "天福",
          "type": "lucky",
          "brightnessRaw": "平"
        },
        {
          "name": "截空",
          "type": "sha",
          "brightnessRaw": "庙"
        },
        {
          "name": "阴煞",
          "type": "sha"
        },
        {
          "name": "天使",
          "type": "sha",
          "brightnessRaw": "平"
        }
      ],
      "daXianAge": [
        75,
        84
      ]
    },
    {
      "branch": 7,
      "stem": 9,
      "name": "财帛",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "天机",
          "type": "major",
          "brightnessRaw": "陷"
        },
        {
          "name": "天钺",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "陀罗",
          "type": "sha",
          "brightnessRaw": "庙"
        },
        {
          "name": "天寿",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "天月",
          "type": "sha"
        },
        {
          "name": "天空",
          "type": "sha",
          "brightnessRaw": "陷"
        },
        {
          "name": "副截",
          "type": "sha",
          "brightnessRaw": "庙"
        }
      ],
      "daXianAge": [
        85,
        94
      ]
    },
    {
      "branch": 8,
      "stem": 0,
      "name": "子女",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "紫微",
          "type": "major",
          "brightnessRaw": "旺"
        },
        {
          "name": "天府",
          "type": "major",
          "brightnessRaw": "得"
        },
        {
          "name": "左辅",
          "type": "lucky",
          "brightnessRaw": "平"
        },
        {
          "name": "禄存",
          "type": "lucky",
          "brightnessRaw": "庙"
        },
        {
          "name": "天马",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "火星",
          "type": "sha",
          "brightnessRaw": "陷"
        },
        {
          "name": "八座",
          "type": "lucky",
          "brightnessRaw": "庙"
        },
        {
          "name": "天贵",
          "type": "lucky",
          "brightnessRaw": "陷"
        },
        {
          "name": "孤辰",
          "type": "sha",
          "brightnessRaw": "平"
        }
      ],
      "daXianAge": [
        95,
        104
      ]
    },
    {
      "branch": 9,
      "stem": 1,
      "name": "夫妻",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "太阴",
          "type": "major",
          "brightnessRaw": "旺",
          "siHua": "科"
        },
        {
          "name": "擎羊",
          "type": "sha",
          "brightnessRaw": "陷"
        },
        {
          "name": "红鸾",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "封诰",
          "type": "lucky"
        }
      ],
      "daXianAge": [
        105,
        114
      ]
    },
    {
      "branch": 10,
      "stem": 2,
      "name": "兄弟",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "贪狼",
          "type": "major",
          "brightnessRaw": "庙"
        },
        {
          "name": "铃星",
          "type": "sha",
          "brightnessRaw": "庙"
        },
        {
          "name": "龙池",
          "type": "lucky",
          "brightnessRaw": "陷"
        },
        {
          "name": "华盖",
          "type": "lucky",
          "brightnessRaw": "平"
        },
        {
          "name": "旬空",
          "type": "sha",
          "brightnessRaw": "陷"
        }
      ],
      "daXianAge": [
        115,
        124
      ]
    },
    {
      "branch": 11,
      "stem": 3,
      "name": "命宫",
      "isEmpty": false,
      "isCurrentDaXian": false,
      "isShenGong": false,
      "stars": [
        {
          "name": "巨门",
          "type": "major",
          "brightnessRaw": "旺"
        },
        {
          "name": "文曲",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "天官",
          "type": "lucky",
          "brightnessRaw": "旺"
        },
        {
          "name": "月德",
          "type": "lucky"
        },
        {
          "name": "劫煞",
          "type": "minor"
        },
        {
          "name": "副旬",
          "type": "sha",
          "brightnessRaw": "平"
        }
      ],
      "daXianAge": [
        5,
        14
      ]
    }
  ],
  "daXians": [
    {
      "startAge": 5,
      "endAge": 14,
      "palaceBranch": 11,
      "palaceName": "命宫"
    },
    {
      "startAge": 15,
      "endAge": 24,
      "palaceBranch": 0,
      "palaceName": "父母"
    },
    {
      "startAge": 25,
      "endAge": 34,
      "palaceBranch": 1,
      "palaceName": "福德"
    },
    {
      "startAge": 35,
      "endAge": 44,
      "palaceBranch": 2,
      "palaceName": "田宅"
    },
    {
      "startAge": 45,
      "endAge": 54,
      "palaceBranch": 3,
      "palaceName": "官禄"
    },
    {
      "startAge": 55,
      "endAge": 64,
      "palaceBranch": 4,
      "palaceName": "仆役"
    },
    {
      "startAge": 65,
      "endAge": 74,
      "palaceBranch": 5,
      "palaceName": "迁移"
    },
    {
      "startAge": 75,
      "endAge": 84,
      "palaceBranch": 6,
      "palaceName": "疾厄"
    },
    {
      "startAge": 85,
      "endAge": 94,
      "palaceBranch": 7,
      "palaceName": "财帛"
    },
    {
      "startAge": 95,
      "endAge": 104,
      "palaceBranch": 8,
      "palaceName": "子女"
    },
    {
      "startAge": 105,
      "endAge": 114,
      "palaceBranch": 9,
      "palaceName": "夫妻"
    },
    {
      "startAge": 115,
      "endAge": 124,
      "palaceBranch": 10,
      "palaceName": "兄弟"
    }
  ],
  "currentAge": 37,
  "currentDaXianIndex": 3,
  "mingZhu": "巨门",
  "shenZhu": "火星",
  "yinYangGender": "阳男"
};

export const SAMPLE_ANALYSIS: ChartAnalysis = {
  "mingSummary": {
    "stars": [
      "巨门"
    ],
    "keywords": [
      "善辩",
      "多思",
      "口才"
    ],
    "nature": "是非星"
  },
  "patterns": [
    {
      "name": "紫府同宫",
      "level": "good",
      "description": "紫微天府同宫但未坐命，主一生有贵人贵气依托，但本身不一定大富贵，需看会照吉煞而定。",
      "palaces": [
        "子女"
      ],
      "conditions": {
        "required": [
          "紫微天府同宫（不在命宫，会照减力）"
        ],
        "bonus": [
          "再会昌曲"
        ],
        "breaking": []
      },
      "source": "《紫微斗数全书·紫府同宫格》"
    },
    {
      "name": "廉贞天相格",
      "level": "neutral",
      "description": "廉贞天相同宫，印绶格局，主秉公处事、清廉之名，宜任公职、行政管理、法务、企划。怕见擎羊化忌，则反主官非。",
      "palaces": [
        "父母"
      ],
      "conditions": {
        "required": [
          "廉贞天相同宫"
        ],
        "bonus": [],
        "breaking": []
      },
      "source": "《紫微斗数全书》"
    },
    {
      "name": "昌曲同会",
      "level": "good",
      "description": "文昌文曲同会三方四正，主才华横溢、口才文笔俱佳。宜走需要表达与文采的行业，化科加持则名声大显。",
      "palaces": [
        "命宫"
      ],
      "conditions": {
        "required": [
          "文昌、文曲同会命宫三方四正"
        ]
      },
      "source": "《紫微斗数全书·文星论》"
    }
  ],
  "siHua": [
    {
      "palaceName": "官禄",
      "palaceBranch": 3,
      "starName": "天同",
      "siHua": "忌"
    },
    {
      "palaceName": "仆役",
      "palaceBranch": 4,
      "starName": "武曲",
      "siHua": "权"
    },
    {
      "palaceName": "迁移",
      "palaceBranch": 5,
      "starName": "太阳",
      "siHua": "禄"
    },
    {
      "palaceName": "夫妻",
      "palaceBranch": 9,
      "starName": "太阴",
      "siHua": "科"
    }
  ],
  "currentAge": 37,
  "currentDaXian": {
    "startAge": 35,
    "endAge": 44,
    "palaceBranch": 2,
    "palaceName": "田宅"
  }
};
