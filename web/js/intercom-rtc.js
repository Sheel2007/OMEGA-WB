// What the board's and the phone's ends of the intercom share.

// No STUN or TURN server: on the home Wi-Fi, and across a Tailscale network (which
// is one flat network), the phone and the board reach each other's own addresses
// directly, so nothing outside the house is ever asked about a call.
export const RTC_CONFIG = { iceServers: [] };

// Waits until `pc` has found its addresses, so the offer or answer goes in one
// message with all of them in it, or until `ms` has passed, then sends what there is.
export function iceGathered(pc, ms) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => pc.iceGatheringState === 'complete' && done();
    const timer = setTimeout(done, ms);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

export const MIC_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21.5M8.5 21.5h7"/></svg>';
