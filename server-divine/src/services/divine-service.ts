import { buildLiuyaoChart, simulateCoinThrows } from '../../lib/liuyao/engine';
import type { CastMethod, LiuyaoChart, YaoThrowValue } from '../../lib/liuyao/types';
import { BadRequestError } from '../errors';

export interface DivineRequestInput {
  datetime: string;
  question: string;
  method: CastMethod;
  throws?: YaoThrowValue[];
}

/** 按计划 8.1 内容合规要求：问卦输入禁止涉及明确医疗诊断、投机赌博、违法违规等敏感问事。 */
const BLOCKED_QUESTION_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /(买哪只股票|买彩票|赌博|下注|梭哈|暴富|稳赚)/, reason: '涉及投资投机或赌博预测' },
  { re: /(吃什么药|确诊|癌症|手术|停药|替代治疗)/, reason: '涉及医疗诊断与用药建议' },
  { re: /(违法|犯罪|逃税|作弊)/, reason: '涉及违法违规事项' },
];

export function checkQuestionSafety(question: string): void {
  const clean = question.trim();
  for (const rule of BLOCKED_QUESTION_PATTERNS) {
    if (rule.re.test(clean)) {
      throw new BadRequestError(
        'QUESTION_BLOCKED',
        `问事内容不适合文化演示（${rule.reason}），请调整为学业、职业规划或日常事务困惑`,
      );
    }
  }
}

export function castLiuyao(input: DivineRequestInput): LiuyaoChart {
  checkQuestionSafety(input.question);
  try {
    return buildLiuyaoChart(input);
  } catch (err) {
    if (err instanceof RangeError) {
      throw new BadRequestError('INVALID_DIVINE_INPUT', err.message);
    }
    throw err;
  }
}

export function tossCoins(): {
  throws: YaoThrowValue[];
  details: Array<{
    position: number;
    value: YaoThrowValue;
    label: string;
    isMoving: boolean;
  }>;
} {
  const throws = simulateCoinThrows();
  const labelMap: Record<YaoThrowValue, string> = {
    6: '老阴（三背·动）',
    7: '少阳（一背两字·静）',
    8: '少阴（两背一字·静）',
    9: '老阳（三字·动）',
  };
  return {
    throws,
    details: throws.map((value, idx) => ({
      position: idx + 1,
      value,
      label: labelMap[value],
      isMoving: value === 6 || value === 9,
    })),
  };
}
