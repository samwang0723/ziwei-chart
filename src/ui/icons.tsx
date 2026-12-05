import type { ComponentChildren } from 'preact';

/** Lucide-style 24×24 stroke icons, tree-shaken by import. */
const svg = (children: ComponentChildren, props: { size?: number; stroke?: number; class?: string; label?: string }) => {
  const size = props.size ?? 20;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width={props.stroke ?? 1.75} stroke-linecap="round" stroke-linejoin="round"
      class={props.class} aria-hidden={props.label ? undefined : true} role={props.label ? 'img' : undefined} aria-label={props.label}>
      {children}
    </svg>
  );
};

export const IconEdit = (p: any) => svg(<><path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z" /><path d="m15 5 4 4" /></>, p);
export const IconPlus = (p: any) => svg(<><path d="M5 12h14" /><path d="M12 5v14" /></>, p);
export const IconMore = (p: any) => svg(<><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" /></>, p);
export const IconClose = (p: any) => svg(<><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>, p);
export const IconChevronLeft = (p: any) => svg(<path d="m15 18-6-6 6-6" />, p);
export const IconChevronRight = (p: any) => svg(<path d="m9 18 6-6-6-6" />, p);
export const IconChevronDown = (p: any) => svg(<path d="m6 9 6 6 6-6" />, p);
export const IconChevronUp = (p: any) => svg(<path d="m18 15-6-6-6 6" />, p);
export const IconPrinter = (p: any) => svg(<><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v8H6z" /></>, p);
export const IconShare = (p: any) => svg(<><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.59 13.51 6.83 3.98" /><path d="m15.41 6.51-6.82 3.98" /></>, p);
export const IconTrash = (p: any) => svg(<><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /></>, p);
export const IconCheck = (p: any) => svg(<><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></>, p);
export const IconAlert = (p: any) => svg(<><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></>, p);
export const IconLightbulb = (p: any) => svg(<><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" /><path d="M9 18h6" /><path d="M10 22h4" /></>, p);

/** Header / splash mark. Uses the crafted 北斗＋紫微＋太極 logo. */
export function LogoMark({ size = 28, class: cls }: { size?: number; class?: string }) {
  return <img src={`${import.meta.env.BASE_URL}logo.svg`} width={size} height={size} alt="" class={cls || 'logo-mark'} />;
}

export function IconBtn({ label, class: cls, type, children, ...rest }: { label: string; class?: string; type?: "button" | "submit" | "reset"; children?: ComponentChildren; [k: string]: any }) {
  return <button type={type || 'button'} class={`icon-btn ${cls || ''}`} aria-label={label} title={label} {...rest}>{children}</button>;
}
