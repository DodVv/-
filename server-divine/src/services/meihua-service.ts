import { castMeihua } from '../../lib/meihua/engine';
import type { MeihuaCastInput, MeihuaChart } from '../../lib/meihua/types';
import { BadRequestError } from '../errors';
import { checkQuestionSafety } from './divine-service';

export function castMeihuaChecked(input: MeihuaCastInput): MeihuaChart {
  const question = (input.question ?? '').trim();
  if (!question) {
    throw new BadRequestError('QUESTION_REQUIRED', '请先写下您想占问的事项');
  }
  if (question.length > 200) {
    throw new BadRequestError('QUESTION_TOO_LONG', '所问事项请控制在 200 字以内');
  }
  checkQuestionSafety(question);

  try {
    return castMeihua({ ...input, question });
  } catch (err) {
    if (err instanceof RangeError) {
      throw new BadRequestError('INVALID_MEIHUA_INPUT', err.message);
    }
    throw err;
  }
}
