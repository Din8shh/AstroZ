// "Ask an elder" (Design 3.0): the birth time is something someone at home remembers. What is sent is one question
// with a relation word in it and nothing else: no name, no date, no place, no link.
import { useState } from 'react';
import { useT, type MessageKey } from '../i18n';
import type { Gender, RelationChoice } from '../profiles';
import { Icon } from './Icon';
import { MugguFace } from './MugguFace';
import { Sheet } from './Sheet';
import { IosShareIcon } from './SkyGlyphs';
import n from '../styles/night.module.css';
import s from './ElderSheet.module.css';

/** The question for a relation. */
export function elderMessageKey(relation: RelationChoice | null, gender: Gender | undefined): MessageKey {
  if (relation === 'self') return 'ask.elder.msg';
  if (relation === 'spouse') return gender === 'f' ? 'ask.elder.wife' : gender === 'm' ? 'ask.elder.husband' : 'ask.elder.other';
  if (relation === 'mother' || relation === 'father' || relation === 'son' || relation === 'daughter') return `ask.elder.${relation}`;
  return 'ask.elder.other';
}

type Props = {
  relation: RelationChoice | null;
  gender: Gender | undefined;
  onClose: () => void;
  /** The way on when nobody can be asked now; left out where there is nothing to go on to. */
  onLater?: () => void;
};

export function ElderSheet({ relation, gender, onClose, onLater }: Props) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const text = t(elderMessageKey(relation, gender));
  const send = async () => {
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setCopied(true); }
    } catch { /* closed without sending */ }
  };
  return (
    <Sheet labelledBy="elder-h" testId="elder-sheet" closeLabel={t('form.close')} onClose={onClose}>
      <div className={s.top}>
        <span className={s.face}><MugguFace kind={relation === 'mother' ? 'father' : 'mother'} size={82} ring={false} /></span>
        <h2 className={n.h2} id="elder-h">{t('ask.elder.title')}</h2>
      </div>
      <p className={`${s.message} ${n.t16}`} data-testid="elder-message">{text}</p>
      <p className={`${s.note} ${n.t14} ${n.mut}`}><Icon name="lock" size={18} /><span>{t('ask.elder.note')}</span></p>
      <button type="button" className={n.go} data-testid="elder-send" onClick={send}><IosShareIcon size={20} />{t('ask.elder.send')}</button>
      <p className={`${s.copied} ${n.t14}`} role="status">{copied ? t('ask.elder.copied') : null}</p>
      <button type="button" className={`${n.txt} ${s.later}`} data-testid="elder-later" onClick={onLater ?? onClose}>{t(onLater ? 'ask.elder.later' : 'form.close')}</button>
    </Sheet>
  );
}
