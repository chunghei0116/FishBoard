import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const dataModule = (source) =>
  "data:text/javascript;base64," +
  Buffer.from(
    ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText,
  ).toString("base64");

const cloudinaryURL = dataModule(
  await readFile(new URL("../lib/cloudinary.ts", import.meta.url), "utf8"),
);
const media = await import(cloudinaryURL);
const originalFetch = globalThis.fetch;
const credentials = {
  CLOUDINARY_CLOUD_NAME: "testcloud",
  CLOUDINARY_API_KEY: "key",
  CLOUDINARY_API_SECRET: "secret",
};

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("cross-cloud and malformed image references fail before any network call", async () => {
  globalThis.fetch = () => {
    throw new Error("Network must not be called");
  };
  for (const ref of [
    "cloudinary:other/fishboard/id/badge.png",
    "cloudinary:testcloud/../../badge.png",
    "https://attacker.invalid/image",
  ]) {
    await assert.rejects(media.readImage(credentials, ref), /Invalid Cloudinary image reference/);
  }
});
