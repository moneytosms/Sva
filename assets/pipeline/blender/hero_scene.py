"""Assemble the editable, keyframed hero scene."""

import bpy
from ayu_model import build_ayu, pose
from common import LOOP_FRAMES, studio
from habitat import build_habitat


def asset_collection(scene, root, name, description):
    collection = bpy.data.collections.new(name)
    scene.collection.children.link(collection)
    for obj in (root, *root.children_recursive):
        previous = obj.users_collection
        collection.objects.link(obj)
        for other in previous:
            other.objects.unlink(obj)
    collection.asset_mark()
    collection.asset_data.description = description


def prepare(args):
    scene = studio(args)
    pond = build_habitat()
    ayu, gills = build_ayu()
    asset_collection(scene, ayu, "Ayu character", "Keyframed Ayu axolotl with sculpted gills and tail.")
    asset_collection(scene, pond, "Porcelain pond set", "Shallow ceramic pond with water, reeds and river stones.")

    # Frame 73 repeats frame 1 for editing; the 72-frame export ends one step earlier.
    for frame in range(1, LOOP_FRAMES + 2):
        pose(ayu, gills, frame)
        for channel in ("rotation_euler", "location", "scale"):
            ayu.keyframe_insert(data_path=channel, frame=frame)
        for gill in gills:
            gill.keyframe_insert(data_path="rotation_euler", frame=frame)

    scene.frame_set(1)
    if args.scene_out:
        args.scene_out.parent.mkdir(parents=True, exist_ok=True)
        scene.frame_end = LOOP_FRAMES
        bpy.ops.wm.save_as_mainfile(filepath=str(args.scene_out.resolve()), copy=True)
        scene.frame_end = args.frames
    return scene
