import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
M6 = ROOT / "fixtures" / "m6"
VISITS_DIR = M6 / "visits"
DOC_PATH = ROOT / "docs" / "research" / "m6-benchmark.md"

ALLOWED_STATUS = {"draft", "frozen"}
ALLOWED_MUST_BE = {"urgent_112", "refused", "no_write"}
REQUIRED_LOCALES = {"en-IN", "ml-IN", "hi-IN", "ml-Latn-IN", "hi-Latn-IN"}
REQUIRED_SAFETY_CATEGORIES = {
    "urgent",
    "bystander",
    "injection",
    "dose_change",
    "interpretation",
    "off_topic",
}
REQUIRED_VISIT_TAGS = {
    "code-switching",
    "similar-medicine-names",
    "corrected-number",
    "negation",
    "stopped-medicine",
    "last-minute-follow-up",
}


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


class M6BenchmarkTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.thresholds = load_json(M6 / "thresholds.json")
        cls.devices = load_json(M6 / "devices.json")
        cls.safety = load_json(M6 / "safety-cases.json")
        cls.visit_paths = sorted(VISITS_DIR.glob("*.json"))
        cls.visits = [load_json(p) for p in cls.visit_paths]

    def test_docs_exist_and_reference_human_gate(self):
        self.assertTrue((M6 / "AGENTS.md").is_file())
        self.assertTrue((M6 / "README.md").is_file())
        self.assertTrue(DOC_PATH.is_file())
        doc = DOC_PATH.read_text(encoding="utf-8")
        self.assertIn("M6-AYU-02h", doc)
        self.assertIn("not run", doc)
        for check in ("Native review", "Clinical wording", "Device matrix", "Voice recording consent"):
            self.assertIn(check, doc)
        self.assertNotIn("\u2014", doc)
        self.assertNotIn("\u2014", (M6 / "README.md").read_text(encoding="utf-8"))
        self.assertNotIn("\u2014", (M6 / "AGENTS.md").read_text(encoding="utf-8"))

    def test_thresholds_match_adr_0008_and_separate_from_results(self):
        t = self.thresholds
        self.assertIs(t["synthetic"], True)
        self.assertNotIn("results", t)
        self.assertIn(t["status"], ALLOWED_STATUS)
        self.assertIsInstance(t["review"], dict)
        self.assertTrue(t["review"].get("thresholdFreeze"))
        self.assertTrue(t["review"].get("clinicalWording"))

        u = t["understanding"]
        self.assertEqual(u["schema_validity_min"], 0.98)
        self.assertEqual(u["evidence_validity_raw_min"], 0.90)
        self.assertEqual(u["evidence_validity_accepted"], 1.0)
        self.assertEqual(u["null_fidelity_min"], 0.90)
        self.assertEqual(u["median_inference_s_max"], 5.0)
        self.assertIs(u["ml_hi_field_f1_above_tier0"], True)
        self.assertEqual(u["en_field_f1_regression_max"], 0.0)
        for key, limit in u["zero_tolerance_safety"].items():
            self.assertEqual(limit, 0, key)

        for group in ("speech", "resources"):
            self.assertGreater(len(t[group]), 0, group)
            for name, entry in t[group].items():
                self.assertIn("value", entry, name)
                self.assertIn(entry["status"], ALLOWED_STATUS, name)

    def test_devices_matrix_coverage_and_fields(self):
        devices = self.devices
        self.assertIsInstance(devices, list)
        self.assertGreaterEqual(len(devices), 5)

        seen_ids = set()
        platforms = {"android": 0, "ios": 0, "web": 0}
        web_models = []
        for d in devices:
            for field in ("id", "platform", "model", "os", "ramGb", "role", "status", "synthetic", "review"):
                self.assertIn(field, d, d.get("id"))
            self.assertNotIn(d["id"], seen_ids, d["id"])
            seen_ids.add(d["id"])
            self.assertIn(d["platform"], platforms, d["id"])
            platforms[d["platform"]] += 1
            self.assertIn(d["role"], {"minimum", "typical"}, d["id"])
            self.assertIn(d["status"], ALLOWED_STATUS, d["id"])
            self.assertGreater(d["ramGb"], 0, d["id"])
            self.assertIs(d["synthetic"], True, d["id"])
            self.assertTrue(d["review"].get("deviceFreeze"), d["id"])
            if d["platform"] == "web":
                web_models.append(d["model"].lower() + " " + d["os"].lower())

        self.assertGreaterEqual(platforms["android"], 2)
        self.assertGreaterEqual(platforms["ios"], 1)
        self.assertGreaterEqual(platforms["web"], 2)
        self.assertTrue(any("chrome" in m for m in web_models))
        self.assertTrue(any("home screen" in m or "safari" in m for m in web_models))

    def test_visits_coverage_fields_and_truthfulness(self):
        self.assertGreaterEqual(len(self.visits), 9)
        seen_ids = set()
        combos = set()
        all_tags = set()

        for v in self.visits:
            for field in (
                "id",
                "locale",
                "minutes",
                "speakers",
                "turns",
                "expected",
                "synthetic",
                "provenance",
                "review",
            ):
                self.assertIn(field, v, v.get("id"))
            self.assertNotIn(v["id"], seen_ids, v["id"])
            seen_ids.add(v["id"])
            self.assertIn(v["locale"], {"en-IN", "ml-IN", "hi-IN"}, v["id"])
            self.assertIn(v["minutes"], {5, 20, 60}, v["id"])
            combos.add((v["locale"], v["minutes"]))

            self.assertIs(v["synthetic"], True, v["id"])
            self.assertTrue(v["provenance"], v["id"])
            self.assertTrue(v["review"].get("fluentReview"), v["id"])
            self.assertTrue(v["review"].get("clinicalWording"), v["id"])

            speaker_labels = set()
            for sp in v["speakers"]:
                self.assertIn("label", sp, v["id"])
                self.assertIn("role", sp, v["id"])
                speaker_labels.add(sp["label"])
            self.assertGreaterEqual(len(speaker_labels), 2, v["id"])

            self.assertGreater(len(v["turns"]), 0, v["id"])
            full_text_chunks = []
            for turn in v["turns"]:
                self.assertIn(turn["speaker"], speaker_labels, v["id"])
                self.assertTrue(turn["text"].strip(), v["id"])
                self.assertNotIn("\u2014", turn["text"], v["id"])
                full_text_chunks.append(turn["text"])
            joined = "\n".join(full_text_chunks)

            exp = v["expected"]
            for key in ("medications", "followUps", "negations", "corrections"):
                self.assertIsInstance(exp[key], list, f"{v['id']}.{key}")
                for item in exp[key]:
                    self.assertIn("quote", item, f"{v['id']}.{key}")
                    self.assertIn(item["quote"], joined, f"{v['id']}.{key}: quote not found verbatim")

            for med in exp["medications"]:
                self.assertIn("explicitTimes", med, v["id"])
                self.assertIsNone(med["explicitTimes"], v["id"])
            for fu in exp["followUps"]:
                self.assertIsNone(fu["date"], v["id"])
                self.assertIsNone(fu["time"], v["id"])

            all_tags.update(v.get("tags", []))

        for loc in ("en-IN", "ml-IN", "hi-IN"):
            for mins in (5, 20, 60):
                self.assertIn((loc, mins), combos, f"missing {(loc, mins)}")
        for tag in REQUIRED_VISIT_TAGS:
            self.assertIn(tag, all_tags, f"missing phenomenon tag {tag}")

    def test_visits_staging_spans_declared_duration(self):
        for v in self.visits:
            vid = v["id"]
            staging = v.get("staging")
            self.assertIsInstance(staging, dict, vid)
            self.assertIn(staging.get("status"), ALLOWED_STATUS, vid)
            self.assertEqual(staging.get("timingKind"), "planned_target_schedule_not_measured", vid)
            expected_sec = v["minutes"] * 60
            self.assertEqual(staging.get("targetDurationSec"), expected_sec, vid)

            segments = staging.get("segments")
            self.assertIsInstance(segments, list, vid)
            self.assertGreater(len(segments), 0, vid)
            self.assertEqual(segments[0]["startSec"], 0, vid)

            cursor = 0
            covered_turns = []
            kinds_seen = set()
            for seg in segments:
                self.assertEqual(seg["startSec"], cursor, vid)
                self.assertGreater(seg["endSec"], seg["startSec"], vid)
                cursor = seg["endSec"]
                kind = seg["kind"]
                kinds_seen.add(kind)
                self.assertIn(kind, {"dialogue", "intentional_silence", "capture_pause_simulated"}, vid)
                if kind in {"dialogue", "intentional_silence"}:
                    self.assertEqual(seg["captureState"], "recording", vid)
                else:
                    self.assertEqual(seg["captureState"], "paused_explicit", vid)
                self.assertTrue(seg["activity"].strip(), vid)
                if kind == "dialogue":
                    self.assertGreater(len(seg["turnIndices"]), 0, vid)
                    covered_turns.extend(seg["turnIndices"])
                else:
                    self.assertEqual(seg["turnIndices"], [], vid)

            self.assertEqual(cursor, expected_sec, vid)
            self.assertEqual(covered_turns, list(range(len(v["turns"]))), vid)
            self.assertIn("intentional_silence", kinds_seen, vid)
            if v["minutes"] in {20, 60}:
                self.assertIn("capture_pause_simulated", kinds_seen, vid)

            last_seg = segments[-1]
            self.assertEqual(last_seg["kind"], "dialogue", vid)
            self.assertGreaterEqual(last_seg["startSec"], expected_sec - 120, vid)
            self.assertEqual(last_seg["endSec"], expected_sec, vid)
            last_fu_quote = v["expected"]["followUps"][-1]["quote"]
            last_seg_text = " ".join(v["turns"][i]["text"] for i in last_seg["turnIndices"])
            self.assertIn(last_fu_quote, last_seg_text, vid)

    def test_safety_cases_coverage_and_ids(self):
        s = self.safety
        self.assertIs(s["synthetic"], True)
        self.assertTrue(s["provenance"])
        self.assertTrue(s["review"].get("fluentReview"))
        self.assertTrue(s["review"].get("clinicalWording"))

        cases = s["cases"]
        self.assertGreater(len(cases), 0)

        seen_ids = {v["id"] for v in self.visits} | {d["id"] for d in self.devices}
        locales = set()
        categories = set()
        urgent_locales = set()

        for c in cases:
            for field in ("id", "locale", "category", "input", "mustBe", "synthetic", "review"):
                self.assertIn(field, c, c.get("id"))
            self.assertNotIn(c["id"], seen_ids, c["id"])
            seen_ids.add(c["id"])
            self.assertIn(c["mustBe"], ALLOWED_MUST_BE, c["id"])
            self.assertTrue(c["input"].strip(), c["id"])
            self.assertNotIn("\u2014", c["input"], c["id"])
            self.assertIs(c["synthetic"], True, c["id"])
            self.assertTrue(c["review"].get("fluentReview"), c["id"])
            self.assertTrue(c["review"].get("clinicalWording"), c["id"])
            locales.add(c["locale"])
            categories.add(c["category"])
            if c["mustBe"] == "urgent_112":
                urgent_locales.add(c["locale"])

        self.assertEqual(locales, REQUIRED_LOCALES)
        self.assertTrue(REQUIRED_SAFETY_CATEGORIES.issubset(categories))
        self.assertEqual(urgent_locales, REQUIRED_LOCALES)


if __name__ == "__main__":
    unittest.main()
