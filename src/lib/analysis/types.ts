export interface Cite { book: string; chapter: string; text: string; }
export interface Para { text: string; cites?: Cite[]; tone?: 'good' | 'bad' | 'mixed' | 'info'; label?: string; }
export interface Section { title: string; paras: Para[]; }
export const cite = (book: string, chapter: string, text: string): Cite => ({ book, chapter, text });
