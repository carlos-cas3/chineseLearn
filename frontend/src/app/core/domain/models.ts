export type Direction = 'recognition' | 'production';

export type Rating = 1 | 2 | 3 | 4;

export interface Word {
  id: number;
  hanzi: string;
  pinyinToned: string;
  pinyinNumeric: string | null;
  pos: string | null;
  glossEs: string | null;
  glossEn: string | null;
  audioUrl: string | null;
  hskLevel: number;
  freqRank: number | null;
  notes: string | null;
}

export interface DueCard {
  cardId: number;
  word: Word;
  direction: Direction;
  due: string;
}

export interface ReviewRequest {
  clientReviewId: string;
  cardId: number;
  rating: Rating;
  reviewedAt: string;
  durationMs: number | null;
  audioPlayed: boolean;
}
