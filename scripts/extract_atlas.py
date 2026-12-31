import cv2, numpy as np, os, shutil
im = cv2.imread('/mnt/user-data/uploads/1798691545508_image.png')
H, W = im.shape[:2]
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
light = ((hsv[:,:,1] < 26) & (hsv[:,:,2] > 214)).astype(np.uint8)
n, lab = cv2.connectedComponents(light, connectivity=4)
bg = np.zeros((H, W), bool)
border = set(np.unique(np.r_[lab[0], lab[-1], lab[:,0], lab[:,-1]]))
grey = (hsv[:,:,2] < 243); white = (hsv[:,:,2] > 250)
for i in range(1, n):
    m = lab == i; s = m.sum()
    # background = touches the border, or an enclosed hole showing both checker tones
    if i in border or (s > 60 and grey[m].mean() > .3 and white[m].mean() > .3): bg |= m
a = cv2.erode(np.where(bg, 0, 255).astype(np.uint8), np.ones((2,2), np.uint8))
a = cv2.GaussianBlur(a, (3,3), 0)
# "row y0 y1 category: name x0 x1, ..."
spec = """8 256 environment: house 6 350
38 217 backgrounds: room_cream 362 545, room_pink 556 736, room_kitchen 747 926, room_bathroom 937 1107, room_garage 1118 1281
24 142 environment: flower_arch 1292 1428
62 122 environment: fence_white 1436 1522
146 198 environment: fence_wood 1298 1420
132 214 environment: swing 1434 1520
210 276 plants: potted_palm 1300 1350
200 278 environment: doghouse 1352 1426
222 320 environment: greenhouse 1424 1530
278 364 furniture: sofa 10 176, armchair 180 253, coffee_table 262 364, tv_stand 370 484, bookshelf 490 560, floor_lamp 570 616, side_table 622 677, rug_pink 680 786, dining_set 788 914, bed_blue 924 1028, nightstand_lamp 1029 1067, wardrobe 1069 1133, dresser 1140 1202, desk 1213 1307
284 362 furniture: wall_shelves 1312 1402
330 368 furniture: photo_frames 1412 1478, wall_clock 1486 1526
372 430 furniture: spice_shelf 10 56
372 504 furniture: kitchen_counter 8 208, fridge 289 350, shower 452 542
420 504 furniture: stove 209 288
372 420 furniture: range_hood 214 288
384 500 furniture: small_appliances 355 448
380 430 furniture: bath_shelf 548 598, towel_bar 682 732, hand_towel 756 790, wall_shelf 806 868
432 506 furniture: sink 546 604, toilet 608 660
430 500 furniture: bathtub 676 802
440 504 furniture: washer 812 870, laundry_basket 872 920, ironing_board 922 992
398 506 furniture: drawer_chest 994 1086, vanity 1216 1280
396 426 furniture: frame_shelf 1106 1198
452 502 furniture: bin_pink 1092 1140, storage_box 1144 1206
382 462 furniture: curtain_pink 1284 1338, curtain_blue 1340 1394, curtain_pink2 1396 1436
386 460 furniture: window 1444 1522
470 522 plants: potted_fern 1286 1334
482 524 plants: bush_small 1342 1388
482 522 furniture: desk_lamp 1398 1428
482 542 furniture: monitor 1436 1518
520 558 furniture: cushion 1220 1284, pet_bed 1288 1350, pet_bowl 1356 1422
530 662 characters: alex_front 12 90, alex_side 98 164, alex_back 170 244, alex_side2 254 322, alex_front2 326 394, alex_front3 406 480, maya_front 490 562, maya_side 568 636, maya_back 648 722, maya_front2 730 800, maya_side2 812 878, maya_happy 884 966, maya_side3 968 1040, maya_sit 1058 1140
572 668 ui: emote_heart 1172 1234, emote_music 1252 1312, emote_exclaim 1328 1388, emote_question 1400 1460, icon_heart 1180 1234, icon_star 1260 1308, icon_drop 1336 1380, icon_anger 1408 1456
660 768 animals: cow 10 172, hen 195 280, rooster 320 414, duck 455 534, duckling 562 622, sheep 632 736, goat 752 862, pig 880 974, dog 986 1102, cat_orange 1126 1220, cat_grey 1250 1368, rabbit 1410 1482
762 890 plants: tree_green 6 112, tree_sakura 112 256, apple_tree 1320 1428, orange_tree 1430 1530
780 862 plants: bush_flower 262 358, bush_pink 362 452, herbs 460 534, flowers_yellow 544 600, sunflower 604 652, tulips 656 716, hydrangea 726 812, crop_tomato 828 920, crop_carrot 924 1016, crop_onion 1020 1114, crop_corn 1118 1208, crop_strawberry 1214 1308
868 1000 environment: pond 6 260, well 276 374, sign 392 462, street_lamp 478 534, bench 538 644, fence_picket 656 750, rocks 756 842, stepping_stones 844 914, mailbox 928 986, scarecrow 996 1064, wheelbarrow 1066 1146, watering_can 1136 1186, rake 1186 1250, shovel 1248 1310
874 918 ui: ui_home 1326 1378, ui_bag 1381 1430, ui_gift 1432 1478, ui_cart 1480 1530
919 962 ui: ui_settings 1326 1378, ui_help 1381 1430, ui_star 1432 1478, ui_coin 1480 1530
964 1008 ui: ui_refresh 1326 1384, ui_confirm_cancel 1402 1528"""
# ikon emote dan ikon kecil berbagi kolom, jadi dipisah per tinggi
fix = {**{k:(574,628) for k in ['emote_heart','emote_music','emote_exclaim','emote_question']}, **{k:(628,668) for k in ['icon_heart','icon_star','icon_drop','icon_anger']}}
shutil.rmtree('public/assets', ignore_errors=True)
rows, sheet, x, y, line = [], np.full((1800,1600,3), (200,0,200), np.uint8), 0, 0, 0
for ln in spec.split('\n'):
    head, items = ln.split(': ')
    y0, y1, cat = head.split()
    for it in items.split(', '):
        name, x0, x1 = it.split()
        t, b = fix.get(name, (int(y0), int(y1))); x0, x1 = int(x0), int(x1)
        al = a[t:b, x0:x1].copy()
        k, l, st, _ = cv2.connectedComponentsWithStats((al > 40).astype(np.uint8))
        for i in range(1, k):  # buang serpihan milik tetangga di tepi kotak
            sx, sy, sw, sh, area = st[i]
            edge = sx == 0 or sy == 0 or sx+sw == al.shape[1] or sy+sh == al.shape[0]
            if area < 70 or (edge and area < st[1:,4].max()*.12): al[l == i] = 0
        ys, xs = np.nonzero(al > 20)
        png = np.dstack([im[t:b, x0:x1], al])[ys.min():ys.max()+1, xs.min():xs.max()+1]
        os.makedirs(f'public/assets/{cat}', exist_ok=True)
        cv2.imwrite(f'public/assets/{cat}/{name}.png', png)
        h, w = png.shape[:2]
        clipped = [s for s, v in zip('LTRB', [xs.min()==0, ys.min()==0, xs.max()==al.shape[1]-1, ys.max()==al.shape[0]-1]) if v]
        rows.append((name, cat, w, h, (png[:,:,3] == 0).mean(), ''.join(clipped)))
        s = min(1, 150/h); q = cv2.resize(png, (int(w*s), int(h*s)))
        if x+q.shape[1] > 1600: x, y, line = 0, y+line+4, 0
        al2 = q[:,:,3:]/255
        sheet[y:y+q.shape[0], x:x+q.shape[1]] = q[:,:,:3]*al2 + sheet[y:y+q.shape[0], x:x+q.shape[1]]*(1-al2)
        x += q.shape[1]+4; line = max(line, q.shape[0])
cv2.imwrite('/tmp/sheet.png', sheet[:y+line])
os.makedirs('src/game', exist_ok=True); os.makedirs('docs', exist_ok=True)
open('src/game/assets.ts','w').write('export type AssetCategory = "backgrounds"|"furniture"|"characters"|"animals"|"plants"|"environment"|"ui";\nexport const ASSETS = {\n' + ''.join(f'  {n}: {{ category: "{c}", path: "/assets/{c}/{n}.png", width: {w}, height: {h} }},\n' for n,c,w,h,*_ in rows) + '} as const satisfies Record<string, { category: AssetCategory; path: string; width: number; height: number }>;\nexport type AssetKey = keyof typeof ASSETS;\n')
missing = """## Masih perlu dibuat
- Frame animasi jalan (atlas hanya berisi pose diam per arah), serta duduk untuk Alex, pelukan, lambaian, pegangan tangan.
- Animasi jalan dan idle hewan.
- Tahap tumbuh tanaman (benih, tunas, tumbuh); yang ada hanya tahap panen.
- Sayur kentang, labu, dan selada tersendiri.
- Latar ruangan resolusi tinggi (yang ada sekitar 180x175 px, buram jika diperbesar), kamar tidur, ruang kerja, gudang, laundry, balkon.
- Latar luar (rumput, jalan setapak), kandang ayam, cuaca, pencahayaan malam, audio.
"""
open('docs/ASSET_REPORT.md','w').write(f'# Laporan aset\n\n{len(rows)} PNG diekstrak. Sumber 1536x1024 tanpa alpha; transparansi dibuat dari motif kotak-kotak.\n\n| Aset | Kategori | Ukuran | Piksel transparan | Menyentuh batas potong |\n|---|---|---|---|---|\n' + ''.join(f'| {n} | {c} | {w}x{h} | {t:.0%} | {e or "-"} |\n' for n,c,w,h,t,e in rows) + '\n' + missing)
print(len(rows), 'opaque:', [r[0] for r in rows if r[4]==0], 'clipped:', len([r for r in rows if r[5]]))
