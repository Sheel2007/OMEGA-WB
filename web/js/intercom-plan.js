// The intercom's decisions, kept apart from the browser so node can test them: what
// the board does about the server's state, how long anything waits, and what the
// phone and the board's banner say.

// The phone gives up on a board that hasn't answered in this long.
export const RING_MS = 15 * 1000;
// The board gives up on a call it answered whose sound never arrived.
export const CONNECT_MS = 15 * 1000;
// A connection that drops and doesn't come back inside this is over.
export const DROP_MS = 8 * 1000;
// How often the board tells the server a live call is still live (and the screen
// is kept on). The server gives up on one it hasn't heard about for 90 seconds.
export const HEARTBEAT_MS = 30 * 1000;
// No call runs longer than this: a phone forgotten in a pocket shouldn't talk to the
// room all evening.
export const MAX_CALL_MINUTES = 15;
export const MAX_CALL_MS = MAX_CALL_MINUTES * 60 * 1000;
// How long to wait for the network's candidates before sending what there is. On a
// home network or a tailnet with no STUN server to ask, gathering takes milliseconds.
export const ICE_WAIT_MS = 2500;
export const MAX_NAME = 24;

// What the board should do about the server's `state` while it's on call `mine`
// (an id, or null when it isn't on one):
//   'drop'   - the call it's on is over (the phone hung up, or the server gave up)
//   'answer' - a call is ringing and it's free
//   'orphan' - a call is answered or live that this screen isn't on (it reloaded
//              mid-call), so it should be ended rather than left hanging
//   'none'   - nothing to do
// After 'drop', ask again with `mine` null: a new call may already be ringing.
export function boardStep(state, mine) {
  const call = state?.call ?? null;
  if (mine != null && (!call || call.id !== mine)) return 'drop';
  if (!call || call.id === mine) return 'none';
  return call.state === 'ringing' ? 'answer' : 'orphan';
}

// Whether `state` says the phone's own call (`mine`) is over, and why. `since` is
// the version the server answered the call with: the phone's copy of the stream can
// lag behind that (through `tailscale serve` it usually does), and a state from
// before the call doesn't have it in yet, which says nothing about it being over.
export function phoneEnding(state, mine, since = -Infinity) {
  if (mine == null) return null;
  if ((state?.version ?? Infinity) < since) return null;
  if (state?.call?.id === mine) return null;
  const ended = state?.ended;
  // The stream only keeps the last ending; a call that vanished with another's
  // ending in its place is over all the same.
  return ended?.id === mine ? ended.why : 'lost';
}

const ENDINGS = {
  'hung-up': 'Hung up.',
  'no-answer': 'The board didn’t pick up. Is the Pi’s screen showing the board?',
  'ended-here': 'Someone at the board ended it.',
  lost: 'The connection dropped.',
  failed: 'Couldn’t get the sound through to the board.',
  'too-long': `Calls stop after ${MAX_CALL_MINUTES} minutes. Call again to keep going.`,
  blocked: 'The board’s browser wouldn’t play the sound.',
  'mic-lost': 'The phone took the microphone away (another app or a call). Tap to talk again.',
};

export function endingWords(why) {
  return ENDINGS[why] ?? 'The call ended.';
}

// The word on the board's banner, and what a screen reader hears.
export function speakerLine(call) {
  const name = typeof call?.name === 'string' ? call.name.trim() : '';
  return name ? `${name} is on the speaker` : 'Someone is on the speaker';
}

// How long a call has been going: "0:07", "12:40".
export function callClock(ms) {
  const seconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// A name as the server takes it: tidied, and cut to its length in characters.
export function cleanName(raw) {
  const tidy = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  return Array.from(tidy).slice(0, MAX_NAME).join('').trim();
}

// Why this page can't use the microphone, if it can't, and where it could. Phones
// only hand a page the microphone over https; `boardUrl` is the address the board
// gives phones (/api/info), which is https when Tailscale's address is set up.
export function micHelp({ secure, hasMic, boardUrl }) {
  if (secure && hasMic) return null;
  if (secure) return { text: 'This browser can’t use the microphone.', link: null };
  const https = typeof boardUrl === 'string' && /^https:\/\//.test(boardUrl) ? boardUrl : null;
  return {
    text: https
      ? 'Phones only let a page use the microphone over https. Open the board’s https address and knock again.'
      : 'Phones only let a page use the microphone over https, and the board hasn’t got an https address yet (see “The intercom” in the README).',
    link: https,
  };
}
