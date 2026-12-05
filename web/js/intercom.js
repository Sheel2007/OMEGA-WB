// The board's end of the intercom: answers a phone's call and plays it out loud.
//
// Built only on the board's own screen (kiosk), so a phone or laptop with the page
// open never picks up. It never asks for a microphone: it only receives, and the
// server refuses an answer that would send sound. While someone's talking a banner
// says so across the top of the board, with a button to end it from the room.
import { CONNECT_MS, DROP_MS, HEARTBEAT_MS, ICE_WAIT_MS, MAX_CALL_MS, boardStep, speakerLine } from './intercom-plan.js';
import { MIC_ICON, RTC_CONFIG, iceGathered } from './intercom-rtc.js';
import { el } from './ui.js';

export function createIntercom({ intercom }) {
  // Never in the page: a media element plays a call's sound without being shown.
  const audio = new Audio();
  audio.autoplay = true;

  const label = el('span', { class: 'intercom-banner__text' });
  const banner = el(
    'div',
    { class: 'intercom-banner', role: 'status', 'aria-live': 'polite' },
    el('span', { class: 'intercom-banner__dot', 'aria-hidden': 'true' }),
    el('span', { class: 'intercom-banner__icon', html: MIC_ICON }),
    label,
    el('button', { class: 'intercom-banner__end', type: 'button', text: 'End', onclick: () => finish('ended-here') }),
  );
  banner.hidden = true;
  document.body.append(banner);

  let pc = null;
  // The call this screen is on, and the last one it has said is over (so it says so once).
  let mine = null;
  let settled = null;
  let stopped = false;
  const timers = { connect: null, drop: null, heartbeat: null, limit: null };

  function clear(name) {
    clearTimeout(timers[name]);
    timers[name] = null;
  }

  function teardown() {
    for (const name of Object.keys(timers)) clear(name);
    mine = null;
    if (pc) {
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
      pc = null;
    }
    audio.pause();
    audio.srcObject = null;
    banner.hidden = true;
  }

  // Ends the call on this screen and tells the server why.
  function finish(why) {
    const id = mine;
    teardown();
    if (id == null) return;
    settled = id;
    intercom.report(id, why);
  }

  // Tells the server the call is still live, which also keeps the screen on.
  function beat(id) {
    if (mine !== id) return;
    intercom.report(id, 'live');
    timers.heartbeat = setTimeout(() => beat(id), HEARTBEAT_MS);
  }

  function watch(here, id) {
    if (pc !== here || mine !== id) return;
    const state = here.connectionState;
    if (state === 'connected') {
      clear('connect');
      clear('drop');
      if (!timers.limit) {
        timers.limit = setTimeout(() => finish('too-long'), MAX_CALL_MS);
        beat(id);
      }
    } else if (state === 'disconnected') {
      // Often a blip (the phone changing networks); it gets a few seconds to come back.
      if (!timers.drop) timers.drop = setTimeout(() => finish('lost'), DROP_MS);
    } else if (state === 'failed') {
      finish(timers.limit ? 'lost' : 'failed');
    }
  }

  async function answer(call) {
    const id = call.id;
    mine = id;
    try {
      const ringing = await intercom.offer();
      if (stopped || mine !== id) return;
      if (ringing.call !== id) {
        // Another call took its place while this was asking; the stream will say so.
        teardown();
        return;
      }
      const here = new RTCPeerConnection(RTC_CONFIG);
      pc = here;
      here.ontrack = (event) => {
        if (pc !== here) return;
        audio.srcObject = event.streams[0] ?? new MediaStream([event.track]);
        // Chromium only starts sound by itself when the kiosk allows it
        // (--autoplay-policy=no-user-gesture-required in pi/kiosk.sh).
        audio.play().catch(() => pc === here && finish('blocked'));
      };
      here.onconnectionstatechange = () => watch(here, id);
      await here.setRemoteDescription({ type: 'offer', sdp: ringing.offer });
      await here.setLocalDescription(await here.createAnswer());
      await iceGathered(here, ICE_WAIT_MS);
      if (pc !== here) return;
      timers.connect = setTimeout(() => finish('failed'), CONNECT_MS);
      await intercom.answer(id, here.localDescription.sdp);
    } catch {
      if (mine === id) finish('failed');
    }
  }

  function apply(state) {
    if (stopped) return;
    audio.volume = Math.max(0, Math.min(1, (Number(state.volume) || 0) / 100));
    let step = boardStep(state, mine);
    if (step === 'drop') {
      teardown();
      step = boardStep(state, null);
    }
    if (step === 'answer') {
      answer(state.call);
    } else if (step === 'orphan' && state.call.id !== settled) {
      // Answered or live, but not on this screen: it reloaded mid-call.
      settled = state.call.id;
      intercom.report(state.call.id, 'lost');
    }
    const call = state.call;
    const live = mine != null && call?.id === mine && call.state === 'live';
    if (live) label.textContent = speakerLine(call);
    banner.hidden = !live;
  }

  const unsubscribe = intercom.subscribe(apply);

  return {
    destroy() {
      stopped = true;
      unsubscribe();
      if (mine != null) intercom.report(mine, 'ended-here');
      teardown();
      banner.remove();
    },
  };
}
