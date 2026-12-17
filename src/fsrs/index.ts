import { DefaultScheduler, Rating, type Grade } from 'ts-fsrs';

import type { ReviewCard } from '@/types';
import { formatInterval } from '@/utils/interval';

// Keep short learning steps visible for the four rating previews.
const schedulerPromise = DefaultScheduler({ enableShortTerm: true, allowModelOverride: false, enableFuzz: false });

export const RATINGS = [
  { grade: Rating.Again, label: '重来' },
  { grade: Rating.Hard, label: '困难' },
  { grade: Rating.Good, label: '良好' },
  { grade: Rating.Easy, label: '简单' },
] as const;

export async function newCard(wordId: number, now = new Date()): Promise<ReviewCard> {
  const scheduler = await schedulerPromise;
  return scheduler.newCard({ now, cardId: String(wordId) });
}

export async function previewRatings(card: ReviewCard, now = new Date()) {
  const scheduler = await schedulerPromise;
  const previews = [...scheduler.preview({ card, now })];
  return RATINGS.map(({ grade, label }) => {
    const result = previews.find((item) => item.grade === grade);
    if (!result) throw new Error(`缺少评分预览：${label}`);
    return { grade, label, interval: formatInterval(result.card.dueAt, now) };
  });
}

export async function reviewCard(card: ReviewCard, grade: Grade, now = new Date()): Promise<ReviewCard> {
  const scheduler = await schedulerPromise;
  return scheduler.review({ card, grade, now }).card;
}
