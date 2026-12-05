import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HEARTBEAT_MS,
  MAX_NAME,
  boardStep,
  callClock,
  cleanName,
  endingWords,
  micHelp,
  phoneEnding,
  speakerLine,
} from '../../web/js/intercom-plan.js';

const ringing = (id) => ({ call: { id, state: 'ringing', name: null } });
const live = (id) => ({ call: { id, state: 'live', name: null } });
const quiet = { call: null, ended: null };

test('the board answers a ringing call only when it is free', () => {
  assert.equal(boardStep(ringing(1), null), 'answer');
  assert.equal(boardStep(ringing(1), 1), 'none');
  assert.equal(boardStep(quiet, null), 'none');
  assert.equal(boardStep(undefined, null), 'none');
});

test('the board drops a call the server says is over, then looks again', () => {
  assert.equal(boardStep(quiet, 3), 'drop');
  // A newer call in its place: drop this one, and the next look answers it.
  assert.equal(boardStep(ringing(4), 3), 'drop');
  assert.equal(boardStep(ringing(4), null), 'answer');
  assert.equal(boardStep(live(3), 3), 'none');
});

test('a call the board is not on, past ringing, is an orphan to end', () => {
  // The board's page reloaded mid-call.
  assert.equal(boardStep(live(5), null), 'orphan');
  assert.equal(boardStep({ call: { id: 5, state: 'answered' } }, null), 'orphan');
});

test('the phone hears why its own call ended', () => {
  assert.equal(phoneEnding({ call: null, ended: { id: 2, why: 'ended-here' } }, 2), 'ended-here');
  assert.equal(phoneEnding(live(2), 2), null);
  assert.equal(phoneEnding(quiet, null), null);
  // Gone with someone else's ending in its place: over all the same.
  assert.equal(phoneEnding({ call: null, ended: { id: 9, why: 'hung-up' } }, 2), 'lost');
  assert.equal(phoneEnding(live(3), 2), 'lost');
});

test('a state from before the phone’s call says nothing about it being over', () => {
  // Through tailscale serve the server's answer to the call beats the stream's
  // update: the phone's copy still has no call in it. That isn't the call dropping.
  const before = { version: 4, call: null, ended: { id: 1, why: 'hung-up' } };
  assert.equal(phoneEnding(before, 2, 5), null);
  // Once the stream catches up, a call that's gone is gone.
  assert.equal(phoneEnding({ ...before, version: 7 }, 2, 5), 'lost');
  assert.equal(phoneEnding({ version: 7, call: null, ended: { id: 2, why: 'ended-here' } }, 2, 5), 'ended-here');
  assert.equal(phoneEnding({ version: 5, call: { id: 2, state: 'ringing' } }, 2, 5), null);
});

test('every ending has words, and an unknown one still says something', () => {
  for (const why of ['hung-up', 'no-answer', 'ended-here', 'lost', 'failed', 'too-long', 'blocked', 'mic-lost']) {
    assert.ok(endingWords(why).length > 5, why);
  }
  assert.equal(endingWords('???'), 'The call ended.');
});

test('the banner names whoever is talking', () => {
  assert.equal(speakerLine({ name: 'Sheel' }), 'Sheel is on the speaker');
  assert.equal(speakerLine({ name: '  ' }), 'Someone is on the speaker');
  assert.equal(speakerLine(null), 'Someone is on the speaker');
});

test('the call clock reads minutes and seconds', () => {
  assert.equal(callClock(0), '0:00');
  assert.equal(callClock(7_400), '0:07');
  assert.equal(callClock(760_000), '12:40');
  assert.equal(callClock(-5), '0:00');
  assert.equal(callClock(undefined), '0:00');
});

test('names are tidied and cut to the length the server takes, by character', () => {
  assert.equal(cleanName('  Sheel   S '), 'Sheel S');
  assert.equal(cleanName(null), '');
  assert.equal(Array.from(cleanName('😀'.repeat(40))).length, MAX_NAME);
});

test('the microphone needs https, and the phone is told where that is', () => {
  assert.equal(micHelp({ secure: true, hasMic: true, boardUrl: null }), null);
  assert.equal(micHelp({ secure: true, hasMic: false }).link, null);
  const away = micHelp({ secure: false, hasMic: true, boardUrl: 'https://roommates.tail1234.ts.net/' });
  assert.equal(away.link, 'https://roommates.tail1234.ts.net/');
  // An http address isn't somewhere the microphone works either.
  const home = micHelp({ secure: false, hasMic: true, boardUrl: 'http://192.168.1.5:8080/' });
  assert.equal(home.link, null);
  assert.match(home.text, /README/);
});

test('the board says a live call is live well inside the server’s 90 seconds', () => {
  assert.ok(HEARTBEAT_MS * 2 < 90_000);
});
