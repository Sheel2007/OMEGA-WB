// The Intercom app: talk out of the board's speakers from a phone.
//
// Phones only (`phoneOnly` in meta.js). The sound goes from this phone's microphone
// straight to the board's browser, which plays it (intercom.js); nothing comes back.
// The call ends when the app closes or the phone leaves the page, so a microphone is
// never left open in the background.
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
  speakerLine,
} from '../../intercom-plan.js';
import { MIC_ICON, RTC_CONFIG, iceGathered } from '../../intercom-rtc.js';
import { getJson } from '../../services/http.js';
import { el } from '../../ui.js';
import { description, name as appName } from './meta.js';

// What the line under the big button says at each step.
const PHASES = {
  idle: 'Tap to talk',
  starting: 'Opening the microphone…',
  ringing: 'Calling the board…',
  connecting: 'Connecting…',
  live: 'Live on the board',
};

export function mount(root, { services }) {
  const { intercom, settings } = services;
  const lifetime = new AbortController();
  let boardUrl = null;

  let phase = 'idle';
  let stream = null;
  let pc = null;
  let key = null;
  let mine = null;
  // The version the server answered this phone's call with; older states predate it.
  let since = -Infinity;
  let startedAt = 0;
  // Keeps the phone from locking mid-call, which would hang up (see leave()).
  let wakeLock = null;
  let wakeAsks = 0;
  const timers = { ring: null, connect: null, drop: null, clock: null };

  const meta = el('p', { class: 'intercom-app__meta', text: description });
  const help = el('p', { class: 'intercom-app__help' });
  const nameField = el('input', {
    class: 'intercom-app__input',
    type: 'text',
    name: 'intercom-name',
    placeholder: 'Shown on the board',
    maxlength: String(MAX_NAME),
    autocomplete: 'given-name',
    enterkeyhint: 'done',
    onkeydown: (event) => event.key === 'Enter' && event.currentTarget.blur(),
  });
  const talk = el('button', {
    class: 'intercom-app__talk',
    type: 'button',
    'aria-label': 'Talk on the board',
    html: MIC_ICON,
    onclick: () => (phase === 'idle' ? start() : null),
  });
  const phaseLine = el('p', { class: 'intercom-app__phase' });
  const clock = el('p', { class: 'intercom-app__clock', 'aria-hidden': 'true' });
  const status = el('p', { class: 'intercom-app__status', role: 'status' });
  const mute = el('button', {
    class: 'intercom-app__button',
    type: 'button',
    'aria-pressed': 'false',
    text: 'Mute',
    onclick: toggleMute,
  });
  const hangUp = el('button', {
    class: 'intercom-app__button intercom-app__button--end',
    type: 'button',
    text: 'Hang up',
    onclick: () => end('hung-up'),
  });
  const controls = el('div', { class: 'intercom-app__controls' }, mute, hangUp);
  const volume = el('input', {
    class: 'intercom-app__slider',
    type: 'range',
    min: '0',
    max: '100',
    step: '5',
    'aria-label': 'Volume on the board',
    onchange: () => intercom.setVolume(Number(volume.value)).catch((err) => show(err.message, true)),
  });

  const view = el(
    'div',
    { class: 'intercom-app' },
    el('header', { class: 'intercom-app__header' }, el('h1', { class: 'intercom-app__title', text: appName }), meta),
    help,
    el('label', { class: 'intercom-app__field' }, el('span', { class: 'intercom-app__label', text: 'Your name' }), nameField),
    el('div', { class: 'intercom-app__stage' }, talk, phaseLine, clock, status),
    controls,
    el('label', { class: 'intercom-app__volume' }, el('span', { class: 'intercom-app__label', text: 'Volume on the board' }), volume),
    el('p', {
      class: 'intercom-app__note',
      text: 'Keep this screen open while you talk: locking the phone or switching apps hangs up. Call from another room: in the same room as the board, the phone hears the board and it howls.',
    }),
  );
  root.append(view);

  function show(text, bad = false) {
    status.textContent = text;
    status.classList.toggle('intercom-app__status--bad', bad);
  }

  function clear(name) {
    clearTimeout(timers[name]);
    timers[name] = null;
  }

  // Why the microphone can't be used here, if it can't.
  function blocked() {
    return micHelp({
      secure: globalThis.isSecureContext === true,
      hasMic: Boolean(navigator.mediaDevices?.getUserMedia) && typeof RTCPeerConnection === 'function',
      boardUrl,
    });
  }

  function setPhase(next) {
    phase = next;
    phaseLine.textContent = PHASES[next];
    view.dataset.phase = next;
    talk.disabled = next !== 'idle' || Boolean(blocked());
    talk.setAttribute('aria-label', next === 'live' ? 'Live on the board' : 'Talk on the board');
    clock.hidden = next !== 'live';
    if (next !== 'live') clock.textContent = '';
    controls.hidden = next === 'idle';
    nameField.disabled = next !== 'idle';
    if (next !== 'live') {
      mute.textContent = 'Mute';
      mute.setAttribute('aria-pressed', 'false');
    }
  }

  function renderHelp() {
    const reason = blocked();
    help.hidden = !reason;
    help.replaceChildren();
    if (reason) {
      help.append(reason.text);
      if (reason.link) help.append(' ', el('a', { class: 'intercom-app__link', href: reason.link, text: reason.link }));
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

  // Asks the phone not to lock its screen while the call is on: a locked phone hides
  // the page, and a hidden page hangs up. Phones that can't (older iPhones) still talk;
  // they just need a tap now and then.
  async function holdScreen() {
    const ask = ++wakeAsks;
    try {
      const lock = await navigator.wakeLock?.request('screen');
      if (!lock) return;
      if (ask !== wakeAsks || phase === 'idle') {
        lock.release().catch(() => null);
        return;
      }
      wakeLock = lock;
    } catch {
      // Refused (battery saver, or the page isn't showing): the call goes on without it.
    }
  }

  function letScreenSleep() {
    wakeAsks += 1;
    wakeLock?.release().catch(() => null);
    wakeLock = null;
  }

  // Lets go of everything this phone holds for the call.
  function release() {
    for (const name of Object.keys(timers)) clear(name);
    letScreenSleep();
    stream?.getTracks().forEach((track) => (track.onended = null));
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
    const who = cleanName(nameField.value);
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
    holdScreen();
    // Another app or a phone call can take the microphone away; then the board would
    // only hear silence, so the call ends and says why.
    const track = stream.getAudioTracks()[0];
    if (track) track.onended = () => end('mic-lost');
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

  // The line under the title: who's on, if it isn't this phone.
  function describe(state) {
    const call = state.call;
    if (!call || call.id === mine) return description;
    return call.state === 'live' ? speakerLine(call) : 'Someone is calling the board';
  }

  function onState(state) {
    if (document.activeElement !== volume) volume.value = String(state.volume);
    meta.textContent = describe(state);
    if (mine == null || state.version < since) return;
    const why = phoneEnding(state, mine, since);
    if (why) {
      end(why, { tell: false });
      return;
    }
    if (phase === 'ringing' && state.call.state !== 'ringing') pickUp();
  }

  addEventListener('pagehide', leave, { signal: lifetime.signal });
  document.addEventListener('visibilitychange', () => document.hidden && leave(), { signal: lifetime.signal });
  const unsubscribe = intercom.subscribe(onState);

  nameField.value = settings.getAsker() ?? '';
  setPhase('idle');
  renderHelp();
  if (!globalThis.isSecureContext) {
    // Where an https copy of the board is, if it has one, for the line above.
    getJson('/api/info')
      .then((info) => {
        if (lifetime.signal.aborted) return;
        boardUrl = info?.url ?? '';
        renderHelp();
      })
      .catch(() => null);
  }

  return {
    unmount() {
      end('hung-up');
      lifetime.abort();
      unsubscribe();
      view.remove();
    },
  };
}
