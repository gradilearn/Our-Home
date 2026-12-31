# varian warna/finishing: hanya piksel bahan yang diwarnai ulang; garis tepi tetap
import cv2, numpy as np
FABRIC = "sofa armchair rug_pink bed_blue curtain_pink cushion pet_bed".split()
WOOD = "coffee_table tv_stand bookshelf side_table dining_set nightstand_lamp wardrobe dresser vanity drawer_chest desk wall_shelves photo_frames kitchen_counter".split()
SETS = {"fabric": {"blue": (222,170,130), "sage": (150,195,165)}, "wood": {"white": (238,244,250), "walnut": (62,92,140)}}
for kind, names in (("fabric", FABRIC), ("wood", WOOD)):
    for n in names:
        im = cv2.imread(f"public/assets/furniture/{n}.png", -1)
        hsv = cv2.cvtColor(im[:,:,:3], cv2.COLOR_BGR2HSV).astype(int)
        h, s, v = hsv[:,:,0], hsv[:,:,1], hsv[:,:,2]
        wood = (h >= 6) & (h <= 24) & (s > 100) & (v > 90)
        m = wood if kind == "wood" else (v > 130) & ~wood & (im[:,:,3] > 0)
        lum = cv2.cvtColor(im[:,:,:3], cv2.COLOR_BGR2GRAY).astype(float)
        for vid, bgr in SETS[kind].items():
            out = im.copy()
            out[m, :3] = np.clip(np.array(bgr) * (lum[m][:, None] / max(np.median(lum[m]), 1)), 0, 255)
            cv2.imwrite(f"public/assets/furniture/{n}__{vid}.png", out)
    print(kind, len(names))
