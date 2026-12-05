// Which apps a screen offers. Pure, so node can test it.
//
// A `phoneOnly` app (the Intercom) is for a phone in someone's hand: the board's
// own screen never offers or opens it, so the board never asks for a microphone,
// and a laptop (no compact layout) doesn't get it either.
export function offered(app, { phone, kiosk }) {
  return !app.phoneOnly || (Boolean(phone) && !kiosk);
}
