import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const source = await readFile(
  new URL("../lib/fish-log.ts", import.meta.url),
  "utf8",
);
const selectors = await import(
  "data:text/javascript;base64," +
    Buffer.from(
      ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText,
    ).toString("base64")
);
const species = [
  { id: "a", chineseName: "魚", englishName: "Fish", pixelImage: "/fish.png" },
  {
    id: "b",
    chineseName: "魚二",
    englishName: "Other",
    pixelImage: "/fish.png",
  },
];
const catches = [
  {
    id: "1",
    speciesId: "a",
    date: "2026-10-04",
    time: "19:42",
    location: "Harbour",
    length: 21,
  },
  { id: "2", speciesId: "a", date: "2026-09-01", location: "Bay", length: 27 },
];
test("one unlocked fish per caught species, with derived best and first date", () => {
  assert.deepEqual(
    selectors
      .summarizeSpecies(species, catches)
      .map((s) => [s.id, s.totalCaught, s.bestLength, s.firstCaughtDate]),
    [["a", 2, 27, "2026-09-01"]],
  );
  assert.deepEqual(selectors.summarizeSpecies(species, []), []);
});
test("unknown species is excluded from summaries; missing measurements remain missing", () => {
  assert.equal(
    selectors.summarizeSpecies(species, [
      { ...catches[0], speciesId: "missing" },
    ]).length,
    0,
  );
  assert.equal(
    selectors.summarizeSpecies(species, [
      { ...catches[0], length: undefined },
    ])[0].bestLength,
    undefined,
  );
});
test("combined filters and newest-first order", () => {
  assert.equal(
    selectors.filterCatches(catches, {
      species: "a",
      location: "Bay",
      year: "2026",
    }).length,
    1,
  );
  assert.equal(selectors.filterCatches(catches, { year: "2025" }).length, 0);
  assert.deepEqual(
    selectors.sortCatches([...catches].reverse()).map((c) => c.id),
    ["1", "2"],
  );
});
test("validation rejects impossible dates, oversized fields and coordinate mismatches", () => {
  const valid = {
    speciesId: "a",
    date: "2026-10-04",
    time: "19:42",
    location: "Harbour",
    length: 21,
  };
  assert.equal(selectors.validateCatch(valid).speciesId, "a");
  for (const bad of [
    { date: "2026-02-30" },
    { time: "25:00" },
    { length: -1 },
    { weight: 0 },
    { location: "x".repeat(161) },
    { latitude: 22 },
    { latitude: 99, longitude: 114 },
  ])
    assert.throws(() => selectors.validateCatch({ ...valid, ...bad }));
});

test("one fish name is sufficient; missing names and oversized names are rejected", () => {
  assert.deepEqual(
    selectors.validateSpeciesNames({
      chineseName: "  黃腳鱲 ",
      englishName: "",
    }),
    { chineseName: "黃腳鱲", englishName: "" },
  );
  assert.deepEqual(
    selectors.validateSpeciesNames({ englishName: " Seabream " }),
    { chineseName: "", englishName: "Seabream" },
  );
  assert.throws(() =>
    selectors.validateSpeciesNames({ chineseName: "  ", englishName: "" }),
  );
  assert.throws(() =>
    selectors.validateSpeciesNames({ chineseName: "魚".repeat(81) }),
  );
  assert.equal(
    selectors.speciesName({ chineseName: "", englishName: "Seabream" }),
    "Seabream",
  );
});
test("morning and evening are stored as periods without inventing a precise catch time", () => {
  const record = selectors.validateCatch({
    speciesId: "a",
    date: "2026-10-07",
    location: "Harbour",
    period: "evening",
  });
  assert.equal(record.period, "evening");
  assert.equal(record.time, undefined);
  assert.equal(selectors.catchTimeLabel(record), "晚上");
  assert.equal(selectors.catchTimeLabel({ time: "19:42" }), "19:42");
  assert.throws(() => selectors.validateCatch({ ...record, period: "noon" }));
});

test("corkboard record pins pick each species longest catch and scale proportionally", () => {
  const catalog = [
    { id: "grouper", chineseName: "石斑", englishName: "Grouper", pixelImage: "/g.png" },
    { id: "bream", chineseName: "黑沙立", englishName: "Bream", pixelImage: "/b.png" },
    { id: "tiny", chineseName: "細魚", englishName: "Tiny", pixelImage: "/t.png" },
    { id: "unmeasured", chineseName: "青衣", englishName: "Wrasse", pixelImage: "/w.png" },
  ];
  const records = [
    { id: "g1", speciesId: "grouper", date: "2026-10-01", location: "西貢", length: 40 },
    { id: "g2", speciesId: "grouper", date: "2026-10-05", location: "西貢", length: 50 },
    { id: "b1", speciesId: "bream", date: "2026-10-02", location: "大埔", length: 25 },
    { id: "t1", speciesId: "tiny", date: "2026-10-03", location: "碼頭", length: 5 },
    { id: "u1", speciesId: "unmeasured", date: "2026-10-04", location: "蒲台島" },
  ];
  const pins = selectors.buildSpeciesRecordPins(catalog, records);
  assert.deepEqual(
    pins.map((p) => [p.species.id, p.record.id, p.length, p.ratio, p.isLongestOverall]),
    [
      ["grouper", "g2", 50, 1, true],
      ["bream", "b1", 25, 0.5, false],
      ["tiny", "t1", 5, 0.26, false],
      ["unmeasured", "u1", undefined, 0.44, false],
    ],
  );
  assert.deepEqual(selectors.buildSpeciesRecordPins(catalog, []), []);
});
