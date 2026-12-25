// The way back from Today, or from the Ask tab, to the screen a kept date came from.
import { useKept, type Kept } from './keptStore';
import { useProfiles } from './profiles';
import { hrefFor } from './router';

export const keptHref = (x: Kept) => (x.kind === 'muhurtham' ? hrefFor('wishes', x.base, x.date) : hrefFor('wishes', x.kind));

/** Tell that screen what is being opened: the kept muhurtham, or the person a worry is about. */
export function openKept(x: Kept): void {
  if (x.kind === 'muhurtham') useKept.getState().open(x.id);
  else void useProfiles.getState().setActive(x.personId);
}
