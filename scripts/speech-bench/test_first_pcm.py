import unittest
from pathlib import Path
from unittest.mock import patch

import first_pcm


class FirstPcmTest(unittest.TestCase):
    def test_keeps_first_nonempty_buffer_not_empty_or_later(self):
        def generate(cb):
            for samples in ([], [0.2], [0.4]):
                self.assertEqual(cb(samples, 1), 1)

        self.assertEqual(first_pcm.first_pcm_ms(generate, iter([1, 1.123]).__next__), 123)

    def test_warmup_is_excluded_and_nearest_rank_p95(self):
        calls = []

        def generate(sentence, cb):
            calls.append(sentence)
            cb([0], 1)

        times = [v for i in range(1, 21) for v in (i, i + i / 1000)]
        result = first_pcm.measure(generate, ["a", "b"], 10, iter(times).__next__)
        self.assertEqual(calls, ["a"] + ["a", "b"] * 10)
        self.assertEqual(result["warmP95Ms"], 19)
        self.assertEqual(result["status"], "measured")

    def test_partial_or_absent_callback_never_yields_a_percentile(self):
        def generate(sentence, cb):
            if sentence == "error":
                raise RuntimeError("sensitive detail")
            cb([1] if sentence == "ok" else [], 1)

        r = first_pcm.measure(generate, ["ok", "empty", "error"], 1)
        self.assertIsNone(r["warmP95Ms"])
        self.assertEqual(r["rows"][1]["error"], "no_nonempty_callback")
        self.assertEqual(r["rows"][2]["error"], "generation_failed")
        self.assertNotIn("sensitive detail", str(r))

    def test_unsupported_keyword_is_not_reported_as_latency(self):
        r = first_pcm.measure(lambda s: None, ["test"], 1)
        self.assertEqual(r["status"], "callback_api_unsupported")
        self.assertIsNone(r["warmP95Ms"])

    def test_cache_miss_never_downloads_or_loads(self):
        with patch.object(first_pcm.bench, "ensure") as fetch, patch.object(first_pcm.bench, "load_tts") as load:
            r = first_pcm.run(next(iter(first_pcm.VOICES.values())), Path(__file__), 1, 2)
        self.assertEqual(r["status"], "not_cached")
        self.assertIsNone(r["warmP95Ms"])
        load.assert_not_called()
        fetch.assert_not_called()
