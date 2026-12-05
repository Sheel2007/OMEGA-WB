export const id = 'intercom';
export const name = 'Intercom';
export const description = 'Talk out of the board’s speakers from your phone';
// Phones only, and no widget: the board plays what a phone says (intercom.js) and
// never opens a microphone itself, so its app library and screen never offer this.
export const phoneOnly = true;
export const iconBackground = 'var(--icon-intercom)';
// A microphone with sound coming off it: our own drawing.
export const iconGlyph = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <rect x="24" y="10" width="16" height="28" rx="8" fill="#fff"/>
  <path d="M16 30a16 16 0 0 0 32 0M32 46v8M24 54h16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
  <path d="M51 18a12 12 0 0 1 0 14M56 13a19 19 0 0 1 0 24" fill="none" stroke="#bff3dc" stroke-width="3.4" stroke-linecap="round"/>
</svg>`;

// Whether the phone's home screen shows it: only when config.json turns the intercom
// on, which is when its state arrives on the event stream. Reports now and on change;
// returns the function that stops.
export function watchAvailable({ intercom }, show) {
  return intercom.subscribe(() => show(intercom.isOn()));
}
