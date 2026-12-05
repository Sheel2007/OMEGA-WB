// IntercomService: the hidden "talk out of the board" channel.
//
// The sound goes straight from the phone to the board's browser; this only carries
// the two messages they need to find each other, and says how the call is going.
import { postJson } from './http.js';

const EMPTY = { version: -1, call: null, ended: null, volume: 80 };

export function createIntercomService({ live }) {
  const listeners = new Set();
  let state = EMPTY;

  live.on('intercom', (next) => {
    state = next;
    listeners.forEach((fn) => fn(state));
  });

  const send = (action, body = {}) => postJson(`/api/intercom/${action}`, body);

  return {
    getState: () => state,
    // The stream only arrives when config.json turns the intercom on.
    isOn: () => state.version >= 0,

    subscribe(fn) {
      listeners.add(fn);
      fn(state);
      return () => listeners.delete(fn);
    },

    // The phone.
    call: (offer, name) => send('call', { offer, name }),
    pickup: (key) => send('pickup', { key }),
    hangup: (key, why) => send('hangup', { key, why }),
    // For a page that's going away: a normal request may not get out in time.
    hangupNow(key) {
      const body = new Blob([JSON.stringify({ key })], { type: 'application/json' });
      if (!navigator.sendBeacon?.('/api/intercom/hangup', body)) send('hangup', { key }).catch(() => null);
    },
    setVolume: (volume) => send('volume', { volume }),

    // The board's own screen. Everywhere else the server answers 404.
    offer: () => send('offer'),
    answer: (call, answer) => send('answer', { call, answer }),
    report: (call, callState) => send('report', { call, state: callState }).catch(() => null),
  };
}
