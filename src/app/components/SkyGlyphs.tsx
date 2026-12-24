// Small marks of Design 3.0 that the design system's icon set does not hold: the four-point star, arrows, a pencil,
// a gentle caution mark. Stroke icons follow the text colour.
import type { ReactNode, SVGProps } from 'react';

/** A four-point star centred on (x, y) with radius r, as a path. */
export function star4(x: number, y: number, r: number): string {
  const q = r * 0.24, f = (v: number) => Math.round(v * 100) / 100;
  return `M${f(x)} ${f(y - r)}C${f(x + q * 0.4)} ${f(y - q)} ${f(x + q)} ${f(y - q * 0.4)} ${f(x + r)} ${f(y)}C${f(x + q)} ${f(y + q * 0.4)} ${f(x + q * 0.4)} ${f(y + q)} ${f(x)} ${f(y + r)}C${f(x - q * 0.4)} ${f(y + q)} ${f(x - q)} ${f(y + q * 0.4)} ${f(x - r)} ${f(y)}C${f(x - q)} ${f(y - q * 0.4)} ${f(x - q * 0.4)} ${f(y - q)} ${f(x)} ${f(y - r)}Z`;
}

export function Spark({ size = 16, color = 'var(--az-sun)' }: { size?: number; color?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}><path d={star4(12, 12, 11)} fill={color} /></svg>;
}

type G = { size?: number };
function Line({ size, width, children, ...rest }: { size: number; width: number; children: ReactNode } & Omit<SVGProps<SVGSVGElement>, 'width' | 'height'>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }} {...rest}>
      {children}
    </svg>
  );
}
export const ArrowIcon = ({ size = 20 }: G) => <Line size={size} width={2}><path d="M5 12h14M13 6l6 6-6 6" /></Line>;
export const BackIcon = ({ size = 22 }: G) => <Line size={size} width={1.9}><path d="M14.5 5.5 8 12l6.5 6.5" /></Line>;
export const PencilIcon = ({ size = 20 }: G) => <Line size={size} width={1.6}><path d="M4.5 19.5l1-4.2L16 4.8a1.8 1.8 0 0 1 2.6 0l.6.6a1.8 1.8 0 0 1 0 2.6L8.7 18.5z" /><path d="M14.3 6.5l3.2 3.2" /></Line>;
export const CautionIcon = ({ size = 20 }: G) => <Line size={size} width={1.8}><circle cx="12" cy="12" r="8.6" /><path d="M12 7.6v5.2" /><circle cx="12" cy="16.2" r=".6" fill="currentColor" /></Line>;
export const ReplayIcon = ({ size = 20 }: G) => <Line size={size} width={1.8}><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4 9" /><path d="M4 4.5V9h4.5" /></Line>;
/** iPhone's Share and Add marks, for the two install steps. */
export const IosShareIcon = ({ size = 24 }: G) => <Line size={size} width={1.7}><path d="M12 3v12M8 6.5 12 3l4 3.5" /><path d="M8 10H6v11h12V10h-2" /></Line>;
export const IosAddIcon = ({ size = 24 }: G) => <Line size={size} width={1.7}><rect x="4" y="4" width="16" height="16" rx="4.5" /><path d="M12 8.5v7M8.5 12h7" /></Line>;

/** The app's mark: the turmeric star on night. */
export const AppMark = ({ size = 48 }: G) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flex: 'none' }}><rect width="48" height="48" rx="12" fill="#1d1750" /><path d={star4(24, 24, 15)} fill="var(--az-sun)" /></svg>
);
