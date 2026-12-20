"""CPU-only English handwriting OCR for single-column notes."""
from functools import lru_cache
import os
from pathlib import Path
import numpy as np
from PIL import Image


@lru_cache(maxsize=2)
def _session(name):
    import onnxruntime as ort
    options = ort.SessionOptions()
    options.intra_op_num_threads = options.inter_op_num_threads = 1
    options.enable_cpu_mem_arena = False
    path = Path(os.getenv("OCR_MODEL_DIR", "/service/models")) / (name + ".onnx")
    return ort.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])


def _infer(session, pixels):
    tensor = pixels.transpose(2, 0, 1)[None].astype(np.float32)
    return session.run(None, {session.get_inputs()[0].name: tensor})[0][0]


def _lines(image):
    scale = min(1, 960 / max(image.size))
    w, h = [max(32, round(v * scale / 32) * 32) for v in image.size]
    rgb = np.asarray(image.resize((w, h)), dtype=np.float32) / 255
    heat = _infer(_session("det"), (rgb[:, :, ::-1] - [.485, .456, .406]) / [.229, .224, .225])[0]
    mask = heat > .3
    rows = np.flatnonzero(mask.sum(axis=1) >= 3)
    if not len(rows):
        return
    for run in np.split(rows, np.flatnonzero(np.diff(rows) > 2) + 1):
        top, bottom = int(run[0]), int(run[-1]) + 1
        if bottom - top < 3:
            continue
        cols = np.flatnonzero(mask[top:bottom].any(axis=0))
        pad = (bottom - top) * .55
        yield image.crop((
            max(0, int((cols[0] - pad) * image.width / w)),
            max(0, int((top - pad) * image.height / h)),
            min(image.width, int((cols[-1] + 1 + pad) * image.width / w)),
            min(image.height, int((bottom + pad) * image.height / h)),
        ))


def recognize(image):
    model = _session("ch")
    chars = [""] + model.get_modelmeta().custom_metadata_map["character"].splitlines() + [" "]
    lines = []
    for i, line in enumerate(_lines(image.convert("RGB"))):
        if i >= 100:
            raise ValueError("Too many handwriting lines")
        width = min(1536, max(32, round(54 * line.width / line.height)))
        pixels = np.asarray(line.resize((width, 48)), dtype=np.float32)
        scores = _infer(model, pixels[:, :, ::-1] / 127.5 - 1)
        ids = scores.argmax(axis=1)
        keep = (ids != 0) & (ids != np.roll(ids, 1))
        keep[0] = ids[0] != 0
        if keep.any() and scores.max(axis=1)[keep].mean() >= .5:
            lines.append("".join(chars[index] for index in ids[keep]).strip())
    return "\n".join(lines)
