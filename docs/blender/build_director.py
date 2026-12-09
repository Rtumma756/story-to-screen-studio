# build_director.py — "Reel", the mechanical director (Story-to-Screen Studio, Phase 2).
#
# An ORIGINAL mechanical character: a director/camera entity that transforms
# between a humanoid director figure and a cinema camera. No copied
# characters, logos, or models — modelled from primitives in this script.
#
# Rig: one armature, flat hierarchy (every part bone is a child of Root,
# so each bone's pose is authored in root space). Meshes are rigid parts
# bone-parented (keep_transform) — a mechanical character has no soft
# skinning. Poses are authored as absolute bone-head locations + delta
# Euler rotations in world/root axes, using the same matrix_basis math
# as the AURI rig (set_bone_pose): location is absolute, rotation is a
# delta in world axes. With roll-0 vertical bones rest_rot is identity,
# so the math is exact.
#
# Clips (3, 30 fps): entrance (1.2s one-shot), idle (4s loop),
# transform (2.4s one-shot, director -> camera; the hero plays it
# forward and in reverse, so one clip covers both directions).
#
# Outputs:
#   docs/blender/director.blend            (rig source)
#   docs/blender/director-raw.glb          (uncompressed export)
#   apps/web/public/hero3d/director.glb    (RAW, the deliverable — 85 KB,
#     under the deploy script's 90 KB per-file guard; the Draco file is
#     only ~18 KB smaller but its decoder (512 KB js + 192 KB wasm)
#     cannot be uploaded by the script at all (128 KB arg limit), so
#     Draco is NOT shipped. The Draco export lands in docs/blender/.)
#   apps/web/public/hero3d/poster-director.jpg / poster-camera.jpg
#   docs/blender/preview-director.jpg / preview-camera.jpg (small checks)
#
# Run inside Blender 4.5.3 LTS:
#   ~/.local/blender/blender-4.5.3-linux-x64/blender --background \
#       --python docs/blender/build_director.py
#
# Blender coords: Z up, character faces +Y. The glTF exporter
# (export_yup=True) maps this to glTF Y-up, character facing -Z, which
# is what a default three.js camera looks at.

import math
import os

import bpy
from mathutils import Euler, Matrix, Vector

FPS = 30
ROOT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ROOT, "..", "..", "apps", "web")
BLEND_PATH = os.path.join(ROOT, "director.blend")
RAW_GLB_PATH = os.path.join(ROOT, "director-raw.glb")
GLB_PATH = os.path.join(WEB, "public", "hero3d", "director.glb")
DRACO_GLB_PATH = os.path.join(ROOT, "director-draco.glb")
POSTER_DIR = os.path.join(WEB, "public", "hero3d")
PREVIEW_DIR = ROOT

# ---------------------------------------------------------------- materials
def make_material(name, color, metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

MAT_DARK = make_material("DirectorDark", (0.075, 0.065, 0.12), metallic=0.65, roughness=0.42)
MAT_IVORY = make_material("DirectorIvory", (0.93, 0.91, 0.87), metallic=0.08, roughness=0.5)
MAT_GOLD = make_material("DirectorGold", (0.83, 0.67, 0.43), metallic=0.9, roughness=0.32)
MAT_LENS = make_material("DirectorLens", (0.02, 0.05, 0.10), metallic=0.25, roughness=0.12,
                         emission=(0.10, 0.30, 0.60), emission_strength=0.5)
MAT_RED = make_material("DirectorRec", (0.75, 0.08, 0.08), metallic=0.1, roughness=0.4,
                        emission=(0.9, 0.05, 0.05), emission_strength=1.2)

# ---------------------------------------------------------------- scene setup
def clean_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for datablocks in (bpy.data.meshes, bpy.data.armatures, bpy.data.actions,
                       bpy.data.cameras, bpy.data.lights):
        for block in list(datablocks):
            if block.users == 0:
                datablocks.remove(block)

clean_scene()
scene = bpy.context.scene
scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = 1 + 4 * FPS  # longest clip (idle)

# ---------------------------------------------------------------- mesh helpers
def add_box(name, loc, size, mat):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    return obj

def add_cyl(name, loc, rot_deg, radius, depth, mat, vertices=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.rotation_euler = Euler((math.radians(rot_deg[0]), math.radians(rot_deg[1]), math.radians(rot_deg[2])), "XYZ")
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    return obj

def add_sphere(name, loc, radius, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    return obj

# Parts: (mesh builder args, bone). All in director pose, Blender coords
# (X right, Y forward, Z up). Character ~2.4 units tall.
PARTS = []
def part(obj, bone):
    PARTS.append((obj, bone))

# Pelvis + torso (Spine carries chest plate, rec dot, shoulder pads)
part(add_box("Pelvis", (0, 0, 1.02), (0.42, 0.28, 0.22), MAT_DARK), "Pelvis")
part(add_box("Torso", (0, 0, 1.45), (0.50, 0.30, 0.60), MAT_DARK), "Spine")
part(add_box("ChestPlate", (0, 0.16, 1.52), (0.38, 0.05, 0.28), MAT_GOLD), "Spine")
part(add_sphere("RecDot", (0.14, 0.17, 1.62), 0.03, MAT_RED), "Spine")
part(add_box("ShoulderPadL", (-0.33, 0, 1.72), (0.16, 0.20, 0.10), MAT_IVORY), "Spine")
part(add_box("ShoulderPadR", (0.33, 0, 1.72), (0.16, 0.20, 0.10), MAT_IVORY), "Spine")
# Head: lens housing + lens + antenna (lens faces +Y)
part(add_box("Head", (0, 0, 1.95), (0.36, 0.34, 0.34), MAT_DARK), "Head")
part(add_cyl("LensRing", (0, 0.19, 1.95), (90, 0, 0), 0.15, 0.06, MAT_GOLD, vertices=32), "Head")
part(add_cyl("LensGlass", (0, 0.20, 1.95), (90, 0, 0), 0.12, 0.08, MAT_LENS, vertices=32), "Head")
part(add_cyl("LensCore", (0, 0.24, 1.95), (90, 0, 0), 0.05, 0.02, MAT_LENS, vertices=24), "Head")
part(add_cyl("Antenna", (0.13, 0, 2.24), (0, 0, 0), 0.012, 0.28, MAT_GOLD, vertices=8), "Head")
part(add_sphere("AntennaTip", (0.13, 0, 2.39), 0.03, MAT_GOLD), "Head")
# Arms: upper arm on Arm bone, forearm + clapper hand on Forearm bone
for side, sx in (("L", -1), ("R", 1)):
    part(add_cyl(f"UpperArm{side}", (0.33 * sx, 0, 1.45), (0, 0, 0), 0.06, 0.42, MAT_DARK), f"Arm{side}")
    part(add_cyl(f"Forearm{side}", (0.33 * sx, 0, 1.05), (0, 0, 0), 0.05, 0.38, MAT_IVORY), f"Forearm{side}")
    part(add_box(f"Hand{side}", (0.33 * sx, 0, 0.82), (0.13, 0.06, 0.18), MAT_GOLD), f"Forearm{side}")
# Legs: thigh on Thigh bone, shin + foot on Shin bone
for side, sx in (("L", -1), ("R", 1)):
    part(add_cyl(f"Thigh{side}", (0.14 * sx, 0, 0.78), (0, 0, 0), 0.07, 0.45, MAT_DARK), f"Thigh{side}")
    part(add_cyl(f"Shin{side}", (0.14 * sx, 0, 0.35), (0, 0, 0), 0.06, 0.42, MAT_IVORY), f"Shin{side}")
    part(add_box(f"Foot{side}", (0.14 * sx, 0.06, 0.05), (0.16, 0.30, 0.09), MAT_GOLD), f"Shin{side}")

# ---------------------------------------------------------------- armature
# Flat hierarchy: every part bone is a child of Root, so poses are authored
# in root space and the Root spin/bob/hop composes rigidly. All bones are
# vertical (head at pivot, tail +Z 0.15) with roll 0, so rest_rot is identity.
BONE_HEADS = {
    "Root": (0, 0, 0),
    "Pelvis": (0, 0, 1.02),
    "Spine": (0, 0, 1.45),
    "Head": (0, 0, 1.95),
    "ArmL": (-0.33, 0, 1.68), "ForearmL": (-0.33, 0, 1.24),
    "ArmR": (0.33, 0, 1.68), "ForearmR": (0.33, 0, 1.24),
    "ThighL": (-0.14, 0, 1.00), "ShinL": (-0.14, 0, 0.55),
    "ThighR": (0.14, 0, 1.00), "ShinR": (0.14, 0, 0.55),
}

bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
arm = bpy.context.active_object
arm.name = "DirectorRig"
arm.data.name = "DirectorRig"
# The auto-created bone becomes Root.
root_bone = arm.data.edit_bones[0]
root_bone.name = "Root"
root_bone.head = BONE_HEADS["Root"]
root_bone.tail = (0, 0, 0.15)
for name, head in BONE_HEADS.items():
    if name == "Root":
        continue
    b = arm.data.edit_bones.new(name)
    b.head = head
    b.tail = (head[0], head[1], head[2] + 0.15)
    b.parent = root_bone
    b.use_connect = False
bpy.ops.object.mode_set(mode="OBJECT")

# Bone-parent every part mesh (rigid mechanical parts, keep_transform).
for obj, bone_name in PARTS:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    arm.data.bones.active = arm.data.bones[bone_name]
    bpy.ops.object.parent_set(type="BONE", keep_transform=True)
    bpy.ops.object.mode_set(mode="OBJECT")
print(f"parented {len(PARTS)} parts to {len(BONE_HEADS)} bones")

# ---------------------------------------------------------------- poses
# (loc, euler_deg) per bone; loc is the absolute bone-head position in
# root space, rotation is a delta in world axes. Director pose is rest
# (identity) for every bone.
def ident():
    return ((0, 0, 0), (0, 0, 0))

DIRECTOR = {name: (head, (0, 0, 0)) for name, head in BONE_HEADS.items()}

# Camera form: horizontal cinema-camera body, lens housing at the front,
# arms folded into side rails, legs splayed into a stand.
CAMERA = dict(DIRECTOR)
CAMERA.update({
    "Pelvis": ((0, 0, 0.92), (-30, 0, 0)),
    "Spine": ((0, 0, 1.12), (90, 0, 0)),
    "Head": ((0, 0.42, 1.15), (0, 0, 0)),
    "ArmL": ((0.23, 0, 1.38), (0, 90, 0)),
    "ForearmL": ((-0.28, 0.30, 1.25), (90, 0, 0)),
    "ArmR": ((-0.23, 0, 1.38), (0, 90, 0)),
    "ForearmR": ((0.28, 0.30, 1.25), (90, 0, 0)),
    "ThighL": ((-0.16, 0, 0.90), (45, 0, 0)),
    "ShinL": ((-0.16, 0.28, 0.55), (-15, 0, 0)),
    "ThighR": ((0.16, 0, 0.90), (35, 0, 0)),
    "ShinR": ((0.16, 0.22, 0.55), (-10, 0, 0)),
})

def frame(t):
    return 1 + int(round(t * FPS))

def set_bone_pose(bone_name, loc, rot_deg, fr, scale=None):
    """AURI set_bone_pose semantics: loc absolute (root space), rot a
    world-axes delta. Roll-0 vertical bones => rest_rot is identity."""
    pb = arm.pose.bones[bone_name]
    pb.rotation_mode = "QUATERNION"
    rest = pb.bone.matrix_local
    rest_rot = rest.to_quaternion()
    rest_pos = rest.translation
    loc_local = rest_rot.conjugated() @ (Vector(loc) - rest_pos)
    rot_world = Euler((math.radians(rot_deg[0]), math.radians(rot_deg[1]),
                       math.radians(rot_deg[2])), "XYZ").to_quaternion()
    rot_local = rest_rot.conjugated() @ rot_world @ rest_rot
    pb.matrix_basis = Matrix.LocRotScale(loc_local, rot_local,
                                         Vector(scale) if scale else None)
    pb.keyframe_insert("location", frame=fr)
    pb.keyframe_insert("rotation_quaternion", frame=fr)
    if scale is not None:
        pb.keyframe_insert("scale", frame=fr)

def pose_all(pose, fr, root_scale=None, root_rot=(0, 0, 0), root_loc=(0, 0, 0)):
    for name, (loc, rot) in pose.items():
        if name == "Root":
            continue
        set_bone_pose(name, loc, rot, fr)
    # Root last: its loc/rot/scale compose over the parts.
    rloc = tuple(root_loc[i] + DIRECTOR["Root"][0][i] for i in range(3))
    rrot = tuple(root_rot[i] + DIRECTOR["Root"][1][i] for i in range(3))
    set_bone_pose("Root", rloc, rrot, fr, scale=root_scale)
    bpy.context.view_layer.update()

def lerp_pose(a, b, u):
    out = {}
    for name in a:
        la, ra = a[name]
        lb, rb = b[name]
        out[name] = (tuple(la[i] + (lb[i] - la[i]) * u for i in range(3)),
                     tuple(ra[i] + (rb[i] - ra[i]) * u for i in range(3)))
    return out

def smooth(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)

def ease_out_back(u):
    u = max(0.0, min(1.0, u))
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2

# ---------------------------------------------------------------- clips
def build_clip(name, dur, dt, pose_fn):
    action = bpy.data.actions.new(name=name)
    action.use_fake_user = True
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = action
    n = int(round(dur / dt))
    prev_pose, prev_root = None, None
    for k in range(n + 1):
        t = k * dt
        pose, root_kw = pose_fn(t)
        # Keyframe only bones whose pose changed since the last sample
        # (and Root only when its transform changed) — bones at rest
        # need no keys at all, which keeps the animation data small.
        for bname, (loc, rot) in pose.items():
            if bname == "Root":
                continue
            if prev_pose is None or prev_pose.get(bname) != (loc, rot):
                set_bone_pose(bname, loc, rot, t)
        if prev_root != root_kw:
            rloc = tuple(root_kw.get("root_loc", (0, 0, 0))[i] for i in range(3))
            rrot = tuple(root_kw.get("root_rot", (0, 0, 0))[i] for i in range(3))
            set_bone_pose("Root", rloc, rrot, t,
                          scale=root_kw.get("root_scale"))
        prev_pose, prev_root = pose, root_kw
        bpy.context.view_layer.update()
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, action)
    strip.frame_start = 1
    strip.frame_end = frame(dur)
    arm.animation_data.action = None
    print(f"clip {name}: {dur}s, frames 1..{frame(dur)}")

# Entrance: grow from the floor with a turn-in (1.2s).
def entrance_fn(t):
    u = t / 1.2
    s = max(0.001, ease_out_back(u))
    return DIRECTOR, {"root_scale": (s, s, s),
                      "root_loc": (0, 0, -0.5 * (1 - smooth(u))),
                      "root_rot": (0, 0, -40 * (1 - smooth(u)))}

build_clip("entrance", 1.2, 0.1, entrance_fn)

# Idle: gentle bob, head drift, lens-life sway (4s loop, periodic).
def idle_fn(t):
    p = dict(DIRECTOR)
    ph = 2 * math.pi * t / 4.0
    p["Head"] = ((0, 0, 1.95), (4 * math.sin(ph), 8 * math.sin(ph * 0.5), 0))
    p["Spine"] = ((0, 0, 1.45), (1.5 * math.sin(ph + 1.0), 0, 0))
    p["ArmL"] = ((-0.33, 0, 1.68), (0, 0, 3 * math.sin(ph)))
    p["ArmR"] = ((0.33, 0, 1.68), (0, 0, -3 * math.sin(ph)))
    return p, {"root_loc": (0, 0, 0.03 * math.sin(ph))}

build_clip("idle", 4.0, 0.2, idle_fn)

# Transform: director -> camera with a full spin and a small hop (2.4s).
# Per-bone stagger so the change reads as a sequence, not a dissolve.
STAGGER = {
    "ThighL": (0.00, 0.40), "ShinL": (0.05, 0.45),
    "ThighR": (0.05, 0.45), "ShinR": (0.10, 0.50),
    "Pelvis": (0.10, 0.50), "Spine": (0.20, 0.60),
    "ArmL": (0.30, 0.70), "ForearmL": (0.35, 0.75),
    "ArmR": (0.30, 0.70), "ForearmR": (0.35, 0.75),
    "Head": (0.40, 0.80),
}
def transform_fn(t):
    u = t / 2.4
    pose = {}
    for name in DIRECTOR:
        if name == "Root":
            continue
        t0, t1 = STAGGER.get(name, (0.0, 1.0))
        e = smooth((u - t0) / (t1 - t0))
        pose[name] = lerp_pose({name: DIRECTOR[name]}, {name: CAMERA[name]}, e)[name]
    hop = 0.12 * math.sin(math.pi * smooth(u))
    return pose, {"root_loc": (0, 0, hop), "root_rot": (0, 0, 360 * smooth(u))}

build_clip("transform", 2.4, 0.1, transform_fn)

# Reset to rest (director) pose, frame 1, NLA off — same as AURI.
for pb in arm.pose.bones:
    pb.matrix_basis = Matrix.Identity(4)
arm.animation_data.use_nla = False
bpy.context.view_layer.update()
scene.frame_set(1)

# ---------------------------------------------------------------- save + export
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print(f"saved blend: {BLEND_PATH}")
export_kw = dict(
    export_format="GLB", export_apply=True, export_yup=True,
    export_texcoords=False, export_normals=True,
    export_materials="EXPORT", export_cameras=False, export_lights=False,
    export_animations=True, export_animation_mode="ACTIONS",
    export_nla_strips=False,
    export_force_sampling=False, export_skins=True, export_morph=False,
    export_morph_normal=False, export_morph_animation=False,
)
bpy.ops.export_scene.gltf(filepath=RAW_GLB_PATH, **export_kw)
print(f"exported raw GLB: {RAW_GLB_PATH} ({os.path.getsize(RAW_GLB_PATH)} bytes)")
import shutil
shutil.copyfile(RAW_GLB_PATH, GLB_PATH)
print(f"shipped raw GLB: {GLB_PATH} ({os.path.getsize(GLB_PATH)} bytes)")
os.makedirs(POSTER_DIR, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=DRACO_GLB_PATH, **export_kw,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
)
print(f"exported Draco GLB (reference only): {DRACO_GLB_PATH} ({os.path.getsize(DRACO_GLB_PATH)} bytes)")
import gzip
raw = open(DRACO_GLB_PATH, "rb").read()
print(f"draco gzip -9: {len(gzip.compress(raw, compresslevel=9))} bytes")
for obj in bpy.context.scene.objects:
    if obj.type == "MESH":
        print(f"mesh {obj.name}: {len(obj.data.vertices)} verts, {len(obj.data.polygons)} tris")

# ---------------------------------------------------------------- renders
# Studio lighting (EEVEE): warm key, cool rim, dark floor. Two stills —
# director pose and camera pose — as small previews plus 1080px posters
# for the web hero fallback tier.
def setup_render():
    world = bpy.data.worlds.new("StudioWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.047, 0.039, 0.071, 1.0)
    bg.inputs[1].default_value = 1.0
    scene.world = world
    # Floor: large dark plane, catches the character's shadow.
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.name = "Floor"
    floor.data.materials.append(make_material("Floor", (0.06, 0.05, 0.09),
                                              metallic=0.0, roughness=0.9))
    # Key: warm area light, front-right-top.
    bpy.ops.object.light_add(type="AREA", location=(2.5, 3.0, 3.5))
    key = bpy.context.active_object
    key.data.energy = 900
    key.data.shape = "DISK"
    key.data.size = 2.0
    key.data.color = (1.0, 0.9, 0.75)
    # Rim: cool gold light from back-left.
    bpy.ops.object.light_add(type="AREA", location=(-2.5, -2.5, 2.5))
    rim = bpy.context.active_object
    rim.data.energy = 500
    rim.data.shape = "DISK"
    rim.data.size = 1.5
    rim.data.color = (0.83, 0.67, 0.43)
    # Fill: soft front light so the dark metal reads.
    bpy.ops.object.light_add(type="AREA", location=(0, 3.5, 1.2))
    fill = bpy.context.active_object
    fill.data.energy = 250
    fill.data.size = 3.0
    fill.data.color = (0.85, 0.88, 1.0)
    # Camera: three-quarter front view.
    bpy.ops.object.camera_add(location=(2.4, 3.6, 1.7))
    cam = bpy.context.active_object
    cam.name = "PosterCam"
    cam.data.lens = 50
    scene.camera = cam
    # Aim at the character's chest.
    direction = Vector((0, 0, 1.15)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = 16
    return cam

def apply_pose(pose, root_rot=(0, 0, 0), root_loc=(0, 0, 0)):
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.objects.active = arm
    for name, (loc, rot) in pose.items():
        if name == "Root":
            continue
        pb = arm.pose.bones[name]
        pb.rotation_mode = "QUATERNION"
        rest = pb.bone.matrix_local
        rest_rot = rest.to_quaternion()
        rest_pos = rest.translation
        loc_local = rest_rot.conjugated() @ (Vector(loc) - rest_pos)
        rot_world = Euler((math.radians(rot[0]), math.radians(rot[1]),
                           math.radians(rot[2])), "XYZ").to_quaternion()
        rot_local = rest_rot.conjugated() @ rot_world @ rest_rot
        pb.matrix_basis = Matrix.LocRotScale(loc_local, rot_local, None)
    pb = arm.pose.bones["Root"]
    pb.rotation_mode = "QUATERNION"
    rest = pb.bone.matrix_local
    rest_rot = rest.to_quaternion()
    rest_pos = rest.translation
    loc_local = rest_rot.conjugated() @ (Vector(root_loc) - rest_pos)
    rot_world = Euler((math.radians(root_rot[0]), math.radians(root_rot[1]),
                       math.radians(root_rot[2])), "XYZ").to_quaternion()
    rot_local = rest_rot.conjugated() @ rot_world @ rest_rot
    pb.matrix_basis = Matrix.LocRotScale(loc_local, rot_local, None)
    bpy.context.view_layer.update()

def render_to(path, width, quality):
    scene.render.resolution_x = width
    scene.render.resolution_y = width
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = quality
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"rendered {path} ({os.path.getsize(path)} bytes)")

setup_render()
apply_pose(DIRECTOR)
render_to(os.path.join(PREVIEW_DIR, "preview-director.jpg"), 640, 80)
render_to(os.path.join(POSTER_DIR, "poster-director.jpg"), 900, 72)
apply_pose(CAMERA)
render_to(os.path.join(PREVIEW_DIR, "preview-camera.jpg"), 640, 80)
render_to(os.path.join(POSTER_DIR, "poster-camera.jpg"), 900, 72)
# Leave the rig back in the director rest pose.
apply_pose(DIRECTOR)
print("BUILD DONE")
