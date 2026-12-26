"""인물 5명, 경기장, 키캡을 만들어 public/models/*.glb 로 저장한다.  실행: npm run model
인물의 정면은 -Y(게임에서는 +Z). 팔다리는 관절 원점에서 -Z 방향으로 뻗는다."""
import bpy, json, math
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "models"
OUT.mkdir(parents=True, exist_ok=True)
CH = json.loads((ROOT / "src" / "chars.json").read_text(encoding="utf-8"))
mats = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats.clear()


def mat(hexc, rough=0.6, metal=0.0, emit=0.0):
    k = (hexc, rough, metal, emit)
    if k in mats:
        return mats[k]
    c = [int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    m = bpy.data.materials.new(f"m{hexc[1:]}_{len(mats)}")
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*c, 1)
        b.inputs["Emission Strength"].default_value = emit
    mats[k] = m
    return m


def mesh(name, verts, faces, m, sub=1, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if sub:
        o.modifiers.new("s", "SUBSURF").levels = sub
    return o


def loft(rings, m, seg=14, sub=1, name="p"):
    """rings: (z, rx, ry[, cx, cy, power]) 아래에서 위로. power가 크면 각진 모양."""
    v, f = [], []
    for r in rings:
        z, rx, ry, cx, cy, p = (*r, *(0, 0, 2)[len(r) - 3:])
        for i in range(seg):
            a = 2 * math.pi * i / seg
            c, s = math.cos(a), math.sin(a)
            v.append((cx + rx * math.copysign(abs(c) ** (2 / p), c), cy + ry * math.copysign(abs(s) ** (2 / p), s), z))
    for j in range(len(rings) - 1):
        for i in range(seg):
            k = (i + 1) % seg
            f.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    f += [tuple(reversed(range(seg))), tuple(range((len(rings) - 1) * seg, len(rings) * seg))]
    return mesh(name, v, f, m, sub)


def ball(loc, r, m, seg=16):
    r = (r, r, r) if isinstance(r, (int, float)) else r
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg * 5 // 8, location=loc)
    o = bpy.context.object
    o.scale = r
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return o


def box(loc, size, m, bevel=0.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments = bevel, 2
    return o


def cyl(a, b, r, m, seg=12, r2=None):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=(b - a).length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(b - a)
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth_by_angle()
    return o


def torus(loc, R, r, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(location=loc, rotation=rot, major_radius=R, minor_radius=r, major_segments=20, minor_segments=8)
    o = bpy.context.object
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return o


def join(name, objs, origin=(0, 0, 0)):
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    for o in objs:  # 모디파이어를 확정한 뒤 합친다
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        o.modifiers.clear()
        o.data = me
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    bpy.context.scene.cursor.location = origin
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.name = o.data.name = name
    return o


def save(name):
    bpy.ops.export_scene.gltf(filepath=str(OUT / f"{name}.glb"), export_format="GLB", export_apply=True)
    print("EXPORTED", name, (OUT / f"{name}.glb").stat().st_size // 1024, "KB")


def character(key, c):
    reset()
    w, bl = c["bulk"], c["belly"]
    skin, top, pants = mat(c["skin"], 0.55), mat(c["top"], 0.8), mat(c["pants"], 0.45 if key == "hero" else 0.8)
    glove, shoe = mat(c["glove"], 0.28), mat(c["shoe"], 0.5)
    white, black, bot = mat("#ffffff", 0.35), mat("#101014", 0.4), key == "bot"
    P = 5 if bot else 2.4
    sh = c["shoulder"]
    # 몸통: 원점은 골반
    t = [loft([(-0.1, .13 * w, .1 * w, 0, 0, P), (0, .155 * w, .115 * w, 0, -bl * .3, P), (.12, .145 * w + bl * .45, .11 * w + bl * .6, 0, -bl * .6, P),
               (.28, .165 * w + bl * .3, .12 * w + bl * .4, 0, -bl * .35, P), (.42, sh * .92, .13 * w, 0, 0, P), (.52, sh * .8, .1 * w, 0, 0, P), (.58, .07 * w, .065 * w)], top, 18)]
    t.append(loft([(.54, .06 * w, .06 * w), (.68, .055 * w, .055 * w)], skin))
    waist = loft([(-.13, .15 * w, .12 * w, 0, 0, P), (.0, .165 * w, .125 * w, 0, -bl * .3, P), (.05, .16 * w + bl * .22, .12 * w + bl * .3, 0, -bl * .45, P)], pants, 18)
    t.append(waist)
    if key == "hero":
        t += [loft([(.02, .2, .152), (.05, .204, .156), (.09, .196, .15)], white, 18)]
        t += [torus((0, -.02, .53), .1, .008, mat("#f2c744", .3, 1), (.35, 0, 0)), box((0, -.17, .4), (.12, .03, .12), mat("#e02430", .4), .02), box((0, -.186, .4), (.075, .02, .075), white, .012)]
    if key == "egg":
        t += [torus((0, .0, .57), .1, .04, top), loft([(.35, .1, .05, 0, .12), (.5, .13, .07, 0, .12), (.6, .08, .05, 0, .1)], top), box((0, -.125, .16), (.2, .04, .1), mat("#6b7480", .85), .02)]
    if key == "boss":
        tie = mat("#c8242c", .5)
        t += [box((0, -.15, .5), (.065, .05, .055), tie), box((0, -.245, .37), (.075, .03, .22), tie, .01, (-.72, 0, 0)), box((0, -.35, .2), (.1, .03, .2), tie, .01, (-.42, 0, 0))]
        t += [torus((0, -.05, .02), .2, .018, black), box((0, -.27, .02), (.07, .02, .05), mat("#e0b040", .25, 1), .006), box((.13, -.2, .4), (.09, .015, .05), mat("#3a6fd0"), .005, (-.35, 0, .3))]
    if key == "spoiler":
        coat = mat("#7a3ab8", .5)
        t += [loft([(-.42, .24, .19), (-.2, .19, .15), (.0, .14, .11)], coat, 18), torus((0, 0, .02), .125, .02, mat("#f2c744", .3, 1)), loft([(.5, .09, .08), (.62, .15, .13)], coat)]
    if bot:
        t += [box((0, -.17, .32), (.3, .05, .2), mat("#33383e", .5), .02)] + [ball((x, -.2, .36), .025, mat(h, .3, 0, 3), 10) for x, h in ((-.09, "#ff4030"), (0, "#ffc030"), (.09, "#40e060"))]
        t += [box((0, -.195, .27), (.2, .015, .025), black, .004), cyl((.2, .17, .3), (.2, .17, .75), .012, black), ball((.2, .17, .76), .03, mat("#ff4030", .3, 0, 4), 10)]
    join("torso", t)
    # 머리: 원점은 목. 크게 만들어 표정이 잘 보이게 한다
    face = []
    if key == "egg":
        h = [loft([(-.02, .07, .07), (.03, .16, .15), (.14, .215, .2), (.27, .2, .185), (.39, .135, .125), (.46, .05, .05)], skin, 18)]
        eye, ey, ez, er = black, -.195, .22, (.028, .02, .042)
    elif bot:
        h = [box((0, .02, .2), (.46, .36, .38), mat("#d8c9a4", .6), .04), box((0, -.165, .21), (.39, .03, .3), black, .02), box((0, -.18, .2), (.34, .015, .25), mat("#06351a", .3, 0, .6), .01), cyl((0, 0, -.05), (0, 0, .05), .07, mat("#4d545c", .4, .8))]
        eye, ey, ez, er = mat("#40ff80", .4, 0, 4), -.195, .24, (.045, .012, .05)
    else:
        lw = 1.1 if key == "boss" else (.9 if key == "spoiler" else 1)
        h = [loft([(-.02, .08, .08), (.03, .13 * lw, .13), (.12, .175 * lw, .165), (.24, .185 * lw, .18), (.34, .15 * lw, .15), (.4, .06, .06)], skin, 18), ball((0, -.185, .17), (.028, .035, .03), skin, 12)]
        h += [ball((s * .18 * lw, .0, .19), (.025, .04, .05), skin, 10) for s in (-1, 1)]
        eye, ey, ez, er = white, -.15, .225, (.042, .03, .05)
    if key == "hero":
        hair = mat("#17120f", .55)
        h += [loft([(.24, .195, .18, 0, .03), (.33, .19, .18, 0, .02), (.42, .12, .12, 0, .01), (.45, .03, .03)], hair)]
        for i in range(11):
            a = i * 2.4
            h.append(cyl((.12 * math.cos(a), .02 + .11 * math.sin(a), .36), (.21 * math.cos(a), .02 + .2 * math.sin(a) + .02, .44 + .03 * (i % 3)), .06, hair, 7, .002))
        red = mat("#e02430", .5)
        h += [loft([(.27, .2, .195), (.32, .2, .195)], red, 18, 1), box((.05, .24, .27), (.05, .16, .02), red, .006, (-.7, 0, .3)), box((-.03, .24, .25), (.05, .18, .02), red, .006, (-.9, 0, -.2))]
    if key == "boss":
        hair = mat("#4a443e", .7)
        h += [ball((s * .185, .05, .2), (.04, .11, .075), hair, 12) for s in (-1, 1)] + [torus((s * .072, -.175, .22), .058, .009, black, (math.pi / 2, 0, 0)) for s in (-1, 1)]
        h += [cyl((-.02, -.185, .22), (.02, -.185, .22), .007, black), box((0, -.185, .125), (.13, .03, .03), hair, .012)]
        h += [cyl((x, -.03, .385), (x * 1.6, -.12, .41), .005, hair, 6) for x in (-.05, 0, .05)]
    if key == "spoiler":
        hair = mat("#30104a", .4)
        h += [loft([(-.32, .15, .05, 0, .13), (-.1, .2, .1, 0, .1), (.15, .2, .15, 0, .07), (.33, .185, .17, 0, .03), (.42, .09, .09)], hair, 18)]
        pop, rd = mat("#f6f1e4", .7), mat("#d8202c", .5)
        for i in range(12):
            a = i * math.pi / 6
            h.append(cyl((.12 * math.cos(a), .12 * math.sin(a), .38), (.17 * math.cos(a), .17 * math.sin(a), .62), .034, rd if i % 2 else pop, 6, .046))
        h += [ball((.11 * math.cos(i * 2.4) * (i % 3) / 1.6, .11 * math.sin(i * 2.4) * (i % 3) / 1.6, .62 + .035 * (i % 2)), .05, mat("#ffe6a0", .8), 8) for i in range(13)]
        h += [box((0, -.2, .17), (.32, .02, .02), black, .004)]
    head = join("head", h)
    for s, n in ((1, "eyeL"), (-1, "eyeR")):
        x = s * (.085 if bot else .072)
        e = [ball((x, ey, ez), er, eye, 14)]
        if eye == white:
            e.append(ball((x - s * .008, ey - .026, ez - .003), (.02, .012, .026), black, 10))
        if key == "spoiler":
            e = [ball((x, -.175, .225), (.068, .02, .055), black, 14)]
        face.append(join(n, e, (x, ey, ez)))
        by = ez + er[2] + .03
        if not bot:
            face.append(join("brow" + n[-1], [box((x, ey - .02, by), (.09, .025, .02), mat("#17120f" if key != "boss" else "#4a443e"), .008, (0, s * -.3, 0))], (x, ey - .02, by)))
    my = {"egg": -.205, "bot": -.195, "boss": -.165}.get(key, -.16)
    mz = .11 if key != "bot" else .13
    if key == "boss":
        mz = .085
    face.append(join("mouth", [ball((0, my, mz), (.05, .016, .016), mat("#40ff80", .4, 0, 4) if bot else mat("#5a1418", .6), 12)], (0, my, mz)))
    for f in face:
        f.parent = head
    # 팔다리
    arm = {"hero": skin, "spoiler": mat("#7a3ab8", .5)}.get(key, top if key != "bot" else mat("#8c949c", .35, .8))
    leg = {"hero": skin}.get(key, pants)
    for s, n in ((1, "L"), (-1, "R")):
        a = [loft([(-.28, .046 * w, .046 * w), (-.2, .056 * w, .056 * w), (-.1, .064 * w, .064 * w), (0, .075 * w, .075 * w), (.05, .055 * w, .055 * w)], arm)]
        join("upperArm" + n, a)
        a = [loft([(-.25, .038 * w, .038 * w), (-.12, .052 * w, .052 * w), (0, .05 * w, .05 * w), (.03, .035 * w, .035 * w)], arm)]
        join("foreArm" + n, a)
        gs = 1.0 if key != "bot" else 1.25
        g = [loft([(-.27 * gs, .05, .05), (-.23 * gs, .1, .095), (-.12 * gs, .125 * gs, .115 * gs, 0, -.01), (-.03, .1 * gs, .09 * gs), (.03, .062, .062)], glove, 16),
             ball((-s * .095 * gs, -.045, -.09), (.045, .05, .075), glove, 12), torus((0, 0, .035), .062, .02, white)]
        join("glove" + n, g)
        th = [loft([(-.43, .058 * w, .06 * w), (-.25, .078 * w, .08 * w), (-.05, .095 * w, .1 * w), (.05, .08 * w, .08 * w)], leg)]
        if key == "hero":
            th += [loft([(-.27, .142, .142), (-.1, .135, .138), (.05, .1, .11)], pants, 16), loft([(-.29, .144, .144), (-.255, .146, .146)], white, 16)]
        join("thigh" + n, th)
        sn = [loft([(-.42, .042 * w, .044 * w), (-.28, .062 * w, .066 * w, 0, .012), (-.1, .066 * w, .068 * w, 0, .008), (.03, .055 * w, .055 * w)], leg)]
        if key == "hero":
            sn.append(loft([(-.42, .055, .055), (-.24, .068, .07, 0, .01)], shoe))
        join("shin" + n, sn)
        ft = [loft([(-.07, .062, .135, 0, -.055, 3), (-.03, .064, .135, 0, -.055, 3), (.0, .058, .1, 0, -.03), (.05, .05, .055)], shoe, 16)]
        join("foot" + n, ft)
    save(key)


def arena():
    reset()
    R, steel, dark = 3.1, mat("#9aa0a8", .3, 1), mat("#15161b", .6)
    join("mat", [box((0, 0, -.06), (7.2, 7.2, .12), mat("#c9ccd2", .85), .02)])
    join("apron", [box((0, 0, -.56), (7.3, 7.3, .9), mat("#14151a", .8), .03), box((0, 0, -.09), (7.32, 7.32, .08), mat("#e02430", .5), .02)])
    posts, rops = [], []
    cols = ["#e02430", "#f2f2f2", "#2a62d8"]
    for i, (x, y) in enumerate(((R, R), (-R, R), (-R, -R), (R, -R))):
        posts += [cyl((x * 1.05, y * 1.05, -1), (x * 1.05, y * 1.05, 1.55), .06, steel), ball((x * 1.05, y * 1.05, 1.57), .08, steel, 12)]
        posts.append(box((x * .985, y * .985, .85), (.2, .2, .95), mat("#e02430" if i % 2 == 0 else "#2a62d8", .4), .05, (0, 0, math.pi / 4)))
    for j, z in enumerate((.48, .88, 1.28)):
        pts = [(R, R), (-R, R), (-R, -R), (R, -R)]
        for i in range(4):
            a, b = pts[i], pts[(i + 1) % 4]
            n = 8
            q = [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, z - .05 * math.sin(math.pi * k / n)) for k in range(n + 1)]
            rops += [cyl(q[k], q[k + 1], .026, mat(cols[j], .45), 8) for k in range(n)]
    join("posts", posts)
    join("ropes", rops)
    st = [box((-4.4, 2.4, -.95 + .16 * k), (.35 + .0 * k, 1.1, .06), steel, .01) for k in range(0)]
    st += [box((4.0 + .3 * k, -2.2, -.2 - .25 * k), (.34, 1.1, .06), dark, .01) for k in range(4)]
    join("stairs", st)
    # 조명 트러스
    T, tr = 3.4, []
    for zz in (5.2, 5.5):
        for i in range(4):
            a = ((T, T), (-T, T), (-T, -T), (T, -T))[i]
            b = ((T, T), (-T, T), (-T, -T), (T, -T))[(i + 1) % 4]
            tr.append(cyl((*a, zz), (*b, zz), .035, steel, 8))
            if zz < 5.4:
                for k in range(8):
                    p = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                    tr.append(cyl((*p(k / 8), 5.2), (*p((k + 1) / 8), 5.5), .018, steel, 6))
    lamp = mat("#fff2dc", .4, 0, 12)
    for x in (-2.4, 0, 2.4):
        for y in (-T, T):
            tr += [cyl((x, y, 5.15), (x, y * .95, 4.85), .16, dark, 14, .22), cyl((x, y * .953, 4.86), (x, y * .948, 4.84), .19, lamp, 14)]
    join("truss", tr)
    save("arena")


def keycap():
    reset()
    a = loft([(-.5, .5, .5, 0, 0, 7), (-.42, .52, .52, 0, 0, 7), (.3, .4, .4, 0, .03, 6), (.42, .37, .37, 0, .03, 5)], mat("#f4f1ea", .5), 24)
    join("keycap", [a])
    save("keycap")


def pong():
    """탁구장: 탁구대, 네트, 바닥 매트, 광고판. 탁구대 길이 방향이 Y(게임에서는 Z)."""
    reset()
    blue, white, steel, dark = mat("#17508c", .42), mat("#f4f4f4", .5), mat("#9aa0a8", .3, 1), mat("#15161b", .5)
    L, W, H = 2.74, 1.525, .76
    t = [box((0, 0, H - .02), (W, L, .04), blue, .006), box((0, 0, H - .06), (W * .94, L * .95, .05), dark, .01)]
    t += [box((s * (W / 2 - .01), 0, H + .001), (.02, L, .003), white, 0) for s in (-1, 1)]
    t += [box((0, s * (L / 2 - .01), H + .001), (W, .02, .003), white, 0) for s in (-1, 1)] + [box((0, 0, H + .001), (.006, L, .003), white, 0)]
    for x in (-.55, .55):
        for y in (-1, 1):
            t += [cyl((x, y * .95, .03), (x, y * .95, H - .06), .028, steel), ball((x, y * .95, .035), .045, dark, 10)]
        t += [cyl((x, -.95, .2), (x, .95, .2), .018, steel), cyl((x, -.95, .2), (x, -.1, H - .07), .014, steel), cyl((x, .95, .2), (x, .1, H - .07), .014, steel)]
    t += [cyl((-.55, y, .28), (.55, y, .28), .016, steel) for y in (-.95, .95)]
    join("table", t)
    n = [box((0, 0, H + .149), (1.83, .012, .014), white, .003)]
    n += [cyl((s * .9, 0, H - .06), (s * .9, 0, H + .16), .012, dark) for s in (-1, 1)] + [box((s * .84, 0, H - .03), (.14, .06, .05), dark, .008) for s in (-1, 1)]
    n += [box((-.9 + .05 * i, 0, H + .072), (.004, .004, .142), dark, 0) for i in range(37)] + [box((0, 0, H + .018 * i), (1.8, .004, .004), dark, 0) for i in range(1, 8)]
    join("net", n)
    join("mat", [box((0, 0, -.06), (7.2, 9.6, .12), mat("#333d4b", .8), .02)] + [box((s * 3.5, 0, .002), (.05, 9.3, .004), white, 0) for s in (-1, 1)] + [box((0, s * 4.65, .002), (7.05, .05, .004), white, 0) for s in (-1, 1)])
    b = []
    for i in range(5):
        for s in (-1, 1):
            b += [box((s * 3.62, -3.84 + 1.92 * i, .36), (.05, 1.84, .72), mat("#1b1d26" if i % 2 else "#23262f", .6), .02), box((s * 3.592, -3.84 + 1.92 * i, .66), (.01, 1.8, .03), mat("#e02430", .5), 0)]
    for i in range(4):
        for s in (-1, 1):
            b += [box((-2.7 + 1.8 * i, s * 4.82, .36), (1.72, .05, .72), mat("#1b1d26" if i % 2 else "#23262f", .6), .02), box((-2.7 + 1.8 * i, s * 4.79, .66), (1.7, .01, .03), mat("#e02430", .5), 0)]
    join("boards", b)
    save("pong")
    reset()
    # 라켓: 원점은 손잡이를 쥔 곳, 면은 +-Y를 보고 -Z 쪽으로 뻗는다
    wood = mat("#c99a5c", .5)
    p = [cyl((0, -.006, -.2), (0, .006, -.2), .105, wood, 28), cyl((0, -.013, -.205), (0, -.006, -.205), .1, mat("#d8202c", .45), 28), cyl((0, .006, -.205), (0, .013, -.205), .1, mat("#15161b", .45), 28)]
    p += [box((0, 0, -.03), (.034, .026, .13), mat("#7a4a22", .5), .01), box((0, 0, -.1), (.06, .014, .05), wood, .006)]
    join("paddle", p)
    save("paddle")


import sys
if "--pong" not in sys.argv:
    for k, c in CH.items():
        character(k, c)
    arena()
    keycap()
pong()
