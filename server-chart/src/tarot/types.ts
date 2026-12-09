export type TarotArcana = 'major' | 'minor';

export type TarotSuit = 'major' | 'wands' | 'cups' | 'swords' | 'pentacles';

export type TarotElement = '风' | '火' | '水' | '土';

export type TarotOrientation = 'upright' | 'reversed';

export type TarotSpreadId = 'single' | 'three-time' | 'three-mind' | 'choice' | 'five-core';

export interface TarotCardDef {
  id: string;
  number: number;
  code: string;
  nameZh: string;
  nameEn: string;
  arcana: TarotArcana;
  suit: TarotSuit;
  suitZh: string;
  element: TarotElement;
  uprightKeywords: readonly string[];
  reversedKeywords: readonly string[];
  uprightMeaning: string;
  reversedMeaning: string;
}

export interface TarotSpreadPosition {
  index: number;
  title: string;
  meaning: string;
}

export interface TarotSpreadDef {
  id: TarotSpreadId;
  name: string;
  cardCount: number;
  description: string;
  positions: readonly TarotSpreadPosition[];
}

export interface DrawnTarotCard {
  positionIndex: number;
  positionTitle: string;
  positionMeaning: string;
  orientation: TarotOrientation;
  card: TarotCardDef;
}

export interface TarotDrawRequest {
  spreadId: TarotSpreadId;
  question?: string;
  allowReversed?: boolean;
  majorOnly?: boolean;
  seed?: string;
}

export interface TarotDrawResponse {
  readingId: string;
  spread: TarotSpreadDef;
  question: string;
  allowReversed: boolean;
  majorOnly: boolean;
  drawnAt: string;
  cards: DrawnTarotCard[];
  summary: {
    majorCount: number;
    reversedCount: number;
    dominantElement: TarotElement;
    elementCounts: Record<TarotElement, number>;
  };
}

export interface TarotInterpretRequest {
  spreadId: TarotSpreadId;
  question?: string;
  cards: Array<{
    cardId: string;
    orientation: TarotOrientation;
    positionIndex?: number;
    positionTitle?: string;
  }>;
}

export interface TarotInterpretResponse {
  spreadId: TarotSpreadId;
  spreadName: string;
  question: string;
  model: string;
  fallback: boolean;
  text: string;
  disclaimer: string;
}
