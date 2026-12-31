# python3 scripts/render_character.py model.glb alex
import sys, json, struct, numpy as np
from PIL import Image
src, who = sys.argv[1], sys.argv[2]
import io
raw = open(src, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]
doc = json.loads(raw[20:20+n]); blob = raw[28+n:]
def acc(i):
    a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]
    dt = {5121:'<u1', 5123:'<u2', 5125:'<u4', 5126:'<f4'}[a['componentType']]
    k = {'SCALAR':1, 'VEC2':2, 'VEC3':3, 'VEC4':4, 'MAT4':16}[a['type']]
    size = np.dtype(dt).itemsize * k; step = v.get('byteStride', size)
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    rows = np.frombuffer(blob, np.uint8, (a['count']-1)*step + size, o)
    out = np.stack([rows[j*step:j*step+size] for j in range(a['count'])]).view(dt)
    return out / {5121:255, 5123:65535}.get(a['componentType'], 1) if a.get('normalized') else out
prim = doc['meshes'][0]['primitives'][0]; at = prim['attributes']
pos, uv, jt, wt = acc(at['POSITION']), acc(at['TEXCOORD_0']), acc(at['JOINTS_0']).astype(int), acc(at['WEIGHTS_0'])
F = acc(prim['indices']).reshape(-1, 3).astype(int)
skin = doc['skins'][0]; ibm = acc(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
nodes = doc['nodes']; parent = {c: i for i, nd in enumerate(nodes) for c in nd.get('children', [])}
def pose(name, time):
    anim = next(a for a in doc['animations'] if a['name'] == name)
    trs = [dict(nd) for nd in nodes]
    for ch in anim['channels']:
        s = anim['samplers'][ch['sampler']]; ts = acc(s['input'])[:, 0]; vs = acc(s['output'])
        i = min(np.searchsorted(ts, time, 'right'), len(ts)-1); j = max(i-1, 0)
        f = 0 if i == j else np.clip((time-ts[j]) / (ts[i]-ts[j]), 0, 1)
        q = vs[i] if ch['target']['path'] != 'rotation' or np.dot(vs[i], vs[j]) >= 0 else -vs[i]
        val = vs[j]*(1-f) + q*f
        trs[ch['target']['node']][ch['target']['path']] = val/np.linalg.norm(val) if ch['target']['path'] == 'rotation' else val
    def world(i):
        nd = trs[i]
        if 'matrix' in nd: M = np.array(nd['matrix']).reshape(4, 4).T
        else:
            x, y, z, w = nd.get('rotation', [0, 0, 0, 1])
            R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
            M = np.eye(4); M[:3, :3] = R * np.array(nd.get('scale', [1, 1, 1])); M[:3, 3] = nd.get('translation', [0, 0, 0])
        return world(parent[i]) @ M if i in parent else M
    J = np.array([world(j) @ ibm[k] for k, j in enumerate(skin['joints'])])
    M = (J[jt] * wt[:, :, None, None]).sum(1)
    P = np.einsum('nij,nj->ni', M, np.c_[pos, np.ones(len(pos))])[:, :3]
    P[:, [0, 2]] -= world(skin['joints'][0])[[0, 2], 3]  # jalan di tempat
    return P
tex_view = doc['bufferViews'][doc['images'][0]['bufferView']]
o = tex_view.get('byteOffset', 0)
tex = np.array(Image.open(io.BytesIO(blob[o:o+tex_view['byteLength']])).convert('RGB'))
th, tw = tex.shape[:2]
S = 1125  # 3x supersampling untuk tinggi akhir 375 px
DUR = lambda n: max(doc['accessors'][s['input']]['max'][0] for a in doc['animations'] if a['name'] == n for s in a['samplers'])
WALK, IDLE = 'human_000089', 'human_000000'
idle = pose(IDLE, 0); TOP, BOT = idle[:, 1].max(), idle[:, 1].min()
k = S / (TOP - BOT); HALF = (TOP - BOT) * .42
def render(V, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    P = V @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T
    # kanvas sama untuk semua frame: kaki selalu di posisi yang sama
    X = (P[:, 0] + HALF) * k; Y = (TOP - P[:, 1]) * k + 30; Z = P[:, 2]
    W, H = int(2*HALF*k), S + 60
    X, Y = np.clip(X, 0, W-2), np.clip(Y, 0, H-2)
    img = np.zeros((H, W, 4), np.uint8); zb = np.full((H, W), -1e9)
    for f in F:
        x, y = X[f], Y[f]
        x0, x1, y0, y1 = int(x.min()), int(x.max()) + 1, int(y.min()), int(y.max()) + 1
        d = (y[1]-y[2])*(x[0]-x[2]) + (x[2]-x[1])*(y[0]-y[2])
        if abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1+1) + .5, np.arange(y0, y1+1) + .5)
        gx, gy = gx[:H-y0, :W-x0], gy[:H-y0, :W-x0]
        u = ((y[1]-y[2])*(gx-x[2]) + (x[2]-x[1])*(gy-y[2])) / d
        v = ((y[2]-y[0])*(gx-x[2]) + (x[0]-x[2])*(gy-y[2])) / d
        w = 1 - u - v
        z = u*Z[f[0]] + v*Z[f[1]] + w*Z[f[2]]
        sub = zb[y0:y0+z.shape[0], x0:x0+z.shape[1]]
        m = (u >= -1e-6) & (v >= -1e-6) & (w >= -1e-6) & (z > sub)
        if not m.any(): continue
        t = u[m, None]*uv[f[0]] + v[m, None]*uv[f[1]] + w[m, None]*uv[f[2]]
        px = tex[(t[:, 1] % 1 * (th-1)).astype(int), (t[:, 0] % 1 * (tw-1)).astype(int)]
        sub[m] = z[m]
        img[y0:y0+z.shape[0], x0:x0+z.shape[1]][m] = np.c_[px, np.full(len(px), 255)]
    out = Image.fromarray(img).convert('RGBa')
    out = out.resize((round(W/3), round(H/3)), Image.LANCZOS).convert('RGBA')
    return out

# -90 = menghadap kanan layar
for name, deg in [('front', 0), ('side', 90), ('back', 180)]:
    render(idle, deg).save(f'public/assets/characters/{who}_{name}.png')
    for i in range(8):
        render(pose(WALK, DUR(WALK) * i / 8), deg).save(f'public/assets/characters/{who}_walk_{name}{i}.png')
prev = Image.new('RGBA', (375*8, 395*3), (200, 0, 200, 255))
for r, name in enumerate(['front', 'side', 'back']):
    for i in range(8):
        prev.alpha_composite(Image.open(f'public/assets/characters/{who}_walk_{name}{i}.png'), (375*i, 395*r))
prev.resize((1500, 593)).save('/tmp/char.png')
