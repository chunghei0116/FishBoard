import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { JSDOM } from "jsdom";

const dom = new JSDOM('<body><div id="root"></div></body>', { url: "https://fish.test" });
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
  requestAnimationFrame: (fn) => setTimeout(fn, 0),
  cancelAnimationFrame: clearTimeout,
});

const { act, createElement: h } = await import("react");
const { createRoot } = await import("react-dom/client");
const urls = new Map();
const url = (source) => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const transpile = (source) =>
  ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;

const router = { push: () => {}, replace: () => {} };
globalThis.shellTest = {
  router,
  path: "/",
  loading: false,
  error: "",
  user: { uid: "test-owner" },
  data: {
    species: [{ id: "bass", chineseName: "鱸魚", pixelImage: "/api/media/pixel-fixture" }],
    catches: [
      {
        id: "record",
        speciesId: "bass",
        date: "2026-10-21",
        location: "測試地點",
        photo: "/api/media/photo-fixture",
        created: "2026-10-21T00:00:00Z",
      },
    ],
  },
};

const mocks = {
  "next/link": `import {createElement as h} from '${import.meta.resolve("react")}'; export default function Link(p){return h('a',p,p.children)}`,
  "./content-navigation": "export function useContentPath(){return undefined}",
  "next/navigation":
    "export function useRouter(){return globalThis.shellTest.router} export function usePathname(){return globalThis.shellTest.path}",
  "next/dynamic": "export default function dynamic(){return ()=>null}",
  "./provider": "export function useFishLog(){return globalThis.shellTest}",
  "./theme": "export function ThemeSwitch(){return null}",
  "./brand-logo": "export function FishboardLogo(){return null}",
  "./landing": `import {createElement as h} from '${import.meta.resolve("react")}'; export default function Landing(){return h('p',{},'原有登入頁')}`,
  "framer-motion": `import {createElement as h} from '${import.meta.resolve("react")}'; export const useReducedMotion=()=>false;export const motion=new Proxy({},{get:(_,tag)=>({children,initial,animate,transition,layoutId,...props})=>h(tag,props,children)});`,
  "./pixel-fish": `import {createElement as h} from '${import.meta.resolve("react")}';export default function PixelFish({species}){return h('img',{src:species.pixelImage,alt:species.chineseName})}`,
  "./delete-catch": `import {createElement as h} from '${import.meta.resolve("react")}';export default function DeleteCatch(){return h('button',{},'刪除漁獲')}`,
  "./catch-log": "export function CatchRows(){return null}",
};

async function compile(path, extra = {}) {
  let source = await readFile(new URL(path, import.meta.url), "utf8");
  for (const [name, value] of Object.entries({ ...mocks, ...extra })) {
    const mockUrl = urls.get(value) || url(value);
    urls.set(value, mockUrl);
    source = source
      .replaceAll(`from "${name}"`, `from "${mockUrl}"`)
      .replaceAll(`import("${name}")`, `import("${mockUrl}")`);
  }
  for (const name of ["react", "react/jsx-runtime", "lucide-react"]) {
    source = source.replaceAll(`from "${name}"`, `from "${import.meta.resolve(name)}"`);
  }
  const output = transpile(source).replaceAll(
    'from "react/jsx-runtime"',
    `from "${import.meta.resolve("react/jsx-runtime")}"`,
  );
  return import(url(output));
}

const raw = async (p) => transpile(await readFile(new URL(p, import.meta.url), "utf8"));
const { default: Shell } = await compile("../components/fishlog/shell.tsx", {
  "@/lib/mobile-navigation": await raw("../lib/mobile-navigation.ts"),
});
const { CatchDetail } = await compile("../components/fishlog/pages.tsx", {
  "@/lib/fish-log": await raw("../lib/fish-log.ts"),
});

async function mount(Component, props = {}) {
  const root = createRoot(document.getElementById("root"));
  await act(async () => root.render(h(Component, props)));
  return () => act(async () => root.unmount());
}

test("minimal 3-tab shell gates guests and exposes 漁獲, 圖鑑, 我的 without map nav", async () => {
  globalThis.shellTest.path = "/";
  globalThis.shellTest.user = null;
  let unmount = await mount(Shell, { children: h("p", {}, "私人漁獲清單") });
  assert.ok(document.body.textContent.includes("原有登入頁"));
  assert.ok(!document.body.textContent.includes("私人漁獲清單"));
  assert.equal(document.querySelector(".fl-sidebar"), null);
  await unmount();

  globalThis.shellTest.user = { uid: "test-owner" };
  unmount = await mount(Shell, { children: h("p", {}, "私人漁獲清單") });
  try {
    assert.ok(document.body.textContent.includes("私人漁獲清單"));
    for (const href of ["/", "/collection", "/settings"]) {
      assert.ok(document.querySelector(`.fl-mobile-nav a[href="${href}"]`));
    }
    assert.equal(document.querySelectorAll(".fl-mobile-nav a").length, 3);
    assert.equal(document.querySelector('.fl-mobile-nav a[href="/map"]'), null);
  } finally {
    await unmount();
    globalThis.shellTest.path = "/";
    globalThis.shellTest.user = { uid: "test-owner" };
  }
});

test("catch detail keeps the original photo, species image and editing controls with a journal return", async () => {
  const unmount = await mount(CatchDetail, { id: "record" });
  try {
    assert.equal(
      document.querySelector(".fl-original img").getAttribute("src"),
      "/api/media/photo-fixture",
    );
    assert.equal(
      document.querySelector(".fl-detail-pixel img").getAttribute("src"),
      "/api/media/pixel-fixture",
    );
    assert.equal(document.querySelector(".fl-back").getAttribute("href"), "/journal#catch-log");
    assert.ok(document.querySelector(".fl-edit-catch"));
    assert.ok(document.querySelector('a[href="/species/bass"]'));
  } finally {
    await unmount();
  }
});
