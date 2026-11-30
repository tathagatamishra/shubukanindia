"""Run in Blender 5.2 with the purchased .blend open in background mode.

blender --factory-startup --disable-autoexec -b <source.blend> --python-exit-code 1 \
    --python export-fab-dragon.py -- <intermediate.glb>
Then run optimize-fab-dragon.py on that intermediate using Python and Pillow.
"""
import sys
from pathlib import Path

import bpy


output = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
source_folder = Path(bpy.data.filepath).resolve().parent.parent
if output.is_relative_to(source_folder):
    raise ValueError("Choose an export path outside the purchased asset folder")
armature = bpy.data.objects["Armature"]
# Three of the vendor's legacy action slots have an unspecified target type.
# Assign each action to the armature in memory so Blender can discover all five.
active_action = armature.animation_data.action
for action in bpy.data.actions:
    armature.animation_data.action = action
armature.animation_data.action = active_action
bpy.ops.object.select_all(action="DESELECT")
armature.select_set(True)
bpy.data.objects["Body"].select_set(True)
bpy.context.view_layer.objects.active = armature
bpy.ops.export_scene.gltf(
    filepath=str(output),
    use_selection=True,
    export_rest_position_armature=True,
    export_animation_mode="ACTIONS",
    export_anim_slide_to_zero=True,
    export_all_influences=True,
    export_meshopt_compression_enable=True,
    export_meshopt_extension="EXT_meshopt_compression",
    export_all_vertex_colors=False,
    export_vertex_color="NONE",
    export_def_bones=False,
    export_cameras=False,
    export_lights=False,
)
