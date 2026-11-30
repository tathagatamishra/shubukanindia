"""Repack a Blender GLB with web textures. Requires Pillow with WebP support.

python optimize-fab-dragon.py <intermediate.glb> <website/public/dragon/fab-dragon.glb>
"""
import hashlib
import io
import json
from pathlib import Path
import struct
import sys

from PIL import Image


def resize_texture(name, contents):
    with Image.open(io.BytesIO(contents)) as image:
        data_map = "Normal" in name or "Roughness" in name
        detailed_color = name.startswith(("Head_", "Body_", "Fur_", "Tail_Fur_", "Beard_"))
        limit = 1536 if detailed_color and not data_map else 1024
        image.thumbnail((limit, limit), Image.Resampling.LANCZOS)
        image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
        result = io.BytesIO()
        image.save(result, "WEBP", lossless=data_map, quality=85, alpha_quality=100, method=5)
        print(f"{name}: {image.width}x{image.height}, {len(contents):,} -> {result.tell():,} bytes")
        return result.getvalue()


def remove_unused_uv_set(model):
    def selects_second_uv(value):
        if isinstance(value, dict):
            return value.get("texCoord") == 1 or any(map(selects_second_uv, value.values()))
        if isinstance(value, list):
            return any(map(selects_second_uv, value))
        return False

    if selects_second_uv(model["materials"]):
        return

    def compact(items, references):
        kept = sorted({owner[key] for owner, key in references})
        remap = {previous: current for current, previous in enumerate(kept)}
        for owner, key in references:
            owner[key] = remap[owner[key]]
        return [items[index] for index in kept]

    accessors = []
    for mesh in model["meshes"]:
        for primitive in mesh["primitives"]:
            attributes = primitive["attributes"]
            attributes.pop("TEXCOORD_1", None)
            accessors.extend((attributes, name) for name in attributes)
            accessors.append((primitive, "indices"))
    for animation in model["animations"]:
        for sampler in animation["samplers"]:
            accessors.extend([(sampler, "input"), (sampler, "output")])
    accessors.extend((skin, "inverseBindMatrices") for skin in model["skins"])
    model["accessors"] = compact(model["accessors"], accessors)
    view_references = [(item, "bufferView") for item in model["accessors"] + model["images"]]
    model["bufferViews"] = compact(model["bufferViews"], view_references)


def repack(source, output):
    with source.open("rb") as file:
        magic, version, _, json_size, chunk_type = struct.unpack("<4s4I", file.read(20))
        if (magic, version, chunk_type) != (b"glTF", 2, 0x4E4F534A):
            raise ValueError("Expected a glTF 2.0 binary file")
        model = json.loads(file.read(json_size))
        size, chunk_type = struct.unpack("<2I", file.read(8))
        if chunk_type != 0x004E4942:
            raise ValueError("Expected a GLB binary chunk")
        original = memoryview(file.read(size))

    remove_unused_uv_set(model)
    binary = bytearray()

    def append(contents):
        offset = len(binary)
        binary.extend(contents)
        binary.extend(b"\0" * (-len(binary) % 4))
        return offset

    views = model["bufferViews"]
    image_views = {image["bufferView"] for image in model["images"]}
    for index, view in enumerate(views):
        compression = view.get("extensions", {}).get("EXT_meshopt_compression")
        if compression:
            if compression["buffer"] != 0:
                raise ValueError("Expected inline compressed geometry")
            offset = compression.get("byteOffset", 0)
            compression["byteOffset"] = append(original[offset:offset + compression["byteLength"]])
        elif index not in image_views:
            if view["buffer"] != 0:
                raise ValueError("Expected inline vertex and animation data")
            offset = view.get("byteOffset", 0)
            view["byteOffset"] = append(original[offset:offset + view["byteLength"]])

    texture_cache = {}
    for image in model["images"]:
        view = views[image["bufferView"]]
        if image["mimeType"] == "image/webp":
            raise ValueError("Use the direct Blender intermediate as input")
        offset = view.get("byteOffset", 0)
        data = original[offset:offset + view["byteLength"]]
        kind = "data" if "Normal" in image["name"] or "Roughness" in image["name"] else "color"
        key = hashlib.sha256(data).digest(), kind, image["name"].startswith(
            ("Head_", "Body_", "Fur_", "Tail_Fur_", "Beard_")
        )
        if key not in texture_cache:
            encoded = resize_texture(image["name"], data)
            texture_cache[key] = append(encoded), len(encoded)
        view["byteOffset"], view["byteLength"] = texture_cache[key]
        image["mimeType"] = "image/webp"

    # WebP is required for this asset. Each image stays embedded in the GLB.
    for texture in model["textures"]:
        texture.setdefault("extensions", {})["EXT_texture_webp"] = {"source": texture.pop("source")}
    model.setdefault("extensionsUsed", []).append("EXT_texture_webp")
    model.setdefault("extensionsRequired", []).append("EXT_texture_webp")
    model["buffers"][0]["byteLength"] = len(binary)
    manifest = json.dumps(model, separators=(",", ":")).encode()
    manifest += b" " * (-len(manifest) % 4)
    temporary = output.with_suffix(".tmp")
    with temporary.open("wb") as file:
        file.write(struct.pack("<4s4I", b"glTF", 2, 28 + len(manifest) + len(binary),
                               len(manifest), 0x4E4F534A))
        file.write(manifest)
        file.write(struct.pack("<2I", len(binary), 0x004E4942))
        file.write(binary)
    temporary.replace(output)
    print(f"{source.stat().st_size:,} -> {output.stat().st_size:,} bytes")


if __name__ == "__main__":
    repack(Path(sys.argv[1]), Path(sys.argv[2]))
