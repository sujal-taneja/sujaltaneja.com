import json, math, struct, sys, re
SRC = sys.argv[1]; OUT = sys.argv[2]
TW = math.radians(-22)  # undo the top-layer twist
c, s = math.cos(TW), math.sin(TW)
V, N = [], []
groups = {}; order = []; cur = None; mat = None
for line in open(SRC):
    if line.startswith('v '): V.append(tuple(map(float, line.split()[1:4])))
    elif line.startswith('vn '): N.append(tuple(map(float, line.split()[1:4])))
    elif line.startswith('g '):
        cur = line[2:].strip()
        if cur not in groups: groups[cur] = []; order.append(cur)
    elif line.startswith('usemtl '): mat = line.split()[1]
    elif line.startswith('f '):
        idx = []
        for t in line.split()[1:]:
            p = t.split('/'); idx.append((int(p[0]) - 1, int(p[2]) - 1 if len(p) > 2 and p[2] else -1))
        for i in range(1, len(idx) - 1):
            groups[cur].append((mat, idx[0], idx[i], idx[i + 1]))
MATS = ['cube_body', 'sticker_U', 'sticker_D', 'sticker_F', 'sticker_B', 'sticker_R', 'sticker_L']
cub = {}
for g in order:
    m = re.match(r'(?:cubie|sticker [UDFBRL]) (-?\d) (-?\d) (-?\d)', g)
    key = tuple(map(int, m.groups()))
    cub.setdefault(key, []).extend(groups[g])
SC = 32767 / 3.0
header = {'scale': 1 / SC, 'mats': MATS, 'cubies': []}
blob = bytearray()
def rot(p, z):
    if z != 1: return p
    x, y, zz = p; return (x * c - y * s, x * s + y * c, zz)
for key, tris in sorted(cub.items()):
    tris.sort(key=lambda t: MATS.index(t[0]))
    vmap = {}; pos = []; nrm = []; ind = []; grp = []
    for t in tris:
        mi = MATS.index(t[0])
        if not grp or grp[-1][2] != mi: grp.append([len(ind), 0, mi])
        for (vi, ni) in t[1:]:
            k = (vi, ni)
            if k not in vmap:
                vmap[k] = len(pos)
                pos.append(rot(V[vi], key[2])); nrm.append(rot(N[ni], key[2]) if ni >= 0 else (0, 0, 1))
            ind.append(vmap[k])
        grp[-1][1] += 3
    po = len(blob); blob += struct.pack(f'<{len(pos)*3}h', *[max(-32767, min(32767, round(v * SC))) for p in pos for v in p])
    while len(blob) % 4: blob += b'\0'
    no = len(blob); blob += struct.pack(f'<{len(nrm)*3}b', *[max(-127, min(127, round(v * 127))) for n in nrm for v in n])
    while len(blob) % 4: blob += b'\0'
    io = len(blob); blob += struct.pack(f'<{len(ind)}H', *ind)
    while len(blob) % 4: blob += b'\0'
    header['cubies'].append({'at': list(key), 'v': len(pos), 'i': len(ind), 'po': po, 'no': no, 'io': io, 'g': grp})
hj = json.dumps(header, separators=(',', ':')).encode()
while len(hj) % 4: hj += b' '
open(OUT, 'wb').write(b'CUBE' + struct.pack('<I', len(hj)) + hj + blob)
print(len(header['cubies']), sum(c['v'] for c in header['cubies']), sum(c['i'] for c in header['cubies']) // 3, len(blob) + len(hj))
