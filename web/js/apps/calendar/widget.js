// Calendar: the home-screen widget, showing what's coming up. The days the house is
// counting down to (services.countdown) sit above the agenda in big numbers at small
// (the next one) and large (three across, and a second row of them when the agenda is
// too short to fill the card on its own); a countdown shown up there never shows
// again as a row. Medium is one list in date order instead: the countdowns are rows
// in it, and the next one is a big row with its number. Whatever it has, the widget
// fills its card: the big numbers take the height the agenda doesn't need, and a
// short agenda's rows take the height between them (`fill` in fitRows).
import { animateLayout, appIcon, el, fitRows, icons, reconcile } from '../../ui.js';
import { dayKey, daysBadge, formatTime, mergeEvents, msUntilMidnight, nextLabel } from './agenda.js';
import { HEROES, bigNumber, dateLabel, heroCount, heroesAcross, markCountdowns, spoken, widgetRows } from './countdowns.js';
import * as meta from './meta.js';

// fitRows() hides whichever of these don't fit the widget's height.
const WIDGET_MAX_ITEMS = 8;

export function createWidget({ services, openApp }) {
  const { calendar, countdown } = services;
  const summary = el('p', { class: 'widget-head__meta' });
  const heroes = el('ul', { class: 'calendar-widget__heroes', 'aria-label': 'Counting down' });
  const countdowns = el('div', { class: 'calendar-widget__countdowns' }, heroes);
  const list = el('ul', { class: 'calendar-widget__list' });
  const more = el('p', { class: 'calendar-widget__more' });
  const empty = el(
    'div',
    { class: 'calendar-widget__empty' },
    el('p', { class: 'calendar-widget__empty-title', text: 'Nothing on' }),
    el('p', { class: 'calendar-widget__empty-text', text: 'Tap + to add something.' }),
  );
  const node = el('article', { class: 'calendar-widget', 'aria-label': meta.name });
  node.append(
    el('a', {
      class: 'widget__link',
      href: `#/app/${meta.id}`,
      'aria-label': `Open ${meta.name}`,
      onclick: (event) => {
        event.preventDefault();
        openApp(meta.id, { origin: node });
      },
    }),
    el(
      'header',
      { class: 'widget-head' },
      appIcon(meta, 'widget-head__icon'),
      el('div', { class: 'widget-head__heading' }, el('h2', { class: 'widget-head__title', text: meta.name }), summary),
      el('button', {
        class: 'widget-head__action',
        type: 'button',
        'aria-label': 'Add an event',
        html: icons.plus,
        onclick: () => openApp(meta.id, { origin: node, intent: 'add' }),
      }),
    ),
    countdowns,
    list,
    more,
    empty,
  );

  let total = 0;
  let firstRender = true;
  let midnight = null;
  let renderedSize = null;
  // How the theme lays this size of card out: 'split' stands the big number beside
  // the agenda, in a grid of its own (apple.css at medium); anything else stacks
  // them, the big numbers over the rows.
  const layout = () => getComputedStyle(node).getPropertyValue('--agenda-layout').trim() || 'stacked';

  // How much taller than itself a short agenda's rows may stretch before the big
  // numbers above take the rest of the card. Two reads as a roomy list, not a hole.
  const STRETCH = 2;

  // The card is always full, whatever is on the calendar: the agenda gets the height
  // its rows can use and the big numbers above it get everything left over. What the
  // rows can use is measured, so it has to be measured with nothing grown: both
  // blocks are pinned to their own height first, then the agenda is given its share
  // and the countdowns block (flex-grow) takes the rest. Setting the same share twice
  // changes no box, so the ResizeObserver this wakes settles at once.
  function settle() {
    // A card that stands the big number beside the agenda (Glass at medium) gives
    // each of them a column of the card's full height, so there's no share to work
    // out: the grid sizes both, and the rows fill their column.
    if (layout() === 'split') {
      list.style.removeProperty('flex-grow');
      list.style.removeProperty('flex-shrink');
      list.style.removeProperty('flex-basis');
      return;
    }
    if (list.hidden) {
      list.style.removeProperty('flex-grow');
      list.style.removeProperty('flex-basis');
      return;
    }
    for (const row of list.children) row.hidden = false;
    countdowns.style.flexGrow = '0';
    list.style.flexGrow = '0';
    list.style.flexShrink = '0';
    list.style.flexBasis = 'auto';
    const card = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    const floor = card.bottom - parseFloat(style.paddingBottom) - parseFloat(style.borderBottomWidth);
    const room = floor - list.getBoundingClientRect().top - (more.hidden ? 0 : more.offsetHeight);
    const rows = list.offsetHeight;
    countdowns.style.removeProperty('flex-grow');
    list.style.flexShrink = '1';
    // With no big numbers above it (medium), the agenda is all the card has: it takes
    // the whole of the room rather than leaving a hole nothing can grow into.
    const want = countdowns.hidden ? room : Math.min(room, rows * STRETCH);
    list.style.flexBasis = `${Math.max(0, Math.round(want))}px`;
  }

  const fit = () => {
    // The rows are hidden on what they measure unstretched, so clear it before both.
    list.style.removeProperty('--row-fill');
    settle();
    fitRows(list, more, total, (hidden) => `${hidden} more coming up`, { columns: true, fill: true });
  };

  function createHero() {
    const hero = el('li', { class: 'calendar-widget__hero' });
    hero.append(
      el('span', { class: 'calendar-widget__hero-number', 'aria-hidden': 'true' }),
      el(
        'span',
        { class: 'calendar-widget__hero-unit', 'aria-hidden': 'true' },
        el('span', {}),
        el('span', { class: 'calendar-widget__hero-to', text: ' to' }),
      ),
      el('span', { class: 'calendar-widget__hero-title', 'aria-hidden': 'true' }),
      el('span', { class: 'calendar-widget__hero-date', 'aria-hidden': 'true' }),
    );
    return hero;
  }

  // `across` is how many big numbers stand on a line: the first on each line carries
  // no divider, and a line after the first carries one above it.
  function updateHero(hero, item, today, index, across) {
    const [number, unit, title, date] = hero.children;
    hero.classList.toggle('calendar-widget__hero--lead', index % across === 0);
    hero.classList.toggle('calendar-widget__hero--trail', index % across === across - 1);
    hero.classList.toggle('calendar-widget__hero--wrapped', index >= across);
    const big = bigNumber(item.days);
    number.textContent = big.number;
    unit.firstChild.textContent = big.unit;
    unit.hidden = !big.unit;
    title.textContent = item.title;
    date.textContent = dateLabel(item, today);
    hero.classList.toggle('calendar-widget__hero--today', item.days === 0);
    hero.setAttribute('aria-label', spoken(item, today));
  }

  function createRow() {
    const row = el('li', { class: 'calendar-widget__item' });
    row.append(
      el('span', { class: 'calendar-widget__day' }),
      el('span', { class: 'calendar-widget__title' }),
      el('span', { class: 'calendar-widget__time' }),
      // Only the next countdown's row at medium shows these: its number, big.
      el('span', { class: 'calendar-widget__big', 'aria-hidden': 'true' }),
      el('span', { class: 'calendar-widget__unit', 'aria-hidden': 'true' }),
    );
    return row;
  }

  // `repeated` blanks the day badge on the second and later events of the same day,
  // so a busy day reads as one block instead of the same word three times. `next`
  // marks the row of the next countdown, which the medium widget shows big.
  function updateRow(row, event, today, repeated, next) {
    const [day, title, time, big, unit] = row.children;
    row.dataset.color = event.color ?? 'ours';
    row.classList.toggle('calendar-widget__item--countdown', Boolean(event.countdown));
    row.classList.toggle('calendar-widget__item--next', next);
    // Every row says how many days away it is; a countdown's row is coloured too.
    day.textContent = repeated ? '' : daysBadge(event.day, today);
    title.textContent = event.title;
    time.textContent = event.time ? formatTime(event.time) : '';
    const left = bigNumber(event.countdown?.left ?? 0);
    big.textContent = next ? left.number : '';
    unit.textContent = next && left.unit ? `${left.unit} to` : '';
    row.classList.toggle('calendar-widget__item--today', next && event.countdown.left === 0);
  }

  function render() {
    const { events: ours, sources } = calendar.getSnapshot();
    const today = dayKey(new Date());
    const size = node.dataset.size ?? 'small';
    renderedSize = size;
    const events = mergeEvents({ events: ours, feed: sources.events });
    const theirs = countdown.getState().countdowns;
    const split = layout() === 'split';
    const plan = split ? 'split' : size;
    const shown = widgetRows({
      events,
      countdowns: theirs,
      today,
      heroCount: heroCount({ size: plan, events, countdowns: theirs, today }),
      limit: WIDGET_MAX_ITEMS,
    });
    // The big numbers stand one to a line down their column, but go side by side
    // when there's no agenda beside them and the whole card is theirs.
    const lines = split && !shown.rows.length ? 2 : (HEROES[plan] ?? HEROES.small).across;
    const across = heroesAcross(shown.heroes.length, lines);
    total = shown.total;
    // The line under the title counts what the widget shows, countdowns included:
    // a card full of big numbers saying "Nothing coming up" reads as a bug.
    summary.textContent = nextLabel(markCountdowns(events, theirs, today), today);
    const apply = () => {
      heroes.style.setProperty('--heroes-across', String(across));
      let placed = 0;
      reconcile(heroes, shown.heroes, (item) => item.id, createHero, (hero, item) => {
        updateHero(hero, item, today, placed, across);
        placed += 1;
      });
      countdowns.hidden = shown.heroes.length === 0;
      // With no heroes (medium), the soonest countdown in the list is the big row.
      const next = shown.heroes.length ? null : shown.rows.find((event) => event.countdown);
      let previousDay = null;
      reconcile(list, shown.rows, (event) => `${event.id}:${event.day}`, createRow, (row, event) => {
        updateRow(row, event, today, event.day === previousDay, event === next);
        previousDay = event.day;
      });
      list.hidden = shown.rows.length === 0;
      empty.hidden = shown.rows.length > 0 || shown.heroes.length > 0;
      fit();
    };
    if (firstRender || document.documentElement.classList.contains('is-app-open')) {
      apply();
      firstRender = false;
    } else {
      animateLayout(list, apply);
    }
  }

  // "Today" has to become "Tomorrow", and every countdown has to go down by one, at
  // midnight even if nothing else changes.
  function atMidnight() {
    midnight = setTimeout(() => {
      render();
      atMidnight();
    }, msUntilMidnight(new Date()) + 1000);
  }

  const unsubscribeCalendar = calendar.subscribe(render);
  const unsubscribeCountdown = countdown.subscribe(render);
  // A new size can mean a different number of countdowns up top; otherwise only the
  // rows that fit change.
  const resizes = new ResizeObserver(() => {
    if ((node.dataset.size ?? 'small') !== renderedSize) render();
    else fit();
  });
  resizes.observe(list);
  resizes.observe(node);
  atMidnight();

  return {
    node,
    destroy() {
      unsubscribeCalendar();
      unsubscribeCountdown();
      resizes.disconnect();
      clearTimeout(midnight);
    },
  };
}
