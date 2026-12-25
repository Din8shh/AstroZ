// Where sheets are drawn: straight under the app's root, above everything else. A sheet opened from inside a section
// that has its own stacking order (Today's paper, a rising card) would otherwise end up under the bottom bar.
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function Overlay({ children }: { children: ReactNode }) {
  return createPortal(children, document.querySelector('.az') ?? document.body);
}
