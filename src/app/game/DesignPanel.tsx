"use client";
import { useEffect, useState } from "react";
import { WALLS, FLOORS, variantsOf, textureOf, offer, TASKS, type Kind, type Design } from "../../game/customization";
import type { LivingRoom, State } from "../../game/LivingRoom";

export default function DesignPanel({ state, scene }: { state: State; scene: LivingRoom }) {
  const [tab, setTab] = useState<Kind>("item");
  const [pick, setPick] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const item = state.items.find(i => i.id === state.selectedId);
  useEffect(() => { setPick(null); setNote(""); if (item) setTab("item"); }, [state.selectedId]);
  useEffect(() => () => scene.cancelPreview(), [scene]);
  const list = tab === "wall" ? WALLS : tab === "floor" ? FLOORS : item ? variantsOf(item.type) : [];
  const o = pick === null ? null : offer(state, tab, pick);
  const cancel = () => { setPick(null); scene.cancelPreview(); };
  return (
    <aside className="shop-panel pointer-events-auto absolute inset-x-2 bottom-[94px] z-20 max-h-[42dvh] overflow-y-auto p-3 sm:inset-x-auto sm:bottom-5 sm:left-5 sm:top-24 sm:max-h-none sm:w-[300px]">
      <div className="mb-2 flex gap-1">{(["item", "wall", "floor"] as const).map(k => <button key={k} className={`category-chip ${tab === k ? "active" : ""}`} onClick={() => { cancel(); setTab(k); }}>{k === "item" ? "Furniture" : k === "wall" ? "Wall" : "Floor"}</button>)}</div>
      {!list.length && <p className="py-3 text-xs">Ketuk furnitur di ruangan untuk melihat desainnya.</p>}
      {tab === "item" && list.length === 1 && <p className="pb-2 text-xs">Belum ada varian untuk benda ini.</p>}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-2">
        {list.map(x => {
          const info = offer(state, tab, x.id)!;
          return <button key={x.id} className="furniture-card" style={{ outline: (pick ?? (info.current ? x.id : null)) === x.id ? "3px solid #d96b88" : "none" }} onClick={() => { setPick(x.id); setNote(""); scene.preview(tab, x.id); }}>
            {tab === "item" ? <img src={`/assets/${item!.type.startsWith("potted") ? "plants" : "furniture"}/${textureOf(item!.type, x.id)}.png`} alt="" className="mx-auto h-14 object-contain" />
              : <div className="h-14 rounded-lg" style={{ background: `repeating-linear-gradient(${tab === "wall" ? "90deg" : "0deg"}, ${(x as Design).color} 0 10px, ${(x as Design).accent} 10px 13px)` }} />}
            <div className="truncate text-[11px] font-extrabold">{x.name}</div>
            <div className="text-[10px]">{info.current ? "✓ Dipakai" : info.price ? `${info.price} coins` : "Gratis"}</div>
          </button>;
        })}
      </div>
      {o && !o.current && <div className="sticky bottom-0 mt-2 flex gap-2 bg-[#fffaf1] py-1">
        <button className="action-button flex-1 disabled:opacity-40" disabled={!o.affordable} onClick={() => { if (scene.buy(tab, pick!)) { setNote("Desain terpasang ✓"); setPick(null); } }}>{!o.affordable ? "Koin kurang" : o.price ? `Beli ${o.price}` : "Pakai"}</button>
        <button className="category-chip" onClick={cancel}>Batal</button>
      </div>}
      {note && <p className="mt-1 text-xs font-bold">{note}</p>}
      <div className="mt-3 text-xs"><b>Tugas renovasi (+150)</b>{TASKS.map(([id, label]) => <div key={id}>{state.done?.includes(id) ? "✅" : "⬜"} {label}</div>)}</div>
    </aside>
  );
}