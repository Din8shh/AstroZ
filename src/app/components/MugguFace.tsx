import { faceMarkup, type FaceKind } from '../face';
import type { Gender, RelationChoice } from '../profiles';
import s from './MugguFace.module.css';

/** The face for a relation; for me, spouse and other the gender decides, when it was given. */
export function faceFor(relation: RelationChoice | null, gender: Gender | undefined): FaceKind {
  if (relation === 'son' || relation === 'daughter' || relation === 'mother' || relation === 'father') return relation;
  return relation && (gender === 'f' || gender === 'm') ? gender : 'any';
}

export function MugguFace({ kind, size, ring = true }: { kind: FaceKind; size: number; ring?: boolean }) {
  return <svg key={kind} className={s.face} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true" dangerouslySetInnerHTML={{ __html: faceMarkup(kind, ring) }} />;
}
