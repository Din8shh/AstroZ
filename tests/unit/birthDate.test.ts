import { describe, expect, it } from 'vitest';
import { checkDate, checkTime, partsOf, readPastedDate, readPastedTime } from '../../src/app/birthDate';

const TODAY = '2026-12-24';
const check = (d: string, m: string, y: string) => checkDate({ d, m, y }, TODAY);

describe('the three date boxes', () => {
  it('waits until the year has four digits', () => {
    expect(check('25', '', '')).toEqual({ state: 'partial' });
    expect(check('25', '03', '199')).toEqual({ state: 'partial' });
    expect(check('25', '03', '1996')).toEqual({ state: 'ok', date: '1996-03-25' });
    expect(check('2', '1', '1968')).toEqual({ state: 'ok', date: '1968-01-02' });
  });
  it('offers the last day of a month that is too short, leap years included', () => {
    expect(check('31', '02', '1996')).toEqual({ state: 'fix', why: 'day', date: '1996-02-29', lastDay: 29 });
    expect(check('29', '02', '1900')).toEqual({ state: 'fix', why: 'day', date: '1900-02-28', lastDay: 28 });
    expect(check('31', '11', '1968')).toEqual({ state: 'fix', why: 'day', date: '1968-11-30', lastDay: 30 });
  });
  it('offers day and month the other way round only when that is a real date', () => {
    expect(check('03', '25', '1996')).toEqual({ state: 'fix', why: 'month', date: '1996-03-25', month: 25 });
    expect(check('25', '25', '1996')).toEqual({ state: 'bad' });
    expect(check('02', '31', '1996')).toEqual({ state: 'bad' });
  });
  it('takes no date in the future or before the ephemeris begins', () => {
    expect(check('24', '12', '2026').state).toBe('ok');
    expect(check('25', '12', '2026')).toEqual({ state: 'bad' });
    expect(check('31', '12', '1799')).toEqual({ state: 'bad' });
    expect(check('00', '12', '1999')).toEqual({ state: 'bad' });
    expect(check('45', '02', '1999')).toEqual({ state: 'bad' });
  });
  it('splits a stored date back into boxes', () => {
    expect(partsOf('1996-03-25')).toEqual({ d: '25', m: '03', y: '1996' });
    expect(partsOf(null)).toEqual({ d: '', m: '', y: '' });
  });
});

describe('a pasted date', () => {
  const want = { d: '02', m: '11', y: '1968' };
  it.each(['2 Nov 1968', '2 November 1968', '2nd November, 1968', 'Nov 2, 1968', '1968-11-02', '1968/11/2', '2 నవంబర్ 1968'])('%s', (text) => {
    expect(readPastedDate(text)).toEqual(want);
  });
  it.each(['25/03/1996', '25-3-1996', '25.03.1996', '25031996', '03/25/1996'])('%s has one meaning', (text) => {
    expect(readPastedDate(text)).toEqual({ d: '25', m: '03', y: '1996' });
  });
  it('leaves a date that can be read two ways to the reader', () => {
    expect(readPastedDate('02/11/1968')).toBeNull();
    expect(readPastedDate('02111968')).toBeNull();
    expect(readPastedDate('05/05/1968')).toEqual({ d: '05', m: '05', y: '1968' });
  });
  it.each(['', 'tomorrow', '12/68', '2 Foo 1968', '2/11/68', '45/45/1968'])('leaves "%s" alone', (text) => expect(readPastedDate(text)).toBeNull());
});

describe('the time boxes', () => {
  it('needs both parts and a real time', () => {
    expect(checkTime('5', '')).toEqual({ state: 'partial' });
    expect(checkTime('5', '4')).toEqual({ state: 'partial' });
    expect(checkTime('5', '42')).toEqual({ state: 'ok', time: '05:42' });
    expect(checkTime('24', '00')).toEqual({ state: 'bad' });
    expect(checkTime('12', '75')).toEqual({ state: 'bad' });
  });
  it('reads a pasted time, with am and pm', () => {
    expect(readPastedTime('5:42 am')).toEqual({ h: '05', m: '42' });
    expect(readPastedTime('5.42 PM')).toEqual({ h: '17', m: '42' });
    expect(readPastedTime('12:05 am')).toEqual({ h: '00', m: '05' });
    expect(readPastedTime('17:42')).toEqual({ h: '17', m: '42' });
    expect(readPastedTime('25:42')).toBeNull();
    expect(readPastedTime('13:42 pm')).toBeNull();
  });
});
