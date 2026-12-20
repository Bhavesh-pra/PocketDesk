"""
OCR service — renders a PDF page to an image via PDFium and runs Tesseract.

Uses pypdfium2 for rendering and pytesseract for OCR. Images are kept
entirely in memory (PIL Image); no temporary image files are written.
Only one page is rendered at a time to keep memory usage bounded.
"""

from __future__ import annotations

import logging
import shutil

import pypdfium2 as pdfium

from app.config import OCR_DPI
from PIL import Image, ImageOps
import numpy as np

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Tesseract availability detection (checked once at import time)
# ---------------------------------------------------------------------------
_tesseract_available: bool = False
_pytesseract = None

try:
    import pytesseract as _pt

    # Verify the binary is actually reachable
    if shutil.which("tesseract") or shutil.which("tesseract.exe"):
        _pytesseract = _pt
        _tesseract_available = True
        logger.info("Tesseract OCR binary detected.")
    else:
        # pytesseract installed but binary missing
        logger.warning(
            "pytesseract package found but 'tesseract' binary is not on PATH. "
            "OCR will be unavailable."
        )
except ImportError:
    logger.warning("pytesseract package not installed. OCR will be unavailable.")


def is_tesseract_available() -> bool:
    """Return whether Tesseract OCR can be used."""
    return _tesseract_available


def clean_scan(image):
    """Increase contrast and correct mild tilt using horizontal projections."""
    gray = image.convert("L")
    preview = gray.copy()
    preview.thumbnail((700, 700))
    low, high = preview.getextrema()
    if high - low < 10:
        return gray
    gray = ImageOps.autocontrast(gray, cutoff=(0.05, 0.5))
    preview = ImageOps.autocontrast(preview, cutoff=(0.05, 0.5))
    ink = preview.point(lambda value: 255 if value < 165 else 0)
    if not 0.001 < np.asarray(ink).mean() / 255 < 0.25:
        return gray

    def sharpness(angle):
        rotated = ink.rotate(angle, expand=True)
        rows = np.asarray(rotated).sum(axis=1, dtype=np.float64)
        return np.square(rows).sum()

    baseline = sharpness(0)
    angle = max(range(-8, 9), key=sharpness)
    angle = max((angle - .5, angle, angle + .5), key=sharpness)
    if angle and sharpness(angle) > baseline * 1.12:
        return gray.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True, fillcolor=255)
    return gray


def read_image(image, mode):
    if mode == "handwriting":
        from app.services.handwriting import recognize
        text = recognize(image)
        if text.strip():
            return text
        mode = "eng"
    return _pytesseract.image_to_string(clean_scan(image), lang=mode, timeout=30)


def ocr_page(page: pdfium.PdfPage, mode: str = "eng") -> str:
    """
    Render a single PDF page to a bitmap via PDFium and run Tesseract OCR.

    The bitmap and PIL image are created in memory and discarded
    immediately after OCR. Only one page image exists at a time.

    Args:
        page: An open pypdfium2 PdfPage object.

    Returns:
        The recognised text.

    Raises:
        RuntimeError: If Tesseract is not available.
    """
    if not _tesseract_available or _pytesseract is None:
        raise RuntimeError(
            "Tesseract is not available. Install 'tesseract-ocr' OS package "
            "and ensure it is on PATH."
        )

    bitmap = None
    img = None
    try:
        # Render at configured DPI.
        # PDFium scale factor: scale = target_dpi / 72
        scale = (150 if mode == "handwriting" else OCR_DPI) / 72.0
        width, height = page.get_size()
        if width * height * scale ** 2 > 25_000_000:
            raise ValueError("Page exceeds OCR pixel limit")
        scale = min(scale, 2600 / max(width, height))
        bitmap = page.render(scale=scale, rotation=0)

        # Convert PDFium bitmap → PIL Image (in-memory, no disk I/O)
        img = bitmap.to_pil()

        # Keep the backing bitmap alive while Pillow reads its pixels.

        text: str = read_image(img, mode)

        # Free the PIL Image
        img.close()
        img = None

        return text or ""

    except Exception:
        logger.exception("OCR failed for page (pypdfium2 + Tesseract)")
        raise
    finally:
        # Defensive cleanup in case of early exit
        if bitmap is not None:
            try:
                bitmap.close()
            except Exception:
                pass
        if img is not None:
            try:
                img.close()
            except Exception:
                pass

