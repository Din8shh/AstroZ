// Town search for Design 3.0: type two letters, the towns open under the field, tap one. Works offline (cities.json)
// and never asks for the phone's location. A combobox: arrow keys move, Enter picks, Escape closes.
import { useEffect, useId, useRef, useState } from 'react';
import { useT } from '../i18n';
import { placeName, searchPlaces, type Place } from '../places';
import { useSettings } from '../store/settings';
import { Icon } from './Icon';
import n from '../styles/night.module.css';

type Props = {
  picked: Place | null;
  onPick: (p: Place | null) => void;
  /** True while results (or "no town by that name") are showing, so the screen can clear the way. */
  onOpen?: (open: boolean) => void;
  testId: string;
  placeholder: string;
  /** One of the two names the field. */
  label?: string;
  labelledBy?: string;
  small?: boolean;
  /** For a narrow field: a chosen town stands alone, so its whole name fits. */
  nameOnly?: boolean;
  autoFocus?: boolean;
  limit?: number;
};

export function PlaceField({ picked, onPick, onOpen, testId, placeholder, label, labelledBy, small, nameOnly, autoFocus, limit = 4 }: Props) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const id = useId();
  const [query, setQuery] = useState<string | null>(null); // null: not typing, show the picked town
  const [found, setFound] = useState<{ q: string; places: Place[] } | null>(null);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const typed = query?.trim() ?? '';
  const open = typed.length >= 2 && found !== null;

  useEffect(() => {
    if (typed.length < 2) { setFound(null); return; }
    let live = true;
    searchPlaces(typed, limit).then((places) => { if (live) { setFound({ q: typed, places }); setAt(0); } }).catch(() => undefined);
    return () => { live = false; };
  }, [typed, limit]);
  useEffect(() => { onOpen?.(open); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Picked: put the phone's keyboard away, the answer is behind it.
  const choose = (p: Place) => { setQuery(null); setFound(null); onPick(p); input.current?.blur(); };
  const rows = found?.places ?? [];
  const chosen = picked !== null && query === null;
  return (
    <>
      <div className={small ? `${n.srch} ${n.small}` : n.srch}>
        {nameOnly && chosen ? null : <Icon name="search" size={small ? 20 : 22} />}
        <input ref={input} data-testid={testId} role="combobox" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
          aria-expanded={open && rows.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={open && rows[at] ? `${id}-${at}` : undefined}
          {...(labelledBy ? { 'aria-labelledby': labelledBy } : { 'aria-label': label ?? placeholder })}
          placeholder={placeholder}
          autoFocus={autoFocus}
          value={query ?? (picked ? placeName(picked, lang) : '')}
          onFocus={(e) => e.target.select()}
          onChange={(e) => { setQuery(e.target.value); if (picked) onPick(null); }}
          onKeyDown={(e) => {
            if (!open || !rows.length) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(i + 1, rows.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); }
            if (e.key === 'Enter') { e.preventDefault(); choose(rows[at]!); }
            if (e.key === 'Escape') { e.stopPropagation(); setQuery(''); }
          }} />
        {chosen && !nameOnly ? <span style={{ color: 'var(--az-sun)' }}><Icon name="check" size={22} /></span> : null}
      </div>
      {open && rows.length ? (
        <ul className={n.res} role="listbox" id={`${id}-list`} aria-label={label ?? placeholder}>
          {rows.map((p, i) => (
            <li key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)}>
              <b>{placeName(p, lang)}</b><small>{[p.admin, p.cc === 'IN' ? '' : p.cc].filter(Boolean).join(', ')}</small>
            </li>
          ))}
        </ul>
      ) : null}
      {open && !rows.length ? (
        <div role="status" style={{ marginTop: 16 }} data-testid="town-none">
          <p className={`${n.t16} ${n.b6}`}>{t('town.none')}</p>
          <p className={n.t14} style={{ opacity: 0.9, marginTop: 4, lineHeight: 1.45 }}>{t('town.none.sub')}</p>
        </div>
      ) : null}
    </>
  );
}
