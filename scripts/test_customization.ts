import assert from "node:assert/strict";
import { applyDesign, migrate, reward } from "../src/game/customization.ts";
const s: any = migrate({ coins: 200, items: [{ id: 1, type: "sofa", x: 5, a: 15, s: 1.2 }], look: { wall: "pink" } });
assert.equal(s.look.wallId, "blush");
s.selectedId = 1;
assert.equal(applyDesign(s, "item", "blue"), true);
assert.deepEqual(s.items[0], { id: 1, type: "sofa", x: 5, a: 15, s: 1.2, v: "blue" });
assert.equal(s.coins, 20);
assert.equal(applyDesign(s, "item", "blue"), false); // tidak ditagih dua kali
assert.equal(applyDesign(s, "floor", "marble"), false); // koin kurang
assert.equal(s.coins, 20);
applyDesign(s, "item", ""); applyDesign(s, "item", "blue");
assert.equal(s.coins, 20); // desain yang sudah dibeli gratis
assert.equal(reward(s), true); assert.equal(reward(s), false); assert.equal(s.coins, 170);
console.log("LOGIKA LULUS");
