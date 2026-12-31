"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import DesignPanel from "./DesignPanel";
import type { LivingRoom, State, Mode, Type } from "../../game/LivingRoom";

const KEYS: Record<string, [number, number]> = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0] };
type Panel = "catalog" | "inventory" | "settings" | null;
const categories = ["Living", "Dining", "Bedroom", "Bath", "Decor"];
const titleCase = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());
const assetPath = (type: string) => `/assets/${type.startsWith("potted") ? "plants" : "furniture"}/${type}.png`;

export default function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);
  const scene = useRef<LivingRoom | null>(null);
  const [lib, setLib] = useState<typeof import("../../game/LivingRoom") | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [near, setNear] = useState(0);
  const [mode, setMode] = useState<Mode>({ decor: false, tool: "select", grid: false, snap: true });
  const [panel, setPanel] = useState<Panel>(null);
  const [cat, setCat] = useState("Living");
  const [time, setTime] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let game: import("phaser").Game | undefined;
    let cancelled = false;
    (async () => {
      const Phaser = await import("phaser");
      const mod = await import("../../game/LivingRoom");
      if (cancelled || !ref.current) return;
      setLib(mod);
      scene.current = new mod.LivingRoom((s, n) => { setState(s); setNear(n); });
      game = new Phaser.Game({ type: Phaser.AUTO, parent: ref.current, backgroundColor: "#e9d6bd", scene: scene.current, scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" }, render: { antialias: true, roundPixels: false } });
    })();
    const tick = () => setTime(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    tick();
    const timer = setInterval(tick, 10000);
    const held = new Set<string>();
    const apply = () => { const v = [...held].map(k => KEYS[k]); if (scene.current) scene.current.move = { x: v.reduce((n, p) => n + p[0], 0), y: v.reduce((n, p) => n + p[1], 0) }; };
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(); if (!KEYS[k]) return;
      if (e.type === "keyup") held.delete(k);
      else if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey) return;
      else { e.preventDefault(); held.add(k); }
      apply();
    };
    const stop = () => { held.clear(); apply(); };
    window.addEventListener("keydown", key); window.addEventListener("keyup", key); window.addEventListener("blur", stop);
    return () => { cancelled = true; clearInterval(timer); window.removeEventListener("keydown", key); window.removeEventListener("keyup", key); window.removeEventListener("blur", stop); game?.destroy(true); };
  }, []);

  useEffect(() => scene.current?.setMode(mode), [mode]);
  const walk = () => { setPanel(null); setMode(m => ({ ...m, decor: false })); };
  const joy = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scene.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const b = e.currentTarget.getBoundingClientRect();
    scene.current.move = { x: ((e.clientX - b.left) / b.width) * 2 - 1, y: ((e.clientY - b.top) / b.height) * 2 - 1 };
  };
  const release = () => { if (scene.current) scene.current.move = { x: 0, y: 0 }; };
  const keyButton = (label: string, onClick: () => void, active?: boolean) => <button key={label} className={`game-key ${active ? "is-active" : ""}`} aria-pressed={active} onClick={onClick}>{label}</button>;
  const types = lib ? (Object.keys(lib.CATALOG) as Type[]) : [];
  const shown = useMemo(() => types.filter(t => panel === "inventory" ? (state?.inv[t] ?? 0) > 0 : !!lib && lib.CATALOG[t].cat === cat), [types, panel, state, lib, cat]);
  const progress = (state?.done?.length ?? 0) * 25;
  const announce = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 1800); };

  return (
    <main className="game-shell fixed inset-0 overflow-hidden">
      <div ref={ref} className="absolute inset-0 touch-none" />
      <div className="game-vignette pointer-events-none absolute inset-0" />
      <div className="game-hud pointer-events-none absolute inset-0 flex flex-col justify-between gap-2 p-3 pt-[max(.75rem,env(safe-area-inset-top))] pb-[max(.75rem,env(safe-area-inset-bottom))] sm:p-5">
        <header className="pointer-events-auto flex items-start justify-between gap-2">
          <div className="game-brand flex items-center gap-2 rounded-2xl px-3 py-2 sm:px-4">
            <div className="brand-mark">⌂</div>
            <div><div className="text-[10px] font-black uppercase tracking-[.2em] text-[#a77c5b]">Our little world</div><div className="text-sm font-black sm:text-base">Dream House</div></div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hud-pill"><span className="coin-icon">✦</span><span>{state?.coins.toLocaleString("en-US") ?? "—"}</span></div>
            <div className="hud-pill hidden sm:flex">☀️ <span>{time}</span></div>
            <button aria-label="Settings" className="hud-icon" onClick={() => setPanel("settings")}>⚙</button>
          </div>
        </header>

        <div className="pointer-events-none mt-auto flex items-end justify-between">
          {!mode.decor && !panel ? <div aria-label="Joystick" className="joystick pointer-events-auto hidden size-24 touch-none select-none items-center justify-center rounded-full text-3xl pointer-coarse:flex sm:size-28" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); joy(e); }} onPointerMove={joy} onPointerUp={release} onPointerCancel={release}><span>✥</span></div> : <span />}
          {!mode.decor && !panel && near > 0 && <button className="action-button pointer-events-auto" onClick={() => { scene.current?.sit(); announce("Taking a little break…"); }}>🪑 Sit down</button>}
        </div>

        {mode.decor && !panel && <div className="editor-toolbar pointer-events-auto flex max-w-full gap-1 self-center overflow-x-auto whitespace-nowrap p-1 md:absolute md:right-5 md:top-28 md:flex-col">
          {keyButton("↖ Select", () => setMode({ ...mode, tool: "select" }), mode.tool === "select")}
          {keyButton("✥ Move", () => setMode({ ...mode, tool: "move" }), mode.tool === "move")}
          {keyButton("↻ Rotate", () => scene.current?.edit("rotate"))}
          {keyButton("⤢ Resize", () => scene.current?.edit("resize"))}
          {keyButton("⌫ Remove", () => scene.current?.edit("delete"))}
          {keyButton("↶ Undo", () => scene.current?.history(false))}
          {keyButton("↷ Redo", () => scene.current?.history(true))}
          {keyButton("▦ Grid", () => setMode({ ...mode, grid: !mode.grid }), mode.grid)}
          {keyButton("🧲 Snap", () => setMode({ ...mode, snap: !mode.snap }), mode.snap)}
        </div>}

        {!panel && <div className="pointer-events-auto mx-auto mb-1 flex w-full max-w-[510px] items-center justify-between gap-3 rounded-2xl border border-white/70 bg-[#fffaf1]/90 px-4 py-2 shadow-lg backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2"><img src={`/assets/characters/${state?.look.char ?? "alex"}_front.png`} alt="" className="h-10 w-8 object-contain"/><div className="min-w-0"><div className="text-xs font-extrabold text-[#76563f]">Welcome home, {state?.look.name ?? "friend"}!</div><div className="text-[10px] text-[#a58a73]">Make this place feel like yours.</div></div></div>
          <div className="w-[104px] shrink-0"><div className="mb-1 flex justify-between text-[9px] font-black uppercase tracking-wider text-[#9b785d]"><span>Room glow-up</span><span>{progress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-[#eadcc9]"><div className="h-full rounded-full bg-gradient-to-r from-[#e7a4a6] to-[#d9b36e] transition-all" style={{ width: `${progress}%` }}/></div></div>
        </div>}

        <nav className="bottom-dock pointer-events-auto mx-auto flex w-full max-w-[490px] items-center justify-around gap-1 rounded-[24px] p-2">
          <button className={`dock-button ${!mode.decor && !panel ? "selected" : ""}`} onClick={walk}><span>🚶</span><small>Explore</small></button>
          <button className={`dock-button ${mode.decor && !panel ? "selected" : ""}`} onClick={() => { setPanel(null); setMode({ ...mode, decor: true, tool: "select" }); }}><span>🎨</span><small>Decorate</small></button>
          <button className={`dock-button ${panel === "inventory" ? "selected" : ""}`} onClick={() => setPanel(panel === "inventory" ? null : "inventory")}><span>🎒</span><small>Storage</small></button>
          <button className={`dock-button ${panel === "catalog" ? "selected" : ""}`} onClick={() => setPanel(panel === "catalog" ? null : "catalog")}><span>🛋️</span><small>Shop</small></button>
        </nav>
      </div>

      {mode.decor && !panel && state && scene.current && <DesignPanel state={state} scene={scene.current} />}

      {(panel === "catalog" || panel === "inventory") && lib && state && <aside className="shop-panel absolute inset-x-2 bottom-[94px] z-20 max-h-[57dvh] overflow-y-auto p-3 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:top-24 sm:max-h-none sm:w-[340px] sm:p-4">
        <div className="mb-3 flex items-center justify-between"><div><div className="text-[10px] font-black uppercase tracking-[.2em] text-[#bd9471]">{panel === "catalog" ? "A little something new" : "Your collection"}</div><h2 className="text-xl font-black">{panel === "catalog" ? "Furniture shop" : "Storage room"}</h2></div><button className="close-button" aria-label="Close" onClick={() => setPanel(null)}>✕</button></div>
        {panel === "catalog" && <div className="mb-3 flex gap-1 overflow-x-auto pb-1">{categories.map(c => <button key={c} className={`category-chip ${cat === c ? "active" : ""}`} onClick={() => setCat(c)}>{c}</button>)}</div>}
        {!shown.length && <div className="empty-state"><div className="text-3xl">🧺</div><p>{panel === "inventory" ? "Your storage is empty for now." : "Nothing in this collection yet."}</p><small>Visit the shop to find something lovely.</small></div>}
        <div className="grid grid-cols-2 gap-2">
          {shown.map(t => { const owned = state.inv[t] ?? 0; const price = lib.CATALOG[t].price; return <button key={t} className="furniture-card disabled:cursor-not-allowed disabled:opacity-45" disabled={!owned && state.coins < price} onClick={() => { scene.current?.place(t); setPanel(null); setMode({ ...mode, decor: true, tool: "move" }); announce(`${titleCase(t)} added to your room`); }}>
            <div className="furniture-preview"><img src={assetPath(t)} alt=""/></div><div className="mt-1 text-left"><div className="truncate text-xs font-extrabold">{titleCase(t)}</div><div className="mt-1 flex items-center justify-between text-[10px] font-bold text-[#a17c5e]">{owned ? <span className="owned-label">Owned ×{owned}</span> : <span>✦ {price} coins</span>}<span className="text-[#d49b76]">＋</span></div></div>
          </button>; })}
        </div>
      </aside>}

      {panel === "settings" && lib && state && <section className="settings-screen absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 p-6">
        <div className="w-full max-w-sm rounded-[28px] border border-white/80 bg-[#fffaf2] p-6 text-center shadow-2xl"><div className="mb-1 text-[10px] font-black uppercase tracking-[.25em] text-[#b68d6d]">Make yourself at home</div><h2 className="mb-5 text-2xl font-black">Your settings</h2>
          <label className="mb-4 block text-left text-xs font-extrabold text-[#98765a]">YOUR NAME<input className="name-input mt-2 w-full" maxLength={12} value={state.look.name} onChange={e => scene.current?.setLook({ ...state.look, name: e.target.value })}/></label>
          <div className="mb-4 text-left text-xs font-extrabold text-[#98765a]">CHOOSE YOUR CHARACTER</div><div className="mb-5 flex justify-center gap-3">{(["alex", "maya"] as const).map(c => <button key={c} className={`character-choice ${state.look.char === c ? "active" : ""}`} aria-pressed={state.look.char === c} onClick={() => scene.current?.setLook({ ...state.look, char: c })}><img src={`/assets/characters/${c}_front.png`} alt={c}/><span>{titleCase(c)}</span></button>)}</div>
          <button className="action-button w-full" onClick={() => setPanel(null)}>Back to my home</button><Link href="/" className="mt-4 inline-block text-xs font-bold text-[#a88b72] underline">Main menu</Link>
        </div>
      </section>}
      {toast && <div className="toast-message">{toast}</div>}
    </main>
  );
}