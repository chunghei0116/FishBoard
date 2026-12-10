"use client";
import Link from "next/link";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Anchor,
  ArrowUpRight,
  BookOpen,
  Fish,
  Map,
  Package,
  House,
  X,
  Compass,
  ChevronDown,
  Keyboard,
  Sun,
} from "lucide-react";
import { stations, type StationId, type Point } from "@/lib/island-world";
import { IslandJoystick } from "./island-joystick";
import { useFishLog } from "@/components/fishlog/provider";
import { FishboardLogo } from "@/components/fishlog/brand-logo";

const Popup = lazy(() => import("./island-popup").then((m) => ({ default: m.IslandPopup })));
const Scene = lazy(() => import("./island-scene"));

const icons = {
  aquarium: Fish,
  journal: BookOpen,
  toolbox: Package,
  map: Map,
  cabin: House,
};

const stationCopy: Record<StationId, { name: string; action: string }> = {
  aquarium: { name: "像素水族箱", action: "查看收藏魚種" },
  journal: { name: "漁獲日誌", action: "重溫水邊紀錄" },
  toolbox: { name: "新增漁獲工具箱", action: "記下新漁獲" },
  map: { name: "釣獲地圖板", action: "探索釣魚水域" },
  cabin: { name: "釣手小屋", action: "設定、帳戶與釣組" },
};

export default function IslandExperience() {
  const { loading, error } = useFishLog();
  const [panel, setPanel] = useState<string | null>(null);
  const [near, setNear] = useState<StationId | null>(null),
    [ready, setReady] = useState(false),
    [guide, setGuide] = useState(true),
    [menu, setMenu] = useState(false);
  const input = useRef<Point>({ x: 0, z: 0 });
  const move = useCallback((point: Point) => { input.current = point; }, []);
  const open = useCallback((id: StationId) => {
    const station = stations.find((station) => station.id === id);
    if (!station) return;
    setPanel(station.href);
    setMenu(false);
    input.current = { x: 0, z: 0 };
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active && window.location.hash === "#catch-log") setPanel("/journal#catch-log"); });
    return () => { active = false; };
  }, []);
  const close = useCallback(() => setPanel(null), []);
  const sceneReady = useCallback(() => setReady(true), []);
  const onNear = useCallback((id: StationId | null) => setNear(id), []);
  const nearby = stations.find((s) => s.id === near);
  return (
    <main className="island-app">
      <Suspense fallback={null}>
        <Scene
          paused={!!panel || loading}
          onInteract={open}
          onNear={onNear}
          input={input}
          onReady={sceneReady}
        />
      </Suspense>
      {!ready && (
        <div className="island-loading">
          <Anchor size={28} />
          <p>正在前往你的漁夫小島…</p>
        </div>
      )}
      {error && (
        <p className="island-service-notice" role="alert">
          {error} <button onClick={() => open("journal")}>開啟漁獲日誌</button>
        </p>
      )}
      <header className="island-header">
        <Link href="/" className="island-brand">
          <FishboardLogo size={34} />
          <span>
            Fishboard<small>釣魚日和 · 潮汐手帖</small>
          </span>
        </Link>
        <div className="island-header-right">
          <span className="island-weather">
            <Sun size={15} /> 微風正好，慢慢出釣
          </span>
          <button
            className="island-menu-button"
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
          >
            探索小島 <ChevronDown size={15} />
          </button>
        </div>
      </header>
      <section className="island-intro">
        <span className="island-eyebrow">HARBOR MINERAL · 私人水域</span>
        <h1>
          慢一點，
          <br />
          多釣一點。
        </h1>
        <p>
          記下每一次漁獲，
          <br />
          留一片可以漫步的水域。
        </p>
        <span className="island-location">
          <span /> 漁夫小島 · 22°18&apos;N
        </span>
      </section>
      {menu && (
        <nav className="island-menu" aria-label="Island features">
          {stations.map((s) => {
            const Icon = icons[s.id];
            return (
              <button key={s.id} onClick={() => open(s.id)}>
                <Icon size={17} />
                {stationCopy[s.id].name}
                <ArrowUpRight size={14} />
              </button>
            );
          })}
        </nav>
      )}
      <aside className="island-compass" aria-label="Island orientation">
        <span>N</span>
        <Compass size={34} strokeWidth={1.2} />
        <small>MAKE YOURSELF AT HOME</small>
      </aside>
      {guide && (
        <aside className="island-guide">
          <button
            className="guide-close"
            onClick={() => setGuide(false)}
            aria-label="關閉導覽提示"
          >
            <X size={14} />
          </button>
          <span className="guide-icon">
            <Package size={20} />
          </span>
          <div>
            <small>第一站提示</small>
            <h2>每一尾都有故事。</h2>
            <p>走到紅色工具箱旁邊，就可以上載魚相並生成像素魚。</p>
            <button
              onClick={() =>
                document
                  .querySelector(".island-scene")
                  ?.dispatchEvent(
                    new CustomEvent("island-walk", { detail: "toolbox" }),
                  )
              }
            >
              帶我去工具箱 <ArrowUpRight size={14} />
            </button>
          </div>
        </aside>
      )}
      <div className="island-interaction" aria-live="polite">
        {nearby ? (
          <button onClick={() => open(nearby.id)}>
            <kbd>E</kbd>
            <span>
              <small>{stationCopy[nearby.id].name}</small>
              {stationCopy[nearby.id].action}
            </span>
            <ArrowUpRight size={18} />
          </button>
        ) : (
          <span className="island-wander">
            <span /> 點擊地面自由漫步
          </span>
        )}
      </div>
      <footer className="island-bottom">
        <div className="island-controls">
          <Keyboard size={16} />
          <span>
            <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> 行走
          </span>
          <i />
          <span>
            <kbd>E</kbd> 互動
          </span>
        </div>
        <div className="island-bottom-note">MY WATERS · MY CATCHES</div>
        <button
          className="island-guide-toggle"
          onClick={() => setGuide(!guide)}
          aria-expanded={guide}
        >
          小島導覽 <span>?</span>
        </button>
      </footer>
      {panel && <Suspense fallback={null}><Popup initialHref={panel} onClose={close} /></Suspense>}
      <IslandJoystick onMove={move} disabled={!!panel || loading || !ready} />
    </main>
  );
}
