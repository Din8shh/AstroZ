// Which way the main door faces (Design 3.0, boards House-*): four radio buttons around a drawing of the house, which
// turns by the shorter way until its door faces the side chosen. The drawing only repeats what the buttons say.
import { useState } from 'react';
import type { Door } from '../../engine/api';
import { useT, type MessageKey } from '../i18n';
import s from './Compass.module.css';

/** Clockwise from the north; the drawing has its door on the north side. */
const DOORS: Door[] = ['north', 'east', 'south', 'west'];
const TURN: Record<Door, number> = { north: 0, east: 90, south: 180, west: 270 };

export function Compass({ door, onChange, labelledBy }: { door: Door; onChange: (door: Door) => void; labelledBy: string }) {
  const t = useT();
  const [angle, setAngle] = useState(TURN[door]);
  // The angle keeps counting past a full circle, so west to north turns a quarter and not three.
  const short = ((TURN[door] - angle) % 360 + 540) % 360 - 180;
  if (short) setAngle(angle + short);
  return (
    <div className={s.compass} role="radiogroup" aria-labelledby={labelledBy} data-testid="compass" data-door={door}>
      <svg width="124" height="124" viewBox="0 0 160 160" aria-hidden="true">
        <circle className={s.ring} cx="80" cy="80" r="76" />
        {Array.from({ length: 16 }, (_, i) => <path key={i} className={s.petal} data-side={i % 4 ? undefined : true} d="M80 9c-3.5 4-3.5 8 0 12c3.5-4 3.5-8 0-12Z" transform={`rotate(${i * 22.5} 80 80)`} />)}
        <g className={s.house} style={{ transform: `rotate(${angle}deg)` }}>
          <path className={s.light} d="M80 80 58 30a56 56 0 0 1 44 0Z" />
          <rect className={s.walls} x="54" y="54" width="52" height="52" rx="6" />
          <path className={s.door} d="M71 54h18" />
          <path className={s.rooms} d="M54 80h52M80 80v26" />
          <circle className={s.lamp} cx="80" cy="45" r="4.6" />
        </g>
      </svg>
      {DOORS.map((d) => (
        <label key={d} data-side={d}><input type="radio" name="door" value={d} checked={d === door} onChange={() => onChange(d)} /><span>{t(`door.${d}` as MessageKey)}</span></label>
      ))}
    </div>
  );
}
