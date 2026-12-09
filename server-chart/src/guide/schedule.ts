import type { Horizon } from './types';

// The Chinese-language product uses China Standard Time for the Today view.
const CHINA_OFFSET = 8 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export function guideDay(now: Date): { date: string; end: number } {
  const local = new Date(now.getTime() + CHINA_OFFSET);
  return {
    date: local.toISOString().slice(0, 10),
    end: (Math.floor(local.getTime() / DAY) + 1) * DAY - CHINA_OFFSET - 1,
  };
}

export function guideSchedule(now: Date, horizon: Horizon = 'week') {
  const end = guideDay(now).end;
  const days = { today: 0, week: 6, month: 29 }[horizon];
  const due = end + days * DAY;
  return {
    actionDueAt: new Date(due).toISOString(),
    nextReviewAt: new Date(due + DAY).toISOString(),
  };
}
