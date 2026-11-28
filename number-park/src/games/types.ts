export type GameId = 'count' | 'compare' | 'sequence';

export interface CountQuestion {
  game: 'count';
  level: number;
  itemId: string;
  total: number;
  layout: 'scatter' | 'row' | 'tenFrame';
  options: number[];
}

export interface CompareQuestion {
  game: 'compare';
  level: number;
  mode: 'quantity' | 'numeral';
  left: number;
  right: number;
  ask: 'more' | 'less';
  showDots: boolean;
}

export interface SequenceQuestion {
  game: 'sequence';
  level: number;
  stones: (number | null)[];
  answer: number;
  options: number[];
}

export type Question = CountQuestion | CompareQuestion | SequenceQuestion;
