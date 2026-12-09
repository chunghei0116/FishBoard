import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const moduleURL = (source) =>
  "data:text/javascript;base64," +
  Buffer.from(
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
  ).toString("base64");

const envSource = (
  await readFile(new URL("../lib/fishlog-env.ts", import.meta.url), "utf8")
)
  .replace('import { env } from "cloudflare:workers";', "")
  .replace(
    "return env as unknown as FishlogEnv;",
    "return globalThis.__identifyEnv;",
  );
const envURL = moduleURL(envSource);
const identifySource = (
  await readFile(new URL("../lib/fish-identify.ts", import.meta.url), "utf8")
).replace("./fishlog-env", envURL);

const {
  FISH_IDENTIFY_MODEL,
  buildIdentifyPrompt,
  resolveHorizontalLeftTransform,
  parseIdentifyResponse,
  validatePhotoFile,
  identifyFish,
  createIdentifyThrottle,
} = await import(moduleURL(identifySource));

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  delete globalThis.__identifyEnv;
});

const jpegPhoto = () => {
  const bytes = new Uint8Array(32);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  return new File([bytes], "catch.jpg", { type: "image/jpeg" });
};

test("parseIdentifyResponse parses fenced JSON, deduplicates candidates and matches existing species", () => {
  const existing = [
    {
      id: "yellowfin-seabream",
      chineseName: "黃腳鱲",
      englishName: "Yellowfin Seabream",
      scientificName: "Acanthopagrus latus",
    },
  ];
  const raw = [
    "```json",
    JSON.stringify({
      isFish: true,
      chineseName: "黃腳鱲",
      englishName: "Yellowfin Seabream",
      scientificName: "Acanthopagrus latus",
      confidence: "high",
      estimatedLengthCm: 32.5,
      estimatedWeightKg: 0.72,
      notes: "腹鰭及臀鰭呈鮮黃色。",
      candidates: [
        {
          chineseName: "黃腳鱲",
          englishName: "Yellowfin Seabream",
          scientificName: "Acanthopagrus latus",
        },
        {
          chineseName: "黑沙立",
          englishName: "Black Seabream",
          scientificName: "Acanthopagrus schlegelii",
        },
      ],
    }),
    "```",
  ].join("\n");

  const parsed = parseIdentifyResponse(raw, existing);
  assert.equal(parsed.isFish, true);
  assert.equal(parsed.matchedSpeciesId, "yellowfin-seabream");
  assert.equal(parsed.chineseName, "黃腳鱲");
  assert.equal(parsed.scientificName, "Acanthopagrus latus");
  assert.equal(parsed.confidence, "high");
  assert.equal(parsed.estimatedLengthCm, 32.5);
  assert.equal(parsed.estimatedWeightKg, 0.72);
  assert.equal(parsed.candidates.length, 2);
  assert.equal(parsed.candidates[0].matchedSpeciesId, "yellowfin-seabream");
  assert.equal(parsed.candidates[1].matchedSpeciesId, null);
});

test("parseIdentifyResponse handles non-fish images and rejects malformed output", () => {
  const notFish = parseIdentifyResponse(
    JSON.stringify({
      isFish: false,
      chineseName: "",
      englishName: "",
      scientificName: "",
      confidence: "low",
      estimatedLengthCm: null,
      estimatedWeightKg: null,
      notes: "畫面中只有碼頭風景。",
      candidates: [],
    }),
  );
  assert.equal(notFish.isFish, false);
  assert.deepEqual(notFish.candidates, []);

  assert.throws(() => parseIdentifyResponse("not json at all"), {
    status: 502,
  });
});

test("validatePhotoFile verifies magic bytes and rejects mismatched formats", () => {
  const jpg = new Uint8Array(24);
  jpg[0] = 255;
  jpg[1] = 216;
  assert.doesNotThrow(() => validatePhotoFile(jpg, "image/jpeg"));
  assert.throws(() => validatePhotoFile(jpg, "image/png"), { status: 400 });
  assert.throws(() => validatePhotoFile(jpg, "image/gif"), { status: 400 });
});

test("identifyFish invokes Cloudflare Workers AI REST and returns structured JSON prefill", async () => {
  globalThis.__identifyEnv = {
    CLOUDFLARE_ACCOUNT_ID: "a".repeat(32),
    CLOUDFLARE_AI_TOKEN: "test-token",
  };
  let calledUrl = "";
  globalThis.fetch = async (url) => {
    calledUrl = String(url);
    return Response.json({
      success: true,
      result: {
        choices: [
          {
            message: {
              content: JSON.stringify({
                isFish: true,
                chineseName: "細鱗",
                englishName: "Painted Sweetlips",
                scientificName: "Diagramma pictum",
                confidence: "high",
                estimatedLengthCm: null,
                estimatedWeightKg: null,
                notes: "體側帶細密黑點，背鰭高聳。",
                candidates: [
                  {
                    chineseName: "細鱗",
                    englishName: "Painted Sweetlips",
                    scientificName: "Diagramma pictum",
                  },
                ],
              }),
            },
          },
        ],
      },
    });
  };

  const result = await identifyFish(jpegPhoto(), []);
  assert.ok(calledUrl.includes(FISH_IDENTIFY_MODEL));
  assert.equal(result.isFish, true);
  assert.equal(result.chineseName, "細鱗");
  assert.equal(result.scientificName, "Diagramma pictum");
  assert.equal(result.matchedSpeciesId, null);
});

test("identifyFish works with native Cloudflare AI binding", async () => {
  let calledModel = "";
  globalThis.__identifyEnv = {
    AI: {
      async run(model) {
        calledModel = model;
        return {
          response: JSON.stringify({
            isFish: true,
            chineseName: "石狗公",
            englishName: "Red Scorpionfish",
            scientificName: "Sebastiscus marmoratus",
            confidence: "high",
            estimatedLengthCm: null,
            estimatedWeightKg: null,
            notes: "礁石區底棲魚類，體色紅褐帶斑紋。",
            candidates: [],
          }),
        };
      },
    },
  };

  const result = await identifyFish(jpegPhoto(), [
    {
      id: "red-scorpionfish",
      chineseName: "石狗公",
      englishName: "Red Scorpionfish",
    },
  ]);
  assert.equal(calledModel, FISH_IDENTIFY_MODEL);
  assert.equal(result.matchedSpeciesId, "red-scorpionfish");
});

test("createIdentifyThrottle enforces per-user limit and resets after window", () => {
  let clock = 1000;
  const check = createIdentifyThrottle({
    limit: 2,
    windowMs: 60_000,
    now: () => clock,
  });
  check("user-a");
  check("user-a");
  assert.throws(() => check("user-a"), { status: 429 });
  assert.doesNotThrow(() => check("user-b"));
  clock += 60_001;
  assert.doesNotThrow(() => check("user-a"));
});

test("buildIdentifyPrompt prioritizes Hong Kong species taxonomy and user logbook catalog", () => {
  const prompt = buildIdentifyPrompt([
    {
      id: "custom",
      chineseName: "白立",
      englishName: "Goldlined Seabream",
      scientificName: "Rhabdosargus sarba",
    },
  ]);
  assert.ok(prompt.includes("黃腳鱲"));
  assert.ok(prompt.includes("黑沙立"));
  assert.ok(prompt.includes("石狗公"));
  assert.ok(prompt.includes("細鱗"));
  assert.ok(prompt.includes("打鐵婆"));
  assert.ok(prompt.includes("白立 / Goldlined Seabream / Rhabdosargus sarba"));
});

test("resolveHorizontalLeftTransform rotates vertical and right-facing fish into horizontal left-facing upright pose", () => {
  function apply(t, [x, y]) {
    let rx = x;
    let ry = y;
    if (t.rotateDeg === -90) {
      rx = y;
      ry = -x;
    } else if (t.rotateDeg === 90) {
      rx = -y;
      ry = x;
    }
    if (t.flipX) rx = -rx;
    if (t.flipY) ry = -ry;
    return [rx || 0, ry || 0];
  }

  const cases = [
    { head: "left", back: "top", hVec: [-1, 0], bVec: [0, -1] },
    { head: "right", back: "top", hVec: [1, 0], bVec: [0, -1] },
    { head: "left", back: "bottom", hVec: [-1, 0], bVec: [0, 1] },
    { head: "right", back: "bottom", hVec: [1, 0], bVec: [0, 1] },
    { head: "up", back: "right", hVec: [0, -1], bVec: [1, 0] },
    { head: "up", back: "left", hVec: [0, -1], bVec: [-1, 0] },
    { head: "down", back: "left", hVec: [0, 1], bVec: [-1, 0] },
    { head: "down", back: "right", hVec: [0, 1], bVec: [1, 0] },
  ];

  for (const c of cases) {
    const t = resolveHorizontalLeftTransform(c.head, c.back);
    assert.deepEqual(apply(t, c.hVec), [-1, 0], `${c.head}/${c.back} head -> left`);
    assert.deepEqual(apply(t, c.bVec), [0, -1], `${c.head}/${c.back} back -> top`);
  }
});
