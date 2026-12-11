import test from "node:test";
import assert from "node:assert/strict";
import { clamp01, resolveWaterTone, sampleSwimPose } from "./swimPath";

test("clamp01 handles bounds and non-finite inputs", () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.5), 1);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(clamp01(Number.NaN), 0);
});

test("sampleSwimPose glides smoothly within viewport margins across full scroll", () => {
  const samples = [0, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 1].map((p) =>
    sampleSwimPose(p, 1.2, 0.5),
  );

  for (const pose of samples) {
    assert.ok(pose.xPct >= 6 && pose.xPct <= 94, `xPct out of bounds: ${pose.xPct}`);
    assert.ok(pose.yPct >= 15 && pose.yPct <= 85, `yPct out of bounds: ${pose.yPct}`);
    assert.ok(
      pose.headingDeg >= -52 && pose.headingDeg <= 52,
      `headingDeg out of range: ${pose.headingDeg}`,
    );
    assert.ok(pose.scale >= 0.85 && pose.scale <= 1.15, `scale out of range: ${pose.scale}`);
    assert.ok(
      pose.gillPulse >= 0.95 && pose.gillPulse <= 1.05,
      `gillPulse out of range: ${pose.gillPulse}`,
    );
  }

  // Starts on the right side in Hero and crosses cleanly to the left side by Voice chapter
  assert.ok(samples[0].xPct > 75);
  assert.ok(samples[2].xPct < 30);
});

test("resolveWaterTone matches Navy and Porcelain screen bands", () => {
  assert.equal(resolveWaterTone(0.02), "deep");
  assert.equal(resolveWaterTone(0.25), "shallow");
  assert.equal(resolveWaterTone(0.55), "deep");
  assert.equal(resolveWaterTone(0.75), "shallow");
  assert.equal(resolveWaterTone(0.95), "deep");
});

test("tail wave responds smoothly to scroll velocity without exploding", () => {
  const calm = sampleSwimPose(0.25, 0.4, 0);
  const brisk = sampleSwimPose(0.25, 0.4, 100);
  assert.ok(Math.abs(brisk.tailWaveDeg) >= Math.abs(calm.tailWaveDeg));
  assert.ok(Math.abs(brisk.tailWaveDeg) <= 20);
});
