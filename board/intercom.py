"""The intercom: talk out of the board's speakers from a phone, live.

Hidden the same way as the jukebox. There is no widget, no app and nothing in any
menu, and the whole thing only exists when `intercom` is turned on in config.json:
without it the addresses answer the same 404 as an address that was never built.
The way in is a secret knock on a phone.

The sound itself never passes through here. The phone and the board's own browser
talk WebRTC straight to each other (on the Wi-Fi, or across Tailscale), and this only
carries the two messages they need to find each other: the phone's offer and the
board's answer. Neither is put on the event stream every screen hears: the board
fetches the offer (only the board may), and only the phone holding the call's key can
fetch the answer or hang up. The stream only says that a call is ringing, live or
over, and why.

It only goes one way. The board never captures a microphone, and the server refuses
an answer in which the board would send sound, so this is a loudspeaker for the
house and never a way to listen in on the room.

Nothing here is written to the SD card.
"""
import copy
import secrets
import time

from .store import JsonStore, NotFound, ValidationError, tidy_text, utc_now

# Generous for one audio track with every candidate gathered (a real one is 2-4 KB)
# and still well under the server's request limit.
MAX_SDP_CHARS = 12000
MAX_NAME = 24
MAX_VOLUME = 100
DEFAULT_VOLUME = 80
# A call nobody has picked up (or that never got its sound through) by now is
# abandoned, and the next one may take its place.
RING_SECONDS = 20
# While a call is live the board says so this often (intercom.js); a live call it
# hasn't heard about for this long is taken to be gone.
HEARTBEAT_SECONDS = 30
LIVE_STALE_SECONDS = 90

# Why a call ended, as the phone is told. The board may say the first group, the
# phone that made the call the second, and the server decides the last.
BOARD_ENDINGS = ("ended-here", "lost", "failed", "too-long", "blocked")
PHONE_ENDINGS = ("hung-up", "no-answer", "failed")
SERVER_ENDINGS = ("no-answer", "lost")

STATES = ("ringing", "answered", "live")


class Busy(Exception):
    """Someone else is already talking on the board."""


def clean_sdp(raw, *, answer=False):
    """A session description the board will pass on: sound only, and from the board, never sending.

    The phone's offer may only describe audio. The board's answer, on top of that,
    must not send anything: it has no microphone in it, and the server holds it to that.
    """
    if not isinstance(raw, str) or not raw.startswith("v=0") or len(raw) > MAX_SDP_CHARS:
        raise ValidationError("That isn't a call the board can take.")
    lines = raw.splitlines()
    media = [line for line in lines if line.startswith("m=")]
    if not media or any(not line.startswith("m=audio ") for line in media):
        raise ValidationError("The board only takes sound.")
    if answer and any(line.strip() in ("a=sendrecv", "a=sendonly") for line in lines):
        raise ValidationError("The board never sends sound.")
    return raw


def clean_name(raw):
    """Who's talking, if they said. None for nobody in particular."""
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        return None
    return tidy_text(raw, max_length=MAX_NAME, empty_message="Say who you are, or leave it empty.",
                     too_long_message="Keep the name under %d characters." % MAX_NAME)


def clean_volume(raw):
    if isinstance(raw, bool) or not isinstance(raw, (int, float)):
        raise ValidationError("Volume must be a number.")
    return max(0, min(MAX_VOLUME, round(raw)))


class Intercom(JsonStore):
    """The one call the board can be on, if any. Memory only."""

    label = "intercom"

    def __init__(self, *, feed=None, clock=utc_now, monotonic=time.monotonic, keep_awake=None):
        self._monotonic = monotonic
        # Called (outside the lock) when a call rings, goes live and on each heartbeat
        # after: run.py keeps the screen on with it, so the monitor's speakers are on.
        # Ringing wakes it early, so the speakers are there before the sound is.
        self._keep_awake = keep_awake
        super().__init__(None, clock=clock, feed=feed)

    # The phone

    def call(self, offer, name=None):
        """Rings the board. Returns the call's id and the key only this phone gets."""
        offer = clean_sdp(offer)
        name = clean_name(name)
        with self._changed:
            if self._call is not None:
                if not self._stale(self._call):
                    raise Busy("Someone's already talking on the board.")
                self._end("lost" if self._call["state"] == "live" else "no-answer")
            self._next_id += 1
            self._call = {
                "id": self._next_id,
                "key": secrets.token_hex(16),
                "name": name,
                "offer": offer,
                "answer": None,
                "state": "ringing",
                "since": self._clock(),
                "at": self._monotonic(),
            }
            self._commit()
            result = {"call": self._next_id, "key": self._call["key"], "state": self._state()}
        self._wake()
        return result

    def pickup(self, key):
        """The board's answer for the phone that made the call, once there is one."""
        with self._changed:
            call = self._mine(key)
            return {"answer": call["answer"]}

    def hangup(self, key, why="hung-up"):
        if why not in PHONE_ENDINGS:
            why = "hung-up"
        with self._changed:
            # A call that's already over has nothing to hang up; that's fine.
            if self._call is None or not secrets.compare_digest(self._call["key"], str(key or "")):
                return {"state": self._state()}
            self._end(why)
            self._commit()
            return {"state": self._state()}

    def set_volume(self, level):
        volume = clean_volume(level)
        with self._changed:
            if volume != self._volume:
                self._volume = volume
                self._commit()
            return {"state": self._state()}

    # The board (server.py lets only the board's own screen reach these)

    def offer(self):
        """The ringing call's offer, for the board to answer."""
        with self._changed:
            call = self._call
            if call is None or call["state"] != "ringing":
                raise NotFound("Nobody is calling.")
            return {"call": call["id"], "offer": call["offer"], "name": call["name"]}

    def answer(self, call_id, sdp):
        sdp = clean_sdp(sdp, answer=True)
        with self._changed:
            call = self._current(call_id)
            if call["state"] != "ringing":
                raise ValidationError("That call has already been answered.")
            call["answer"] = sdp
            call["state"] = "answered"
            call["at"] = self._monotonic()
            self._commit()
            return {"state": self._state()}

    def report(self, call_id, state):
        """The board saying its sound is coming through ("live", again every so often), or why it stopped."""
        if state != "live" and state not in BOARD_ENDINGS:
            raise ValidationError("Unknown call state.")
        woke = False
        with self._changed:
            if self._call is None or self._call["id"] != call_id:
                # Already over (the phone hung up first): nothing to say.
                return {"state": self._state()}
            call = self._call
            if state == "live":
                if call["state"] == "ringing":
                    raise ValidationError("That call hasn't been answered.")
                call["at"] = self._monotonic()
                woke = True
                if call["state"] != "live":
                    call["state"] = "live"
                    self._commit()
            else:
                self._end(state)
                self._commit()
            result = {"state": self._state()}
        if woke:
            self._wake()
        return result

    def _wake(self):
        if self._keep_awake is not None:
            self._keep_awake()

    # Inside (call with self._changed held)

    def _mine(self, key):
        if self._call is None or not secrets.compare_digest(self._call["key"], str(key or "")):
            raise NotFound("That call is over.")
        return self._call

    def _current(self, call_id):
        if self._call is None or self._call["id"] != call_id:
            raise NotFound("That call is over.")
        return self._call

    def _stale(self, call):
        quiet = self._monotonic() - call["at"]
        return quiet > (LIVE_STALE_SECONDS if call["state"] == "live" else RING_SECONDS)

    def _end(self, why):
        self._ended = {"id": self._call["id"], "why": why}
        self._call = None

    # JsonStore hooks

    def _reset(self):
        self._call = None
        self._ended = None
        self._next_id = 0
        self._volume = DEFAULT_VOLUME

    def _state(self):
        call = self._call
        return {
            "version": self._version,
            # Who and how far along, never the offer, the answer or the key.
            "call": None if call is None else {
                "id": call["id"], "state": call["state"], "name": call["name"], "since": call["since"],
            },
            "ended": copy.deepcopy(self._ended),
            "volume": self._volume,
        }

    # Never saved: there's no file, and a call can't outlive the server anyway.
    def _to_disk(self):
        return {}

    def _from_disk(self, data):
        return None


def enabled_from(config):
    """Whether config.json asks for the intercom at all. Off unless it says so."""
    setting = config.get("intercom") if isinstance(config, dict) else None
    if isinstance(setting, dict):
        return setting.get("enabled", True) is not False
    return setting is True
