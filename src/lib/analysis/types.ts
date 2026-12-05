export interface Cite { book: string; chapter: string; text: string; }
export interface Para { text: string; cites?: Cite[]; tone?: 'good' | 'bad' | 'mixed' | 'info'; label?: string; }
export interface PlainTalk { good: string; caution: string; advice: string; headline?: string; }
export interface FactorLine { label: string; value: number; why: string; }
export interface Section { title: string; paras: Para[]; plain?: PlainTalk; factors?: FactorLine[]; }
export const cite = (book: string, chapter: string, text: string): Cite => ({ book, chapter, text });
