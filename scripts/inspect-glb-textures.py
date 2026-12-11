import io, json, pathlib, struct
from PIL import Image
import numpy as np

FILES = [
    "public/macaco.glb",
    "public/meshypint-player.glb",
    "public/banana/barriovazil.glb",
    "public/banana/bananalowpoly.glb",
]
for filename in FILES:
    raw = pathlib.Path(filename).read_bytes()
    if raw[:4] != b"glTF":
        raise RuntimeError(f"{filename}: invalid GLB")
    offset = 12
    doc = None
    binary = None
    while offset + 8 <= len(raw):
        size, kind = struct.unpack_from("<II", raw, offset)
        offset += 8
        chunk = raw[offset:offset+size]
        offset += size
        if kind == 0x4E4F534A:
            doc = json.loads(chunk.rstrip(b"\\0"))
        elif kind == 0x004E4942:
            binary = chunk
    if doc is None or binary is None:
        raise RuntimeError(f"{filename}: missing JSON/BIN chunk")
    results = []
    for i, image in enumerate(doc.get("images", [])):
        if "bufferView" not in image:
            results.append({"index": i, "external_uri": image.get("uri")})
            continue
        view = doc["bufferViews"][image["bufferView"]]
        start = view.get("byteOffset", 0)
        data = binary[start:start+view["byteLength"]]
        im = Image.open(io.BytesIO(data)).convert("RGB")
        arr = np.asarray(im, dtype=np.uint8)
        mx = arr.max(axis=2).astype(np.int16)
        mn = arr.min(axis=2).astype(np.int16)
        sat = np.where(mx > 0, (mx-mn)/np.maximum(mx,1), 0)
        results.append({
            "index": i, "mime": image.get("mimeType"), "dimensions": list(im.size),
            "mean_rgb": [round(float(v),1) for v in arr.mean(axis=(0,1))],
            "mean_saturation": round(float(sat.mean()),4),
            "pixels_with_saturation_over_0_15": round(float((sat>0.15).mean()),4),
            "embedded_bytes": len(data)
        })
    print(json.dumps({"file": filename, "textures": results}, ensure_ascii=False))
