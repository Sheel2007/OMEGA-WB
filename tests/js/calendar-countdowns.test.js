import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bigNumber,
  countdownOn,
  countdownTitle,
  countLabel,
  dateLabel,
  daysLeft,
  finished,
  heroCount,
  heroesAcross,
  leftLabel,
  markCountdowns,
  nextLabel,
  sameThing,
  spoken,
  upcoming,
  widgetRows,
} from '../../web/js/apps/calendar/countdowns.js';
import { groupByDay, mergeEvents } from '../../web/js/apps/calendar/agenda.js';

const TODAY = '2026-11-20';
const finals = { id: 'a', title: 'UMD finals', date: '2026-12-14' };
const winter = { id: 'b', title: 'Winter break', date: '2026-12-22' };
const spring = { id: 'c', title: 'Next semester', date: '2027-01-27' };
const party = { id: 'd', title: 'Friendsgiving', date: '2026-11-15' };
const today = { id: 'e', title: 'Game night', date: TODAY };

test('the days left are counted on the calendar, across months and years', () => {
  assert.equal(daysLeft(finals, TODAY), 24);
  assert.equal(daysLeft(winter, TODAY), 32);
  assert.equal(daysLeft(spring, TODAY), 68);
  assert.equal(daysLeft(today, TODAY), 0);
  assert.equal(daysLeft(party, TODAY), -5);
  // Across the spring clock change, still whole days.
  assert.equal(daysLeft({ date: '2027-03-15' }, '2027-03-13'), 2);
});

test('what is coming is soonest first, today included; what has been is kept apart', () => {
  const all = [spring, party, finals, today, winter];
  assert.deepEqual(upcoming(all, TODAY).map((c) => c.title), ['Game night', 'UMD finals', 'Winter break', 'Next semester']);
  assert.deepEqual(finished(all, TODAY).map((c) => [c.title, c.days]), [['Friendsgiving', -5]]);
  assert.deepEqual(upcoming(null, TODAY), []);
  assert.deepEqual(upcoming([null, { title: 'no day' }], TODAY), []);
});

test('the big number is a count of days, or the word Today on the day', () => {
  assert.deepEqual(bigNumber(24), { number: '24', unit: 'days' });
  assert.deepEqual(bigNumber(1), { number: '1', unit: 'day' });
  assert.deepEqual(bigNumber(0), { number: 'Today', unit: '' });
  assert.deepEqual(bigNumber(-3), { number: '3', unit: 'days' });
});

test('a list row says it in a few words', () => {
  assert.equal(leftLabel(0), 'Today');
  assert.equal(leftLabel(1), 'Tomorrow');
  assert.equal(leftLabel(32), '32 days');
  assert.equal(leftLabel(-1), 'Yesterday');
  assert.equal(leftLabel(-5), '5 days ago');
});

test('the date says its year only once it is far off', () => {
  assert.equal(dateLabel(finals, TODAY), 'Mon, Dec 14');
  assert.equal(dateLabel(spring, TODAY), 'Wed, Jan 27');
  assert.equal(dateLabel({ date: '2028-01-03' }, TODAY), 'Mon, Jan 3, 2028');
});

test('the summary and the phone line name the next one', () => {
  assert.equal(countLabel(0), 'Nothing to count down to');
  assert.equal(countLabel(1), '1 coming up');
  assert.equal(countLabel(3), '3 coming up');
  assert.equal(nextLabel([spring, finals], TODAY), 'UMD finals in 24 days');
  assert.equal(nextLabel([today, finals], TODAY), 'Game night is today');
  assert.equal(nextLabel([{ title: 'Trip', date: '2026-11-21' }], TODAY), 'Trip tomorrow');
  assert.equal(nextLabel([party], TODAY), 'Add a day to wait for');
  assert.equal(spoken(finals, TODAY), 'UMD finals: 24 days, Mon, Dec 14');
});

// The Calendar widget and app show countdowns among the events.
const NOW = '2026-11-21';

test('only a same-titled event is folded into its countdown', () => {
  const events = mergeEvents({ events: [
    { id: 'e1', title: '  umd FINALS ', date: '2026-12-14' },
    { id: 'e2', title: 'Library shift', date: '2026-12-14', time: '09:00' },
  ] });
  const twin = { id: 'c2', title: 'Pack', date: '2026-12-14' };
  const marked = markCountdowns(events, [finals, twin], NOW);
  assert.deepEqual(marked.map((e) => [e.title, e.countdown?.id ?? null]), [
    ['Pack', 'c2'], ['umd FINALS', 'a'], ['Library shift', null],
  ]);
  assert.equal(marked[1].countdown.left, 23);
});

test('a long event title still matches its 40-character countdown', () => {
  const long = 'Department of Computer Science end-of-semester showcase';
  const events = mergeEvents({ events: [{ id: 'e', title: long, date: '2026-12-11' }] });
  const cut = { id: 'c', title: long.slice(0, 40).trim(), date: '2026-12-11' };
  assert.equal(sameThing(events[0], cut), true);
  assert.equal(markCountdowns(events, [cut], NOW).length, 1);
});

test('heroes are never also rows', () => {
  const events = mergeEvents({ events: [{ id: 'e', title: 'UMD finals', date: '2026-12-14' }] });
  const one = widgetRows({ events, countdowns: [finals, winter, spring], today: NOW, heroCount: 1, limit: 10 });
  assert.deepEqual(one.heroes.map((h) => [h.id, h.days]), [['a', 23]]);
  assert.deepEqual(one.rows.map((r) => r.countdown?.id), ['b', 'c']);
  const three = widgetRows({ events, countdowns: [finals, winter, spring], today: NOW, heroCount: 3, limit: 10 });
  assert.equal(three.heroes.length, 3);
  assert.deepEqual(three.rows, []);
});

test("today's countdown leads; yesterday's is gone", () => {
  const rows = widgetRows({ events: [], countdowns: [finals, winter], today: '2026-12-14', heroCount: 1, limit: 10 });
  assert.equal(rows.heroes[0].days, 0);
  assert.equal(bigNumber(rows.heroes[0].days).number, 'Today');
  const after = widgetRows({ events: [], countdowns: [finals, winter], today: '2026-12-15', heroCount: 1, limit: 10 });
  assert.deepEqual(after.heroes.map((h) => h.id), ['b']);
  assert.deepEqual(after.rows, []);
});

test('with no countdowns it is just the agenda', () => {
  const events = mergeEvents({ events: [{ id: 'e', title: 'Rent due', date: '2026-11-24' }] });
  const result = widgetRows({ events, countdowns: [], today: NOW, heroCount: 3, limit: 10 });
  assert.deepEqual(result.heroes, []);
  assert.deepEqual(result.rows.map((r) => r.id), ['e']);
  assert.equal(result.total, 1);
});

test('a long title is cut by characters, never through the middle of an emoji', () => {
  const long = `${'x'.repeat(39)}🎓 and more`;
  const cut = countdownTitle(long);
  assert.equal(cut, `${'x'.repeat(39)}🎓`);
  assert.equal(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(cut), false);
  assert.equal(sameThing({ title: long, date: '2026-12-11' }, { title: cut, date: '2026-12-11' }), true);
});

test('a counted-down event that runs for days is a countdown on its first day only', () => {
  const events = mergeEvents({ events: [{ id: 'w', title: 'Winter break', date: '2026-12-22', endDate: '2026-12-24' }] });
  const { days } = groupByDay(markCountdowns(events, [winter], NOW), { from: NOW });
  assert.deepEqual(days.map((day) => [day.key, countdownOn(day.events[0])?.id ?? null]), [
    ['2026-12-22', 'b'], ['2026-12-23', null], ['2026-12-24', null],
  ]);
});

test("an event is a countdown's when the countdown is linked to it, whatever its name", () => {
  const events = mergeEvents({ feed: [{ id: 'g:me:f', title: 'Finals week', date: '2026-12-14' }] });
  const linked = { ...finals, event: 'g:me:f' };
  assert.equal(sameThing(events[0], linked), true);
  assert.deepEqual(markCountdowns(events, [linked], NOW).map((e) => [e.title, e.countdown?.id]), [['Finals week', 'a']]);
});

test('with no heroes (the medium widget) every countdown is a row, in date order with the events', () => {
  const events = mergeEvents({ events: [
    { id: 's', title: 'Secret Santa', date: '2026-11-30', time: '20:00' },
    { id: 'n', title: 'Noah’s Birthday', date: '2026-12-23' },
  ] });
  const result = widgetRows({ events, countdowns: [finals, winter, spring], today: NOW, heroCount: 0, limit: 10 });
  assert.deepEqual(result.heroes, []);
  assert.deepEqual(result.rows.map((r) => [r.title, r.countdown?.left ?? null]), [
    ['Secret Santa', null], ['UMD finals', 23], ['Winter break', 31], ['Noah’s Birthday', null], ['Next semester', 67],
  ]);
});

test('big numbers share their lines evenly, never one beside two gaps', () => {
  assert.equal(heroesAcross(1, 3), 1);
  assert.equal(heroesAcross(2, 3), 2);
  assert.equal(heroesAcross(3, 3), 3);
  assert.equal(heroesAcross(4, 3), 2);
  assert.equal(heroesAcross(5, 3), 3);
  assert.equal(heroesAcross(6, 3), 3);
  assert.equal(heroesAcross(0, 3), 1);
});

test('a second line of big numbers comes up only when the agenda is a stub', () => {
  const five = [finals, winter, spring, { id: 'f', title: 'Sheel’s Birthday', date: '2027-04-22' }, { id: 'g', title: 'Move out', date: '2027-05-20' }];
  // Nothing on the calendar: all five stand big instead of three big and two thin rows.
  assert.equal(heroCount({ size: 'large', events: [], countdowns: five, today: TODAY }), 5);
  const empty = widgetRows({ events: [], countdowns: five, today: TODAY, heroCount: 5, limit: 8 });
  assert.deepEqual(empty.rows, []);
  // A calendar with enough of its own to fill the card keeps the agenda's three.
  const busy = mergeEvents({ events: [
    { id: '1', title: 'Rent due', date: '2026-11-21' },
    { id: '2', title: 'Secret Santa', date: '2026-11-30', time: '20:00' },
    { id: '3', title: 'Haircut', date: '2026-12-01', time: '10:00' },
    { id: '4', title: 'Dentist', date: '2026-12-02', time: '09:00' },
  ] });
  assert.equal(heroCount({ size: 'large', events: busy, countdowns: five, today: TODAY }), 3);
});

test('each size takes the big numbers it has room for, and never more than it has', () => {
  const three = [finals, winter, spring];
  assert.equal(heroCount({ size: 'small', events: [], countdowns: three, today: TODAY }), 1);
  assert.equal(heroCount({ size: 'medium', events: [], countdowns: three, today: TODAY }), 0);
  assert.equal(heroCount({ size: 'mini', events: [], countdowns: three, today: TODAY }), 0);
  assert.equal(heroCount({ size: 'large', events: [], countdowns: three, today: TODAY }), 3);
  assert.equal(heroCount({ size: 'large', events: [], countdowns: [finals], today: TODAY }), 1);
  assert.equal(heroCount({ size: 'large', events: [], countdowns: [], today: TODAY }), 0);
  // Countdowns that have been don't count towards a line.
  assert.equal(heroCount({ size: 'small', events: [], countdowns: [party], today: TODAY }), 0);
});
