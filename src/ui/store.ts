import type { Profile } from '../lib/input';
import { uid } from '../lib/input';
import type { MingGongMethod } from '../lib/bazi';
const KEY = 'zw.profiles.v1', CUR = 'zw.current.v1';
export function loadProfiles(): Profile[] { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
export function saveProfiles(p: Profile[]) { localStorage.setItem(KEY, JSON.stringify(p)); }
export function loadCurrent(): string | null { return localStorage.getItem(CUR); }
export function saveCurrent(id: string) { localStorage.setItem(CUR, id); }
export function exportJSON(p: Profile[]) {
  const blob = new Blob([JSON.stringify({ app: 'ziwei-chart', version: 1, exportedAt: new Date().toISOString(), profiles: p }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ziwei-profiles-${new Date().toISOString().slice(0, 10)}.json`; a.click();
}
export async function importJSON(file: File): Promise<Profile[]> {
  const j = JSON.parse(await file.text());
  const arr: Profile[] = Array.isArray(j) ? j : j.profiles;
  if (!Array.isArray(arr)) throw new Error('格式不正確');
  return arr.map((p) => ({ ...p, id: p.id || uid(), events: p.events || [] }));
}
export const DEMO: Profile = { id: 'demo-sam', name: '範例（1983-07-23 辰時）', gender: '男', calendar: 'solar', year: 1983, month: 7, day: 23, hour: 8, minute: 30, ziRule: 'zi23', timeIndexOverride: null, events: [] };

const MG = 'zw.minggong.v1';
export function loadMingGongMethod(): MingGongMethod {
  try { return localStorage.getItem(MG) === 'zhongqi' ? 'zhongqi' : 'jie'; } catch { return 'jie'; }
}
export function saveMingGongMethod(m: MingGongMethod) { try { localStorage.setItem(MG, m); } catch { /* ignore */ } }
