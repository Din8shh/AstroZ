// The arrow of every "next" button, and the stroke frame it shares with SkyGlyphs. Apart from them because Today's
// first download needs only the arrow.
import type { ReactNode, SVGProps } from 'react';

export function Line({ size, width, children, ...rest }: { size: number; width: number; children: ReactNode } & Omit<SVGProps<SVGSVGElement>, 'width' | 'height'>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }} {...rest}>
      {children}
    </svg>
  );
}
export const ArrowIcon = ({ size = 20 }: { size?: number }) => <Line size={size} width={2}><path d="M5 12h14M13 6l6 6-6 6" /></Line>;
