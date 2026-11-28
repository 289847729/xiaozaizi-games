export type GameId = 'arith' | 'compare' | 'sequence';

export interface ArithQuestion {
  game: 'arith';
  level: number;
  op: 'add' | 'sub';
  a: number;
  b: number;
  answer: number;
  itemId: string;
  visual: 'pictures' | 'tenFrame' | 'equationOnly';
  hint: 'countOn' | 'countLeft' | 'tenFrame' | 'makeTen' | 'breakTen';
  options: number[];
}

export interface CompareQuestion {
  game: 'compare';
  level: number;
  left: number;
  right: number;
  ask: 'bigger' | 'smaller';
  showDots: boolean;
}

export interface SequenceQuestion {
  game: 'sequence';
  level: number;
  stones: (number | null)[];
  answer: number;
  options: number[];
}

export type Question = ArithQuestion | CompareQuestion | SequenceQuestion;
