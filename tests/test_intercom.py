import unittest

from board.intercom import (DEFAULT_VOLUME, LIVE_STALE_SECONDS, MAX_SDP_CHARS, RING_SECONDS, Busy, Intercom,
                            clean_sdp, enabled_from)
from board.store import ChangeFeed, NotFound, ValidationError

# Trimmed to what the checks look at; a browser's are longer but the same shape.
OFFER = "\r\n".join([
    "v=0", "o=- 1 2 IN IP4 127.0.0.1", "s=-", "t=0 0", "a=group:BUNDLE 0",
    "m=audio 9 UDP/TLS/RTP/SAVPF 111", "c=IN IP4 0.0.0.0", "a=mid:0", "a=sendonly",
    "a=rtpmap:111 opus/48000/2", "a=candidate:1 1 udp 2122260223 192.168.1.20 54321 typ host", "",
])
ANSWER = OFFER.replace("a=sendonly", "a=recvonly").replace("192.168.1.20", "192.168.1.5")
VIDEO = OFFER.replace("a=group:BUNDLE 0", "a=group:BUNDLE 0 1") + "m=video 9 UDP/TLS/RTP/SAVPF 96\r\na=mid:1\r\n"


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


class SdpTest(unittest.TestCase):
    def test_takes_a_call_that_is_only_sound(self):
        self.assertEqual(clean_sdp(OFFER), OFFER)
        self.assertEqual(clean_sdp(ANSWER, answer=True), ANSWER)

    def test_refuses_anything_but_sound(self):
        with self.assertRaises(ValidationError):
            clean_sdp(VIDEO)
        with self.assertRaises(ValidationError):
            clean_sdp(OFFER.replace("m=audio", "m=application"))

    def test_refuses_what_isn_t_a_session_description(self):
        for bad in [None, 5, "", "hello", "v=0\r\ns=-\r\n", "x" + OFFER, OFFER + "a" * MAX_SDP_CHARS]:
            with self.subTest(bad=str(bad)[:20]):
                with self.assertRaises(ValidationError):
                    clean_sdp(bad)

    def test_the_board_never_answers_with_sound_of_its_own(self):
        # The board has no microphone in it, and the server holds it to that.
        for sending in ["a=sendrecv", "a=sendonly"]:
            with self.subTest(sending=sending):
                with self.assertRaises(ValidationError):
                    clean_sdp(ANSWER.replace("a=recvonly", sending), answer=True)


class CallTest(unittest.TestCase):
    def setUp(self):
        self.clock = Clock()
        self.woken = 0
        self.feed = ChangeFeed()
        self.intercom = Intercom(feed=self.feed, monotonic=self.clock, keep_awake=self._woke)

    def _woke(self):
        self.woken += 1

    def test_a_call_rings_is_answered_and_goes_live(self):
        placed = self.intercom.call(OFFER, "Sheel")
        self.assertEqual(placed["state"]["call"]["state"], "ringing")
        # Ringing wakes the screen, so the monitor's speakers are on before the sound is.
        self.assertEqual(self.woken, 1)
        self.assertEqual(placed["state"]["call"]["name"], "Sheel")

        offer = self.intercom.offer()
        self.assertEqual((offer["call"], offer["offer"]), (placed["call"], OFFER))
        # Nothing to pick up until the board has answered.
        self.assertIsNone(self.intercom.pickup(placed["key"])["answer"])

        answered = self.intercom.answer(placed["call"], ANSWER)
        self.assertEqual(answered["state"]["call"]["state"], "answered")
        self.assertEqual(self.intercom.pickup(placed["key"])["answer"], ANSWER)

        live = self.intercom.report(placed["call"], "live")
        self.assertEqual(live["state"]["call"]["state"], "live")
        self.assertEqual(self.woken, 2)

        ended = self.intercom.hangup(placed["key"])
        self.assertIsNone(ended["state"]["call"])
        self.assertEqual(ended["state"]["ended"], {"id": placed["call"], "why": "hung-up"})

    def test_the_stream_never_carries_the_offer_answer_or_key(self):
        placed = self.intercom.call(OFFER)
        self.intercom.answer(placed["call"], ANSWER)
        state = self.intercom.snapshot()
        text = repr(state)
        self.assertNotIn(placed["key"], text)
        self.assertNotIn("v=0", text)
        self.assertEqual(set(state["call"]), {"id", "state", "name", "since"})

    def test_only_the_phone_with_the_key_picks_up_or_hangs_up(self):
        placed = self.intercom.call(OFFER)
        self.intercom.answer(placed["call"], ANSWER)
        with self.assertRaises(NotFound):
            self.intercom.pickup("not-the-key")
        with self.assertRaises(NotFound):
            self.intercom.pickup(None)
        # A wrong key hangs up nothing.
        self.assertIsNotNone(self.intercom.hangup("not-the-key")["state"]["call"])

    def test_one_call_at_a_time(self):
        self.intercom.call(OFFER)
        with self.assertRaises(Busy):
            self.intercom.call(OFFER)

    def test_a_call_nobody_picks_up_gives_way_to_the_next(self):
        first = self.intercom.call(OFFER)
        self.clock.now += RING_SECONDS + 1
        second = self.intercom.call(OFFER)
        self.assertNotEqual(second["call"], first["call"])
        self.assertEqual(second["state"]["ended"], {"id": first["call"], "why": "no-answer"})

    def test_a_live_call_the_board_stopped_mentioning_is_taken_to_be_gone(self):
        placed = self.intercom.call(OFFER)
        self.intercom.answer(placed["call"], ANSWER)
        self.intercom.report(placed["call"], "live")
        self.clock.now += LIVE_STALE_SECONDS - 1
        with self.assertRaises(Busy):
            self.intercom.call(OFFER)
        # The heartbeat keeps it going, and keeps the screen on.
        self.intercom.report(placed["call"], "live")
        self.assertEqual(self.woken, 3)
        self.clock.now += LIVE_STALE_SECONDS - 1
        with self.assertRaises(Busy):
            self.intercom.call(OFFER)
        self.clock.now += 2
        replaced = self.intercom.call(OFFER)
        self.assertEqual(replaced["state"]["ended"], {"id": placed["call"], "why": "lost"})

    def test_the_heartbeat_doesn_t_move_the_version(self):
        placed = self.intercom.call(OFFER)
        self.intercom.answer(placed["call"], ANSWER)
        version = self.intercom.report(placed["call"], "live")["state"]["version"]
        self.assertEqual(self.intercom.report(placed["call"], "live")["state"]["version"], version)

    def test_the_board_ends_a_call_and_says_why(self):
        placed = self.intercom.call(OFFER)
        self.intercom.answer(placed["call"], ANSWER)
        ended = self.intercom.report(placed["call"], "ended-here")
        self.assertEqual(ended["state"]["ended"], {"id": placed["call"], "why": "ended-here"})
        with self.assertRaises(ValidationError):
            self.intercom.report(placed["call"], "exploded")

    def test_a_report_about_a_call_that_s_over_is_ignored(self):
        placed = self.intercom.call(OFFER)
        self.intercom.hangup(placed["key"])
        version = self.intercom.snapshot()["version"]
        self.intercom.report(placed["call"], "lost")
        self.assertEqual(self.intercom.snapshot()["version"], version)
        self.assertEqual(self.intercom.snapshot()["ended"]["why"], "hung-up")

    def test_the_board_answers_only_a_ringing_call(self):
        placed = self.intercom.call(OFFER)
        with self.assertRaises(NotFound):
            self.intercom.answer(placed["call"] + 1, ANSWER)
        self.intercom.answer(placed["call"], ANSWER)
        with self.assertRaises(ValidationError):
            self.intercom.answer(placed["call"], ANSWER)
        with self.assertRaises(NotFound):
            self.intercom.offer()
        with self.assertRaises(ValidationError):
            # Live before it's been answered isn't a thing.
            fresh = Intercom(monotonic=self.clock)
            ringing = fresh.call(OFFER)
            fresh.report(ringing["call"], "live")

    def test_names_are_tidied_and_kept_short(self):
        self.assertEqual(self.intercom.call(OFFER, "  Sheel   S ")["state"]["call"]["name"], "Sheel S")
        fresh = Intercom(monotonic=self.clock)
        self.assertIsNone(fresh.call(OFFER, "   ")["state"]["call"]["name"])
        with self.assertRaises(ValidationError):
            Intercom(monotonic=self.clock).call(OFFER, "x" * 40)

    def test_volume_is_clamped_and_starts_sensible(self):
        self.assertEqual(self.intercom.snapshot()["volume"], DEFAULT_VOLUME)
        self.assertEqual(self.intercom.set_volume(250)["state"]["volume"], 100)
        self.assertEqual(self.intercom.set_volume(-3)["state"]["volume"], 0)
        with self.assertRaises(ValidationError):
            self.intercom.set_volume("loud")

    def test_changes_wake_the_event_stream(self):
        seq = self.feed.seq
        self.intercom.call(OFFER)
        self.assertGreater(self.feed.seq, seq)


class ConfigTest(unittest.TestCase):
    def test_off_unless_config_asks(self):
        self.assertFalse(enabled_from({}))
        self.assertFalse(enabled_from(None))
        self.assertFalse(enabled_from({"intercom": "yes"}))
        self.assertFalse(enabled_from({"intercom": {"enabled": False}}))
        self.assertTrue(enabled_from({"intercom": True}))
        self.assertTrue(enabled_from({"intercom": {}}))


if __name__ == "__main__":
    unittest.main()
