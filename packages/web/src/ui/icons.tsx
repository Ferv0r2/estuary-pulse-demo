import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 16, children, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

export const ArrowRight = (p: IconProps) => (<Icon {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Icon>);
export const ArrowLeft = (p: IconProps) => (<Icon {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Icon>);
export const Check = (p: IconProps) => (<Icon {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></Icon>);
export const Close = (p: IconProps) => (<Icon {...p}><path d="M6 6l12 12M18 6 6 18" /></Icon>);
export const Share = (p: IconProps) => (<Icon {...p}><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></Icon>);
export const Cloud = (p: IconProps) => (<Icon {...p}><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18Z" /></Icon>);
export const CloudOff = (p: IconProps) => (<Icon {...p}><path d="M3 3l18 18M9.5 6.3A6 6 0 0 1 17.6 10a4 4 0 0 1 2.3 6.9M17 18H7a4.5 4.5 0 0 1-1-8.9" /></Icon>);
export const Quote = (p: IconProps) => (<Icon {...p}><path d="M7 7h4v4c0 3-1.5 5-4 6M14 7h4v4c0 3-1.5 5-4 6" /></Icon>);
export const Shield = (p: IconProps) => (<Icon {...p}><path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></Icon>);
export const Layers = (p: IconProps) => (<Icon {...p}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></Icon>);
export const Pulse = (p: IconProps) => (<Icon {...p}><path d="M3 12h4l2-6 4 12 2-6h6" /></Icon>);
export const Terminal = (p: IconProps) => (<Icon {...p}><path d="m5 8 4 4-4 4M12 16h7" /></Icon>);
export const Bolt = (p: IconProps) => (<Icon {...p}><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z" /></Icon>);
export const Alert = (p: IconProps) => (<Icon {...p}><path d="M12 4 2.5 20h19L12 4Z" /><path d="M12 10v4M12 17.5v.01" /></Icon>);
export const Clock = (p: IconProps) => (<Icon {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Icon>);
export const Play = (p: IconProps) => (<Icon {...p}><path d="M7 5v14l11-7L7 5Z" /></Icon>);
export const Link = (p: IconProps) => (<Icon {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Icon>);
