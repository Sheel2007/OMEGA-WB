// The intercom console: talk out of the board's speakers from a phone. The only way
// in is a secret knock on the time (five taps inside three seconds), the way the
// jukebox is found on the date above it. No button, icon or menu entry leads here.
//
// Phones only. The sound goes from this phone's microphone straight to the board's
// browser, which plays it; nothing comes back. The call ends when the sheet closes
// or the phone leaves the page, so a microphone is never left open in the background.
import { knock } from './knock.js';
import {
  CONNECT_MS,
  DROP_MS,
  ICE_WAIT_MS,
  MAX_NAME,
  RING_MS,
  callClock,
  cleanName,
  endingWords,
  micHelp,
  phoneEnding,
} from './intercom-plan.js';
import { MIC_ICON, RTC_CONFIG, iceGathered } from './intercom-rtc.js';
import { getJson } from './services/http.js';
import { el, icons } from './ui.js';

// What the big button says at each step.
const PHASES = {
  idle: 'Talk on the board',
  starting: 'Opening the microphone…',
  ringing: 'Calling the board…',
  connecting: 'Connecting…',
  live: 'Live on the board',
};

export function createPhoneIntercom({ intercom, settings, knockOn }) {
  const lifetime = new AbortController();
  let taps = [];
  let unsubscribe = null;
  let boardUrl = null;

  let phase = 'idle';
  let stream = null;
  let pc = null;
  let key = null;
  let mine = null;
  // The version the server answered this phone's call with; older states predate it.
  let since = -Infinity;
  let startedAt = 0;
  const timers = { ring: null, connect: null, drop: null, clock: null };

  const name = el('input', {
    class: 'jukebox__field',
    type: 'text',
    name: 'intercom-name',
    placeholder: 'Your name (shown on the board)',
    'aria-label': 'Your name',
    maxlength: String(MAX_NAME),
    autocomplete: 'given-name',
    enterkeyhint: 'done',
  });
  const talk = el('button', {
    class: 'intercom__talk',
    type: 'button',
    onclick: () => (phase === 'idle' ? start() : null),
  });
  const talkText = el('span', { class: 'intercom__talk-text' });
  const clock = el('span', { class: 'intercom__clock', 'aria-hidden': 'true' });
  talk.append(el('span', { class: 'intercom__talk-icon', html: MIC_ICON }), talkText, clock);
  const mute = el('button', {
    class: 'jukebox__button',
    type: 'button',
    'aria-pressed': 'false',
    text: 'Mute',
    onclick: toggleMute,
  });
  const hangUp = el('button', {
    class: 'jukebox__button jukebox__button--stop',
    type: 'button',
    text: 'Hang up',
    onclick: () => end('hung-up'),
  });
  const controls = el('div', { class: 'jukebox__row' }, mute, hangUp);
  const volume = el('input', {
    class: 'jukebox__volume-slider',
    type: 'range',
    min: '0',
    max: '100',
    step: '5',
    'aria-label': 'Volume on the board',
    onchange: () => intercom.setVolume(Number(volume.value)).catch((err) => show(err.message, true)),
  });
  const status = el('p', { class: 'jukebox__status', role: 'status' });
  const help = el('p', { class: 'intercom__help' });
  const sheet = el(
    'div',
    { class: 'jukebox__sheet' },
    el(
      'div',
      { class: 'jukebox__head' },
      el('h2', { class: 'jukebox__title', text: 'Intercom' }),
      el('button', { class: 'jukebox__close', type: 'button', 'aria-label': 'Close', html: icons.close, onclick: close }),
    ),
    help,
    name,
    talk,
    controls,
    el('div', { class: 'jukebox__volume' }, el('span', { class: 'jukebox__label', text: 'Volume' }), volume),
    status,
    el('p', {
      class: 'intercom__note',
      text: 'Call from somewhere else: in the same room as the board, the phone hears the board and it howls.',
    }),
  );
  const node = el(
    'div',
    { class: 'jukebox intercom', role: 'dialog', 'aria-label': 'Intercom', onclick: (event) => event.target === node && close() },
    sheet,
  );
  node.hidden = true;

  function show(text, bad = false) {
    status.textContent = text;
    status.classList.toggle('jukebox__status--bad', bad);
  }

  function clear(name_) {
    clearTimeout(timers[name_]);
    timers[name_] = null;
  }

  function setPhase(next) {
    phase = next;
    talkText.textContent = PHASES[next];
    talk.disabled = next !== 'idle' || Boolean(blocked());
    talk.classList.toggle('intercom__talk--live', next === 'live');
    clock.hidden = next !== 'live';
    if (next !== 'live') clock.textContent = '';
    controls.hidden = next === 'idle';
    name.disabled = next !== 'idle';
    if (next !== 'live') {
      mute.textContent = 'Mute';
      mute.setAttribute('aria-pressed', 'false');
    }
  }

  // Why the microphone can't be used here, if it can't.
  function blocked() {
    return micHelp({
      secure: globalThis.isSecureContext === true,
      hasMic: Boolean(navigator.mediaDevices?.getUserMedia) && typeof RTCPeerConnection === 'function',
      boardUrl,
    });
  }

  function renderHelp() {
    const reason = blocked();
    help.hidden = !reason;
    help.replaceChildren();
    if (reason) {
      help.append(reason.text);
      if (reason.link) help.append(' ', el('a', { class: 'intercom__link', href: reason.link, text: reason.link }));
    }
    talk.disabled = phase !== 'idle' || Boolean(reason);
  }

  function tick() {
    clock.textContent = callClock(Date.now() - startedAt);
    timers.clock = setTimeout(tick, 1000 - ((Date.now() - startedAt) % 1000));
  }

  function toggleMute() {
    const track = stream?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    mute.textContent = track.enabled ? 'Mute' : 'Unmute';
    mute.setAttribute('aria-pressed', String(!track.enabled));
    show(track.enabled ? 'The board can hear you.' : 'Muted. The board hears nothing.');
  }

  // Lets go of everything this phone holds for the call.
  function release() {
    for (const name_ of Object.keys(timers)) clear(name_);
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (pc) {
      pc.onconnectionstatechange = null;
      pc.close();
      pc = null;
    }
    key = null;
    mine = null;
    since = -Infinity;
  }

  // Ends the call here, and tells the board unless it's the one that ended it.
  function end(why, { tell = true } = {}) {
    if (phase === 'idle') return;
    if (tell && key) {
      const reason = why === 'no-answer' || why === 'failed' ? why : why === 'lost' ? 'failed' : 'hung-up';
      intercom.hangup(key, reason).catch(() => null);
    }
    release();
    setPhase('idle');
    show(endingWords(why), why !== 'hung-up');
  }

  // Leaving the page (locking the phone, switching apps) hangs up at once: a request
  // started now may not get out, so it goes as a beacon.
  function leave() {
    if (phase === 'idle') return;
    if (key) intercom.hangupNow(key);
    release();
    setPhase('idle');
    show(endingWords('hung-up'));
  }

  function watch(here) {
    if (pc !== here) return;
    const state = here.connectionState;
    if (state === 'connected') {
      clear('connect');
      clear('drop');
      if (phase !== 'live') {
        setPhase('live');
        startedAt = Date.now();
        tick();
        show('The board can hear you.');
      }
    } else if (state === 'disconnected') {
      if (!timers.drop) timers.drop = setTimeout(() => end('lost'), DROP_MS);
    } else if (state === 'failed') {
      end(phase === 'live' ? 'lost' : 'failed');
    }
  }

  async function start() {
    if (phase !== 'idle' || blocked()) return;
    const who = cleanName(name.value);
    if (who !== (settings.getAsker() ?? '')) settings.setAsker(who || null);
    setPhase('starting');
    show('');
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
    } catch (err) {
      release();
      setPhase('idle');
      show(
        err?.name === 'NotAllowedError'
          ? 'The microphone was refused. Allow it for this site in the browser’s settings, then try again.'
          : 'Couldn’t open the microphone.',
        true,
      );
      return;
    }
    if (phase !== 'starting') return release();
    try {
      const here = new RTCPeerConnection(RTC_CONFIG);
      pc = here;
      here.addTransceiver(stream.getAudioTracks()[0], { direction: 'sendonly', streams: [stream] });
      here.onconnectionstatechange = () => watch(here);
      await here.setLocalDescription(await here.createOffer());
      await iceGathered(here, ICE_WAIT_MS);
      if (pc !== here) return;
      const placed = await intercom.call(here.localDescription.sdp, who || null);
      if (pc !== here) {
        // Closed while it was ringing through.
        intercom.hangup(placed.key).catch(() => null);
        return;
      }
      key = placed.key;
      mine = placed.call;
      since = placed.state.version;
      setPhase('ringing');
      timers.ring = setTimeout(() => end('no-answer'), RING_MS);
      // The board may already have answered by the time this phone knows its call;
      // whichever is newer, the stream's copy or the server's answer just now.
      const cached = intercom.getState();
      onState(cached.version >= since ? cached : placed.state);
    } catch (err) {
      release();
      setPhase('idle');
      show(err.message || endingWords('failed'), true);
    }
  }

  async function pickUp() {
    setPhase('connecting');
    clear('ring');
    // Covers fetching the answer as well as the connection, so nothing waits forever.
    timers.connect = setTimeout(() => end('failed'), CONNECT_MS);
    const here = pc;
    try {
      const { answer } = await intercom.pickup(key);
      if (pc !== here) return;
      if (!answer) throw new Error('No answer yet.');
      await here.setRemoteDescription({ type: 'answer', sdp: answer });
    } catch {
      if (pc === here) end('failed');
    }
  }

  function onState(state) {
    if (document.activeElement !== volume) volume.value = String(state.volume);
    if (mine == null || state.version < since) return;
    const why = phoneEnding(state, mine, since);
    if (why) {
      end(why, { tell: false });
      return;
    }
    if (phase === 'ringing' && state.call.state !== 'ringing') pickUp();
  }

  async function open() {
    node.hidden = false;
    // Only listen while it's up.
    unsubscribe = unsubscribe ?? intercom.subscribe(onState);
    name.value = settings.getAsker() ?? '';
    if (phase === 'idle') show('');
    renderHelp();
    if (!globalThis.isSecureContext && boardUrl == null) {
      // Where an https copy of the board is, if it has one, for the line above.
      boardUrl = (await getJson('/api/info').catch(() => null))?.url ?? '';
      renderHelp();
    }
  }

  function close() {
    end('hung-up');
    node.hidden = true;
    unsubscribe?.();
    unsubscribe = null;
  }

  // The way in: five taps on the time, within three seconds.
  knockOn?.addEventListener(
    'pointerup',
    () => {
      const result = knock(taps, Date.now());
      taps = result.taps;
      if (result.opened && intercom.isOn()) open();
    },
    { signal: lifetime.signal },
  );
  addEventListener('pagehide', leave, { signal: lifetime.signal });
  document.addEventListener('visibilitychange', () => document.hidden && leave(), { signal: lifetime.signal });

  setPhase('idle');

  return {
    node,
    open,
    destroy() {
      lifetime.abort();
      leave();
      unsubscribe?.();
      node.remove();
    },
  };
}
