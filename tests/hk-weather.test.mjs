import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const currentsUrl =
  "data:text/javascript;base64," +
  Buffer.from(
    ts.transpileModule(
      await readFile(new URL("../lib/hk-currents.ts", import.meta.url), "utf8"),
      { compilerOptions: { module: ts.ModuleKind.ESNext } },
    ).outputText,
  ).toString("base64");

const rawWeather = (
  await readFile(new URL("../lib/hk-weather.ts", import.meta.url), "utf8")
).replace("./hk-currents", currentsUrl);

const weatherSource = ts.transpileModule(rawWeather, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;

const {
  HK_COASTAL_STATIONS,
  parseHKOWeather,
  fallbackHKOWeather,
  formatWeatherUpdateTime,
  getTideStationForCoastal,
} = await import(
  "data:text/javascript;base64," + Buffer.from(weatherSource).toString("base64")
);

test("HK_COASTAL_STATIONS covers 8 coastal locations with valid HK coordinates and tide links", () => {
  assert.equal(HK_COASTAL_STATIONS.length, 8);
  for (const s of HK_COASTAL_STATIONS) {
    assert.ok(s.lng > 113.8 && s.lng < 114.5, s.id);
    assert.ok(s.lat > 22.1 && s.lat < 22.6, s.id);
    const tide = getTideStationForCoastal(s);
    assert.ok(tide && tide.id);
  }
});

test("parseHKOWeather extracts coastal temps, humidity, active warnings, and forecast", () => {
  const payload = parseHKOWeather(
    {
      temperature: {
        data: [
          { place: "西貢", value: 21 },
          { place: "長洲", value: 20 },
          { place: "香港天文台", value: 22 },
        ],
      },
      humidity: { data: [{ value: 78 }] },
      uvindex: { data: [{ value: 4, desc: "中等" }] },
      icon: [51],
      updateTime: "2026-12-09T10:00:00+08:00",
    },
    {
      WTS: { code: "WTS", name: "雷暴警告", actionCode: "ISSUE" },
      WRAIN: { code: "WRAIN", name: "黃色暴雨警告信號", actionCode: "CANCEL" },
    },
    {
      forecastDesc: "吹和緩東風，離岸風勢清勁。",
      outlook: "未來一兩日大致天晴。",
    },
  );

  assert.equal(payload.live, true);
  assert.equal(payload.temperature, 22);
  assert.equal(payload.humidity, 78);
  assert.equal(payload.uvIndex, 4);
  assert.equal(payload.warnings.length, 1);
  assert.equal(payload.warnings[0].name, "雷暴警告");
  assert.equal(payload.forecastDesc, "吹和緩東風，離岸風勢清勁。");
  assert.equal(
    payload.stations.find((s) => s.station.id === "saikung")?.temperature,
    21,
  );
  assert.equal(
    payload.stations.find((s) => s.station.id === "cheungchau")?.temperature,
    20,
  );
  assert.match(formatWeatherUpdateTime(payload.updatedAt), /^\d{2}:\d{2}$/);
});

test("fallbackHKOWeather returns safe offline structure", () => {
  const fallback = fallbackHKOWeather();
  assert.equal(fallback.live, false);
  assert.equal(fallback.temperature, null);
  assert.equal(fallback.warnings.length, 0);
  assert.equal(fallback.stations.length, 8);
  assert.equal(formatWeatherUpdateTime(null), "更新中");
});
