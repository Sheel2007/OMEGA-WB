import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { offered } from '../../web/js/app-access.js';
import * as intercom from '../../web/js/apps/intercom/meta.js';

test('the Intercom is a phone-only app with no widget', () => {
  assert.equal(intercom.id, 'intercom');
  assert.equal(intercom.phoneOnly, true);
  assert.equal(intercom.widgetSize, undefined);
  assert.equal(existsSync(new URL('../../web/js/apps/intercom/widget.js', import.meta.url)), false);
  assert.match(intercom.iconGlyph, /^<svg/);
});

test('phones get a phone-only app; the board and laptops never do', () => {
  assert.equal(offered(intercom, { phone: true, kiosk: false }), true);
  // The board's own screen must never open a microphone.
  assert.equal(offered(intercom, { phone: false, kiosk: true }), false);
  assert.equal(offered(intercom, { phone: true, kiosk: true }), false);
  assert.equal(offered(intercom, { phone: false, kiosk: false }), false);
  // Every other app is everywhere.
  assert.equal(offered({ id: 'calendar' }, { phone: false, kiosk: true }), true);
  assert.equal(offered({ id: 'calendar' }, { phone: true, kiosk: false }), true);
});

test('its icon only shows on the phone once the board has the intercom turned on', () => {
  const listeners = new Set();
  let state = { version: -1 };
  const service = {
    isOn: () => state.version >= 0,
    subscribe(fn) {
      listeners.add(fn);
      fn(state);
      return () => listeners.delete(fn);
    },
  };
  const seen = [];
  const stop = intercom.watchAvailable({ intercom: service }, (shown) => seen.push(shown));
  assert.deepEqual(seen, [false]);
  state = { version: 0 };
  listeners.forEach((fn) => fn(state));
  assert.deepEqual(seen, [false, true]);
  stop();
  assert.equal(listeners.size, 0);
});
