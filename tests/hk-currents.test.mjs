import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = ts.transpileModule(
  await readFile(new URL("../lib/hk-currents.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.ESNext } },
).outputText;

const {
  HK_WATER_STATIONS,
  evaluateStationCurrent,
  evaluateAllStations,
  sampleCurrentVector,
  formatHKTime,
} = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));

test("HK water stations cover 8 distinct Hong Kong marine channels with valid coordinates", () => {
  assert.equal(HK_WATER_STATIONS.length, 8);
  const ids = new Set(HK_WATER_STATIONS.map((s) => s.id));
  assert.equal(ids.size, 8);
  for (const s of HK_WATER_STATIONS) {
    assert.ok(s.lng > 113.8 && s.lng < 114.5, s.id);
    assert.ok(s.lat > 22.1 && s.lat < 22.6, s.id);
    assert.ok(s.maxKnots > 0 && s.maxKnots < 5, s.id);
  }
});

test("evaluateStationCurrent reverses flood/ebb direction across a 6.2h semi-diurnal half cycle", () => {
  const station = HK_WATER_STATIONS[0];
  const base = Date.UTC(2026, 11, 8, 9, 0, 0);
  const samples = Array.from({ length: 13 }, (_, h) =>
    evaluateStationCurrent(station, base + h * 3_600_000),
  );
  const phases = new Set(samples.map((s) => s.phase));
  assert.ok(phases.has("漲潮"));
  assert.ok(phases.has("退潮"));
  for (const s of samples) {
    assert.ok(s.speedKnots >= 0 && s.speedKnots <= station.maxKnots + 0.01);
    assert.ok(s.bearingDeg >= 0 && s.bearingDeg < 360);
    assert.ok(s.tideMeters >= 0.25 && s.tideMeters <= 2.65);
  }
});

test("sampleCurrentVector smoothly interpolates vector velocity near stations", () => {
  const snapshots = evaluateAllStations(Date.UTC(2026, 11, 8, 12, 0, 0));
  const atLeiYueMun = sampleCurrentVector(114.236, 22.287, snapshots);
  assert.ok(Number.isFinite(atLeiYueMun.u));
  assert.ok(Number.isFinite(atLeiYueMun.v));
  assert.ok(atLeiYueMun.speedKnots >= 0);
  assert.match(formatHKTime(Date.UTC(2026, 11, 8, 12, 5, 0)), /^\d{2}:\d{2}$/);
});
