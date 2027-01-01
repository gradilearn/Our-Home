import { WALLS, FLOORS, variantsOf, textureOf, offer, applyDesign, reward, migrate, type Kind } from "./customization";
import { ASSETS, type AssetKey } from "./assets";
import * as Phaser from "phaser";

const pick = (cat: string, price: number, names: AssetKey[]) => names.map(n => [n, { cat, price }] as const);
export const CATALOG: Record<string, { cat: string; price: number }> = Object.fromEntries([
  ...pick("Living", 200, ["sofa", "armchair", "coffee_table", "tv_stand", "bookshelf", "side_table", "rug_pink"]),
  ...pick("Dining", 250, ["dining_set", "kitchen_counter", "stove", "fridge", "small_appliances"]),
  ...pick("Bedroom", 220, ["bed_blue", "nightstand_lamp", "wardrobe", "dresser", "vanity", "drawer_chest", "desk"]),
  ...pick("Bath", 180, ["shower", "bathtub", "sink", "toilet", "washer"]),
  ...pick("Decor", 80, ["floor_lamp", "potted_palm", "potted_fern", "wall_clock", "photo_frames", "wall_shelves", "curtain_pink", "window", "pet_bed", "cushion"]),
]);
export type Type = string;
type Item = { id: number; type: Type; x: number; y: number; a: number; s: number; tint?: number; v?: string };
export type State = { selectedId?: number; owned: string[]; done: string[]; coins: number; items: Item[]; inv: Partial<Record<Type, number>>; look: { name: string; char: "alex" | "maya"; wall: "cream" | "pink"; wallTint?: number; floorTint?: number; wallId: string; floorId: string } };
export type Mode = { decor: boolean; tool: "select" | "move"; grid: boolean; snap: boolean };

const KEY = "odh-v7";
const OLD_KEYS = ["odh-v6", "odh-v5"];
const clamp = Phaser.Math.Clamp;
const starterFurniture = (): Item[] => [
  { id: 1, type: "rug_pink", x: 405, y: 510, a: 0, s: 1.18 },
  { id: 2, type: "sofa", x: 365, y: 458, a: 0, s: 1.12 },
  { id: 3, type: "coffee_table", x: 405, y: 515, a: 0, s: 0.92 },
  { id: 4, type: "armchair", x: 555, y: 475, a: -4, s: 1.02 },
  { id: 5, type: "bookshelf", x: 190, y: 438, a: 0, s: 1.08 },
  { id: 6, type: "floor_lamp", x: 585, y: 430, a: 0, s: 1.02 },
  { id: 7, type: "side_table", x: 245, y: 470, a: 0, s: 0.86 },
  { id: 8, type: "potted_palm", x: 625, y: 495, a: 0, s: 1.05 },
];
export const fresh = (): State => ({ coins: 2000, inv: {}, owned: [], done: [], look: { name: "Alex", char: "alex", wall: "cream", wallId: "cream", floorId: "oak" }, items: starterFurniture() });

export class LivingRoom extends Phaser.Scene {
  move = { x: 0, y: 0 };
  state = fresh();
  private mode: Mode = { decor: false, tool: "select", grid: true, snap: true };
  private past: string[] = [];
  private future: string[] = [];
  private boxes: Phaser.GameObjects.Container[] = [];
  private selected = 0;
  private near = 0;
  private facing = "front";
  private hero?: Phaser.GameObjects.Container;
  private grid!: Phaser.GameObjects.Graphics;
  private ambience!: Phaser.GameObjects.Container;
  private wallLayer?: Phaser.GameObjects.Graphics;
  private floorLayer?: Phaser.GameObjects.Graphics;

  constructor(private notify: (s: State, near: number) => void) { super("home"); }

  preload() {
    for (const [k, v] of Object.entries(ASSETS)) if (k === "window" || k === "emote_heart" || k in CATALOG || v.category === "characters" || v.category === "backgrounds") {
        this.load.image(k, v.path);
        if (k in CATALOG) for (const x of variantsOf(k)) if (x.id) this.load.image(textureOf(k, x.id), `/assets/furniture/${textureOf(k, x.id)}.png`);
      }
    for (const v of ["front", "side", "back"]) for (let i = 0; i < 8; i++) this.load.image(`alex_walk_${v}${i}`, `/assets/characters/alex_walk_${v}${i}.png`);
  }

  create() {
    this.selected = 0;
    try {
      // kunci lama tidak ditimpa, jadi tetap menjadi cadangan
      const saved = [KEY, ...OLD_KEYS].map(k => localStorage.getItem(k)).find(Boolean);
      const s = JSON.parse(saved ?? "null");
      if (Array.isArray(s?.items) && s.look) {
        this.state = migrate<State>(s);
        this.state.items = this.state.items.filter(i => i.type in CATALOG);
      }
    } catch {}
    this.add.rectangle(400, 300, 3000, 3000, 0xa9c5a0).setDepth(-2);
    this.wallLayer = this.add.graphics().setDepth(-1.8);
    this.floorLayer = this.add.graphics().setDepth(-1.7);
    this.paint("wall", this.state.look.wallId);
    this.paint("floor", this.state.look.floorId);
    this.add.image(400, 200, "window").setScale(2).setDepth(-1.5);
    // Warm, subtle room ambience: group effects so they can be managed together.
    this.ambience = this.add.container(0, 0).setDepth(-1);
    const glow = this.add.graphics();
    glow.fillStyle(0xffd58a, 0.19).fillEllipse(300, 290, 470, 360);
    glow.fillStyle(0xffffff, 0.13).fillEllipse(400, 175, 420, 230);
    glow.fillStyle(0xf6b77c, 0.10).fillEllipse(410, 505, 500, 145);
    // Warm wall trim and subtle ceiling/floor bounce light.
    const trim = this.add.graphics();
    trim.lineStyle(5, 0xfff0d9, 0.28).lineBetween(-450, 390, 1250, 390);
    trim.lineStyle(3, 0xb77d58, 0.12).lineBetween(-450, 398, 1250, 398);
    trim.fillStyle(0xfff4df, 0.08).fillRoundedRect(145, 70, 510, 300, 16);
    this.ambience.add([glow, trim]);
    this.grid = this.add.graphics().setDepth(0.5).lineStyle(1, 0x9a7058, 0.22);
    for (let x = -400; x <= 1200; x += 20) this.grid.lineBetween(x, 400, x, 540);
    for (let y = 400; y <= 540; y += 20) this.grid.lineBetween(-400, y, 1200, y);
    this.drawHero(400, 520);
    // Small floating dust motes make the room feel lived-in without obscuring gameplay.
    for (let i = 0; i < 9; i++) {
      const mote = this.add.circle(185 + ((i * 67) % 430), 155 + ((i * 43) % 300), 1.5 + (i % 2), 0xfff4d6, 0.28).setDepth(-0.5);
      this.tweens.add({ targets: mote, y: mote.y - 12 - (i % 4) * 5, alpha: 0.08, duration: 2400 + i * 170, yoyo: true, repeat: -1, delay: i * 190 });
    }
    const cam = this.cameras.main;
    const fit = () => { const { width: w, height: h } = this.scale; const land = w > h; cam.setZoom(land ? Math.min(w / 800, h / 570) : Math.min(w / 560, h / 640)).centerOn(400, land ? 320 : 300); };
    fit();
    this.scale.on("resize", fit);
    this.events.once("destroy", () => this.scale.off("resize", fit));
    // geser latar untuk melihat bagian ruangan lain saat mendekorasi
    this.input.on("pointermove", (p: Phaser.Input.Pointer, over: unknown[]) => {
      if (!this.mode.decor || !p.isDown || over.length) return;
      cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
      cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
    });
    this.setMode(this.mode);
    this.emit();
  }

  private emit() { this.state.selectedId = this.selected; this.notify(structuredClone(this.state), this.near); }
  private save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch {}
    this.emit();
  }
  private commit(change: (s: State) => void) {
    this.past = [...this.past.slice(-49), JSON.stringify(this.state)];
    this.future = [];
    change(this.state);
    if (reward(this.state)) this.cheer();
    this.save();
    this.draw();
  }

  setMode(mode: Mode) {
    this.mode = mode;
    if (!this.hero) return;
    if (!mode.decor) { this.selected = 0; this.cameras.main.centerOn(400, this.scale.width > this.scale.height ? 320 : 300); }
    this.move = { x: 0, y: 0 };
    this.grid.setVisible(mode.decor && mode.grid);
    this.draw();
  }

  private draw() {
    this.boxes.forEach(b => b.destroy());
    this.boxes = this.state.items.map(item => {
      const art = this.add.image(0, 0, textureOf(item.type, item.v)).setName("art");
      if (item.tint !== undefined) art.setTint(item.tint);
      const { width: w, height: h } = art;
      const shadow = this.add.ellipse(0, h * 0.34, w * 0.82, Math.max(9, h * 0.2), 0x49352b, 0.16);
      const box = this.add.container(item.x, item.y, [shadow, art]).setData("itemId", item.id).setSize(w, h).setScale(item.s).setAngle(item.a)
        .setDepth(item.type === "rug_pink" ? 0.6 : item.y + (h * item.s) / 2);
      if (item.id === this.selected && this.mode.decor) {
        const outline = this.add.graphics().lineStyle(2, 0xd96b88, 0.95).strokeRoundedRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14, 10);
        box.add(outline);
      }
      if (!this.mode.decor) return box;
      box.setInteractive({ draggable: this.mode.tool === "move" });
      let moved = false;
      box.on("pointerdown", () => {
        this.selected = item.id;
        this.emit();
        this.time.delayedCall(0, () => this.draw());
      });
      box.on("drag", (_: unknown, x: number, y: number) => {
        const snap = (v: number) => (this.mode.snap ? Math.round(v / 20) * 20 : v);
        moved = true;
        box.setPosition(clamp(snap(x), -410, 1210), clamp(snap(y), 100, 540));
      });
      box.on("pointerup", () => this.time.delayedCall(0, () => {
        if (moved) this.commit(s => Object.assign(s.items.find(i => i.id === item.id)!, { x: box.x, y: box.y }));
        else this.draw();
      }));
      return box;
    });
  }

  private drawHero(x: number, y: number) {
    this.hero?.destroy();
    const { look } = this.state;
    const body = this.add.image(0, 0, `${look.char}_front`).setOrigin(0.5, 1);
    // sprite Alex dirender 3x dari model 3D; kakinya 10 px di atas tepi bawah
    if (look.char === "alex") body.setOrigin(0.5, 385 / 395).setScale(130 / 375);
    const name = this.add.text(0, -body.displayHeight - 8, look.name, { fontSize: "18px", color: "#5b3f30", backgroundColor: "#FFF4E6", padding: { x: 6, y: 2 } }).setOrigin(0.5);
    this.hero = this.add.container(x, y, [body, name]).setDepth(y);
  }

  setLook(look: State["look"]) {
    if (!this.hero) return;
    this.state.look = look;
    this.save();
    this.drawHero(this.hero.x, this.hero.y);
  }

  place(type: Type) {
    const owned = this.state.inv[type] ?? 0;
    const cost = owned ? 0 : CATALOG[type].price;
    if (!this.hero || this.state.coins < cost) return;
    const id = Math.max(0, ...this.state.items.map(i => i.id)) + 1;
    this.selected = id;
    this.commit(s => {
      s.coins -= cost;
      if (owned) s.inv[type] = owned - 1;
      s.items.push({ id, type, x: 400, y: 450, a: 0, s: 1 });
    });
    const placed = this.boxes.find(b => b.getData("itemId") === id);
    if (placed) this.tweens.add({ targets: placed, scale: 1.08, duration: 130, yoyo: true, ease: "Back.Out" });
  }

  edit(action: "rotate" | "resize" | "delete") {
    const id = this.selected;
    if (!this.state.items.some(i => i.id === id)) return;
    this.commit(s => {
      const item = s.items.find(i => i.id === id)!;
      if (action === "rotate") item.a = (item.a + 15) % 360;
      else if (action === "resize") item.s = item.s >= 1.4 ? 0.8 : item.s + 0.2;
      else {
        s.items = s.items.filter(i => i.id !== id);
        s.inv[item.type] = (s.inv[item.type] ?? 0) + 1;
      }
    });
  }

  getSelectedItem() { return this.state.items.find(item => item.id === this.selected) ?? null; }

  private paint(kind: "wall" | "floor", id: string) {
    const list = kind === "wall" ? WALLS : FLOORS;
    const look = list.find(x => x.id === id) ?? list[0];
    const g = (kind === "wall" ? this.wallLayer : this.floorLayer)!;
    const c = (hex: string) => parseInt(hex.slice(1), 16);
    const [top, h] = kind === "wall" ? [30, 368] : [398, 262];
    const tint = kind === "wall" ? this.state.look.wallTint : this.state.look.floorTint;
    g.clear().fillStyle(tint ?? c(look.color)).fillRect(-450, top, 1700, h);
    g.fillStyle(c(look.accent)).lineStyle(2, c(look.accent));
    if (look.pattern === "stripe") for (let x = -440; x < 1250; x += 36) g.fillRect(x, top, 10, h);
    if (look.pattern === "dot") for (let y = top + 20; y < top + h; y += 36) for (let x = -430; x < 1250; x += 36) g.fillCircle(x, y, 4);
    if (look.pattern === "panel") { g.fillRect(-450, 290, 1700, 108); for (let x = -430; x < 1170; x += 90) g.lineStyle(3, c(look.color)).strokeRect(x, 305, 70, 78); }
    if (look.pattern === "plank") for (let y = top, n = 0; y < top + h; y += 30, n++) { g.lineBetween(-450, y, 1250, y); for (let x = -410 + (n % 2) * 70; x < 1250; x += 140) g.lineBetween(x, y, x, y + 30); }
    if (look.pattern === "tile") for (let y = 0; y < 6; y++) for (let x = 0; x < 38; x++) if ((x + y) % 2) g.fillRect(-450 + x * 45, top + y * 45, Math.min(45, 1700 - x * 45), 45);
    if (look.pattern === "marble") for (let i = 0; i < 44; i++) g.lineBetween(-440 + (i * 197) % 1620, top + (i * 41) % 130, -390 + (i * 197) % 1620, top + 30 + (i * 41) % 130);
    g.fillStyle(0xfffaf1).fillRect(-450, 392, 1700, 8);
  }

  private cheer() {
    if (!this.hero) return;
    const heart = this.add.image(this.hero.x, this.hero.y - 180, "emote_heart").setDepth(900);
    this.tweens.add({ targets: heart, y: heart.y - 40, alpha: 0, duration: 1500, onComplete: () => heart.destroy() });
  }

  preview(kind: Kind, id: string) {
    if (kind !== "item") return this.paint(kind, id);
    const item = this.state.items.find(i => i.id === this.selected);
    const art = this.boxes.find(b => b.getData("itemId") === this.selected)?.getByName("art") as Phaser.GameObjects.Image | undefined;
    if (item) art?.setTexture(textureOf(item.type, id)).clearTint();
  }

  setSurfaceTint(kind: "wall" | "floor", tint?: number) {
    this.commit(s => {
      if (kind === "wall") s.look.wallTint = tint;
      else s.look.floorTint = tint;
      this.paint(kind, kind === "wall" ? s.look.wallId : s.look.floorId);
    });
  }

  previewTint(tint: number) {
    const item = this.state.items.find(i => i.id === this.selected);
    const art = this.boxes.find(b => b.getData("itemId") === this.selected)?.getByName("art") as Phaser.GameObjects.Image | undefined;
    if (item) art?.setTint(tint);
  }

  buyTint(tint: number) {
    if (!this.state.items.some(i => i.id === this.selected)) return false;
    this.commit(s => {
      const item = s.items.find(i => i.id === this.selected);
      if (item) item.tint = tint;
    });
    return true;
  }

  cancelPreview() {
    if (!this.wallLayer?.active) return;
    this.paint("wall", this.state.look.wallId);
    this.paint("floor", this.state.look.floorId);
    this.draw();
  }

  buy(kind: Kind, id: string) {
    this.state.selectedId = this.selected;
    const o = offer(this.state, kind, id);
    if (!o || o.current || !o.affordable) return false;
    this.commit(s => {
      applyDesign(s, kind, id);
      if (kind === "item") delete s.items.find(i => i.id === this.selected)!.tint;
    });
    this.cancelPreview();
    return true;
  }

  history(redo: boolean) {
    const [from, to] = redo ? [this.future, this.past] : [this.past, this.future];
    const snap = from.pop();
    if (!snap) return;
    to.push(JSON.stringify(this.state));
    const old: State = JSON.parse(snap);
    this.state = { ...old, look: { ...old.look, name: this.state.look.name, char: this.state.look.char } };
    this.save();
    this.cancelPreview();
  }

  sit() {
    const seat = this.state.items.find(i => i.id === this.near);
    if (!seat || !this.hero) return;
    this.move = { x: 0, y: 0 };
    this.tweens.add({ targets: this.hero, x: seat.x, y: seat.y + 48, duration: 420, ease: "Sine.Out", onComplete: () => {
      const body = this.hero?.list[0] as Phaser.GameObjects.Image | undefined;
      if (body) body.setTexture(`${this.state.look.char}_front`).setScale(this.state.look.char === "alex" ? 130 / 375 : 1).setAngle(0);
    }});
  }

  /** Alas furnitur yang berisi titik kaki (x, y). Karpet dan hiasan dinding bisa dilewati. */
  private obstacles(x: number, y: number) {
    const passable = ["rug_pink", "wall_clock", "photo_frames", "wall_shelves", "window", "curtain_pink", "cushion", "pet_bed"];
    return this.state.items.filter(i => {
      if (passable.includes(i.type)) return false;
      const art = this.textures.get(i.type).getSourceImage();
      const h = art.height * i.s;
      const bottom = i.y + h / 2;
      return Math.abs(x - i.x) < art.width * i.s * 0.4 + 14 && y > bottom - Math.min(40, h * 0.35) && y < bottom + 4;
    }).map(i => i.id);
  }

  update(_: number, delta: number) {
    const h = this.hero;
    if (!h || this.mode.decor) return;
    const { x, y } = this.move;
    if (x || y) {
      const step = (0.22 * delta) / Math.max(1, Math.hypot(x, y));
      // cek tiap sumbu terpisah agar karakter bisa meluncur di sisi furnitur;
      // furnitur yang sudah ditempati (mis. setelah duduk) tetap bisa ditinggalkan
      const inside = this.obstacles(h.x, h.y);
      const free = (px: number, py: number) => this.obstacles(px, py).every(id => inside.includes(id));
      const nx = clamp(h.x + x * step, -400, 1200);
      if (free(nx, h.y)) h.x = nx;
      const ny = clamp(h.y + y * step, 410, 545);
      if (free(h.x, ny)) h.y = ny;
      h.setDepth(h.y).setAngle(this.state.look.char === "alex" ? 0 : Math.sin(this.time.now / 80) * 4);
      // pakai pose arah dari atlas; tidak ada frame jalan tambahan
      const view = Math.abs(x) > Math.abs(y) ? "side" : y < 0 ? "back" : "front";
      const frame = Math.floor(this.time.now / (1033 / 8)) % 8;
      const who = this.state.look.char;
      this.facing = view;
      (h.list[0] as Phaser.GameObjects.Image).setTexture(who === "alex" ? `alex_walk_${view}${frame}` : `${who}_${view}`).setFlipX(view === "side" && x < 0);
    } else {
      h.setAngle(0);
      (h.list[0] as Phaser.GameObjects.Image).setTexture(`${this.state.look.char}_${this.facing}`);
    }
    const near = this.state.items.find(i => (i.type === "sofa" || i.type === "armchair") && Math.hypot(i.x - h.x, i.y - (h.y - 50)) < 110)?.id ?? 0;
    if (near !== this.near) { this.near = near; this.emit(); }
  }
}