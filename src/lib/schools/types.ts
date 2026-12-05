import type { Section, Para, PlainTalk } from '../analysis/types';
export interface SchoolBlock {
  id: string;
  name: string;
  method: string;
  verdict: string;
  tone?: 'good' | 'bad' | 'mixed' | 'info';
  sections: Section[];
  plain?: PlainTalk;
}
export interface SchoolBundle {
  intro?: Section;
  schools: SchoolBlock[];
  compare: Section;
  plain?: PlainTalk;
}
export const cmpTitle = '各派異同';
