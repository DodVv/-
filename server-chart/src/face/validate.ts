import type { FaceAnalyzePayload, FaceOfficerObservation, FaceSectionObservation } from './types';

const MEDICAL_WORDS = ['诊断', '确诊', '疾病', '病症', '绝症', '治愈', '疗程', '用药', '处方', '治疗'];
const INVESTMENT_WORDS = ['买入', '卖出', '涨停', '抄底', '稳赚', '收益率', '比特币', '期货'];
const ABSOLUTE_WORDS = ['必然', '一定', '保证', '肯定会', '绝对', '必定', '毫无疑问'];

const REQUIRED_OFFICERS = [
  '耳（采听官）',
  '眉（保寿官）',
  '眼（监察官）',
  '鼻（审辨官）',
  '口（出纳官）',
];

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i.exec(trimmed);
  if (fenced) return fenced[1].trim();

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function asNonEmptyString(val: unknown, fallback: string): string {
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

function normalizeSection(raw: unknown, defaultLabel: string): FaceSectionObservation {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    label: asNonEmptyString(obj.label, defaultLabel),
    scoreLabel: asNonEmptyString(obj.scoreLabel, '尚需细察'),
    observation: asNonEmptyString(obj.observation, '画面细节尚不足以充分展开，建议在均匀光线正面角度下重新采集。'),
  };
}

function normalizeOfficers(raw: unknown): FaceOfficerObservation[] {
  const list = Array.isArray(raw) ? raw : [];
  return REQUIRED_OFFICERS.map((defaultName, idx) => {
    const item = list[idx] && typeof list[idx] === 'object' ? (list[idx] as Record<string, unknown>) : {};
    return {
      name: asNonEmptyString(item.name, defaultName),
      trait: asNonEmptyString(item.trait, '特征可见度受当前光线或角度所限'),
      interpretation: asNonEmptyString(item.interpretation, '宜保持自然从容仪态，以客观状态为准。'),
    };
  });
}

function normalizeStringList(raw: unknown, fallback: string[], maxCount: number): string[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = raw
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim())
    .slice(0, maxCount);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeText(text: string): { cleaned: string; warnings: string[] } {
  let out = text;
  const warnings: string[] = [];

  for (const w of MEDICAL_WORDS) {
    if (out.includes(w)) {
      out = out.split(w).join('健康观察');
      warnings.push(`已弱化疑似医疗表述「${w}」`);
    }
  }
  for (const w of INVESTMENT_WORDS) {
    if (out.includes(w)) {
      out = out.split(w).join('财务规划');
      warnings.push(`已弱化疑似投资导向词「${w}」`);
    }
  }
  for (const w of ABSOLUTE_WORDS) {
    if (out.includes(w)) {
      out = out.split(w).join('倾向于');
      warnings.push(`已柔化绝对化措辞「${w}」`);
    }
  }

  return { cleaned: out, warnings };
}

function sanitizePayload(payload: FaceAnalyzePayload): { payload: FaceAnalyzePayload; warnings: string[] } {
  const allWarnings: string[] = [];
  const clean = (s: string): string => {
    const r = sanitizeText(s);
    for (const w of r.warnings) {
      if (!allWarnings.includes(w)) allWarnings.push(w);
    }
    return r.cleaned;
  };

  return {
    payload: {
      isValidFace: payload.isValidFace,
      qualityNote: clean(payload.qualityNote),
      overallImpression: clean(payload.overallImpression),
      threeStops: {
        upper: {
          ...payload.threeStops.upper,
          scoreLabel: clean(payload.threeStops.upper.scoreLabel),
          observation: clean(payload.threeStops.upper.observation),
        },
        middle: {
          ...payload.threeStops.middle,
          scoreLabel: clean(payload.threeStops.middle.scoreLabel),
          observation: clean(payload.threeStops.middle.observation),
        },
        lower: {
          ...payload.threeStops.lower,
          scoreLabel: clean(payload.threeStops.lower.scoreLabel),
          observation: clean(payload.threeStops.lower.observation),
        },
      },
      fiveOfficers: payload.fiveOfficers.map((o) => ({
        name: o.name,
        trait: clean(o.trait),
        interpretation: clean(o.interpretation),
      })),
      highlights: payload.highlights.map(clean),
      suggestions: payload.suggestions.map(clean),
    },
    warnings: allWarnings,
  };
}

export function parseAndValidateVisionJson(rawText: string): {
  payload: FaceAnalyzePayload;
  warnings: string[];
} {
  const jsonText = stripCodeFences(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('视觉模型返回内容无法解析为有效 JSON');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('视觉模型返回格式非 JSON 对象');
  }

  const obj = parsed as Record<string, unknown>;
  const stops = obj.threeStops && typeof obj.threeStops === 'object'
    ? (obj.threeStops as Record<string, unknown>)
    : {};

  const isValidFace = typeof obj.isValidFace === 'boolean' ? obj.isValidFace : true;

  const normalized: FaceAnalyzePayload = {
    isValidFace,
    qualityNote: asNonEmptyString(
      obj.qualityNote,
      isValidFace ? '正面人像清晰，光线可支持基础观察。' : '未检测到清晰正面人脸，请正对光源并露出完整五官后重新采集。',
    ),
    overallImpression: asNonEmptyString(
      obj.overallImpression,
      isValidFace ? '整体轮廓清晰，神态较为平和。' : '当前画面暂不满足正面面相识别条件，请先重拍后再分析。',
    ),
    threeStops: {
      upper: normalizeSection(stops.upper, '上停（天庭/额相）'),
      middle: normalizeSection(stops.middle, '中停（眉眼鼻颧）'),
      lower: normalizeSection(stops.lower, '下停（口唇人中下颌）'),
    },
    fiveOfficers: normalizeOfficers(obj.fiveOfficers),
    highlights: normalizeStringList(
      obj.highlights,
      isValidFace ? ['五官比例尚称协调', '建议保持规律作息与舒展神态'] : ['请正对镜头保持清晰正面入镜'],
      4,
    ),
    suggestions: normalizeStringList(
      obj.suggestions,
      isValidFace ? ['保持从容稳健的沟通节奏', '遇大事前先整理关键事实再做决定'] : ['避免逆光、过度美颜滤镜及遮挡额头或眉眼的造型后重新提交'],
      3,
    ),
  };

  return sanitizePayload(normalized);
}
