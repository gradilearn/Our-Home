export type Design = { id: string; name: string; price: number; color: string; accent: string; pattern: "plain" | "stripe" | "dot" | "panel" | "plank" | "tile" | "marble" };
const d = (id: string, name: string, price: number, color: string, accent: string, pattern: Design["pattern"]): Design => ({ id, name, price, color, accent, pattern });
export const WALLS = [d("cream", "Minimalist Cream", 0, "#fff1dc", "#fff1dc", "plain"), d("blush", "Pastel Blush", 0, "#f9d5d8", "#f9d5d8", "plain"), d("stripe", "Classic Stripe", 150, "#f4ead8", "#d9c3a0", "stripe"), d("dot", "Cozy Dots", 150, "#dfe9d8", "#a9c5a0", "dot"), d("panel", "Elegant Panel", 250, "#cfdde8", "#f7f3ea", "panel"), d("sage", "Modern Sage", 120, "#b9ccb0", "#b9ccb0", "plain")];
export const FLOORS = [d("oak", "Oak Plank", 0, "#d9a873", "#b98455", "plank"), d("walnut", "Walnut Plank", 180, "#9a6b4a", "#744c33", "plank"), d("white", "White Wash", 180, "#e9ddca", "#c9b89d", "plank"), d("tile", "Cream Tile", 200, "#f3e6d0", "#cdb591", "tile"), d("check", "Sage Tile", 200, "#bfd0b4", "#f3eee0", "tile"), d("marble", "Soft Marble", 350, "#ece8e4", "#b9b0ab", "marble")];
const FABRIC = "sofa armchair rug_pink bed_blue curtain_pink cushion pet_bed".split(" ");
const WOOD = "coffee_table tv_stand bookshelf side_table dining_set nightstand_lamp wardrobe dresser vanity drawer_chest desk wall_shelves photo_frames kitchen_counter".split(" ");
export function variantsOf(type: string) {
  const extra = FABRIC.includes(type) ? [["blue", "Soft Blue", 180], ["sage", "Sage Green", 180]] : WOOD.includes(type) ? [["white", "White", 160], ["walnut", "Walnut", 160]] : [];
  return [["", "Original", 0], ...extra].map(([id, name, price]) => ({ id: id as string, name: name as string, price: price as number }));
}
export const textureOf = (type: string, v?: string) => (v ? `${type}__${v}` : type);

export type Kind = "item" | "wall" | "floor";
type Saved = { coins: number; owned: string[]; done: string[]; selectedId?: number; items: { id: number; type: string; v?: string }[]; look: { wallId: string; floorId: string } };
export function offer(s: Saved, kind: Kind, id: string) {
  const item = s.items.find(i => i.id === s.selectedId);
  const list = kind === "wall" ? WALLS : kind === "floor" ? FLOORS : item ? variantsOf(item.type) : [];
  const design = list.find(x => x.id === id);
  if (!design) return null;
  const key = `${kind === "item" ? item!.type : kind}:${id}`;
  const price = design.price === 0 || s.owned.includes(key) ? 0 : design.price;
  const current = kind === "wall" ? s.look.wallId : kind === "floor" ? s.look.floorId : item!.v ?? "";
  return { key, price, current: current === id, affordable: s.coins >= price };
}
/** Mengubah state hanya jika pembelian sah. */
export function applyDesign(s: Saved, kind: Kind, id: string) {
  const o = offer(s, kind, id);
  if (!o || o.current || !o.affordable) return false;
  s.coins -= o.price;
  if (o.price) s.owned.push(o.key);
  if (kind === "wall") s.look.wallId = id;
  else if (kind === "floor") s.look.floorId = id;
  else s.items.find(i => i.id === s.selectedId)!.v = id || undefined;
  return true;
}
export const TASKS: [string, string, (s: Saved) => boolean][] = [
  ["wall", "Ganti wallpaper", s => !["cream", "blush"].includes(s.look.wallId)],
  ["floor", "Ganti lantai", s => s.look.floorId !== "oak"],
  ["style", "Ganti desain furnitur", s => s.items.some(i => i.v)],
  ["art", "Pasang hiasan dinding", s => s.items.some(i => ["wall_clock", "photo_frames", "wall_shelves"].includes(i.type))],
];
export function reward(s: Saved) {
  const won = TASKS.filter(([id, , ok]) => !s.done.includes(id) && ok(s));
  won.forEach(([id]) => { s.done.push(id); s.coins += 150; });
  return won.length > 0;
}
export function migrate<T>(raw: any): T {
  return { ...raw, owned: raw.owned ?? [], done: raw.done ?? [], look: { ...raw.look, wallId: raw.look.wallId ?? (raw.look.wall === "pink" ? "blush" : "cream"), floorId: raw.look.floorId ?? "oak" } };
}