export interface Cite { book: string; chapter: string; text: string; /** 對你的意思：說明這句古籍與你的命盤如何對上（由程式依盤面產生） */ mine?: string; }
export interface Para { text: string; cites?: Cite[]; tone?: 'good' | 'bad' | 'mixed' | 'info'; label?: string; }
export interface PlainTalk { good: string; caution: string; advice: string; headline?: string; }
export interface FactorLine { label: string; value: number; why: string; plain?: string; }
export interface Section { title: string; paras: Para[]; plain?: PlainTalk; factors?: FactorLine[]; }
export const cite = (book: string, chapter: string, text: string): Cite => ({ book, chapter, text });
