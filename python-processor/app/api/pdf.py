"""
API route for PDF processing.

POST /process/pdf — accepts a multipart/form-data upload, processes the
PDF, and returns structured JSON with extracted text and diagnostics.
"""

from __future__ import annotations

import hmac
import logging
import os
import tempfile
import asyncio
import threading
import anyio
from typing import Literal, Optional

from fastapi import Request, APIRouter, Depends, File, Form, Header, HTTPException, UploadFile

from app.config import MAX_UPLOAD_BYTES, PYTHON_SERVICE_TOKEN
from app.schemas.pdf import PDFErrorResponse, PDFSuccessResponse, ProcessingDiagnostics

from app.services.pdf_processor import process_pdf

logger = logging.getLogger(__name__)

OCRMode = Literal["eng", "hin", "mar", "guj", "spa", "fra", "deu", "handwriting"]
router = APIRouter()
processing_lock = asyncio.Lock()

# Allowed MIME types (same set as the Node backend)
_ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/x-pdf",
}


def verify_service_token(
    x_python_service_token: Optional[str] = Header(None, alias="X-Python-Service-Token"),
) -> None:
    """
    Validate incoming request authentication token using constant-time comparison.

    Fails closed if PYTHON_SERVICE_TOKEN is missing on server or if caller token is invalid/missing.
    """
    expected_token = (PYTHON_SERVICE_TOKEN or "").strip()

    if not expected_token or not x_python_service_token:
        raise HTTPException(
            status_code=401,
            detail={
                "error": "Unauthorized",
                "details": "Invalid or missing service authentication token",
            },
        )

    if not hmac.compare_digest(x_python_service_token.strip(), expected_token):
        raise HTTPException(
            status_code=401,
            detail={
                "error": "Unauthorized",
                "details": "Invalid or missing service authentication token",
            },
        )


def _validate_upload(file: UploadFile) -> None:
    """
    Validate the uploaded file before processing.

    Raises ``HTTPException`` on validation failure.
    """
    if file is None or file.filename is None:
        raise HTTPException(status_code=400, detail="No file uploaded.")

    # Extension check
    ext = os.path.splitext(file.filename)[1].lower()
    if ext != ".pdf":
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file extension '{ext}'. Only .pdf files are accepted.",
        )

    # Require a PDF MIME type and validate the signature below.
    ct = (file.content_type or "").lower()
    if ct not in _ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid content type '{ct}'. Only PDF files are accepted.",
        )


@router.post(
    "/process/pdf",
    response_model=PDFSuccessResponse,
    responses={
        400: {"model": PDFErrorResponse},
        401: {"model": PDFErrorResponse},
        413: {"model": PDFErrorResponse},
        500: {"model": PDFErrorResponse},
    },
    dependencies=[Depends(verify_service_token)],
    summary="Process a PDF and extract text",
)
async def process_pdf_endpoint(request: Request, file: UploadFile = File(...), ocr_mode: OCRMode = Form("eng")):
    """
    Accept a PDF via multipart upload, extract text (with page-level OCR
    as needed), and return the result as JSON.
    """
    _validate_upload(file)

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp_path = tmp.name
            total = 0
            while block := await file.read(256 * 1024):
                total += len(block)
                if total > MAX_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="File too large")
                if total == len(block) and not block.startswith(b"%PDF-"):
                    raise ValueError("Cannot open PDF: invalid signature")
                await anyio.to_thread.run_sync(tmp.write, block)
            if not total:
                raise HTTPException(status_code=400, detail="Uploaded file is empty.")

        # PDFium calls must be serialized within a process.
        cancelled = threading.Event()

        async def monitor():
            while not cancelled.is_set():
                if await request.is_disconnected():
                    cancelled.set()
                    return
                await asyncio.sleep(0.25)

        watcher = asyncio.create_task(monitor())
        try:
            async with processing_lock:
                if cancelled.is_set():
                    raise HTTPException(status_code=499, detail="Client disconnected")
                result = await anyio.to_thread.run_sync(process_pdf, tmp_path, cancelled, ocr_mode)
        finally:
            cancelled.set()
            watcher.cancel()
            await asyncio.gather(watcher, return_exceptions=True)

        return PDFSuccessResponse(
            success=True,
            text=result.text,
            pages=result.total_pages,
            ocr_pages=result.ocr_page_numbers,
            native_text_pages=result.native_text_page_count,
            processing_time_seconds=round(result.total_time, 3),
            diagnostics=ProcessingDiagnostics(
                ocr_time_seconds=round(result.ocr_time, 3),
                native_extraction_time_seconds=round(result.native_time, 3),
                pages_with_no_text=result.pages_with_no_text,
                tesseract_available=result.tesseract_available,
            ),
        )

    except ValueError as exc:
        # Raised by pdf_extractor for malformed / encrypted PDFs
        logger.warning("PDF validation error: %s", exc)
        raise HTTPException(
            status_code=400,
            detail={
                "error": "Unable to process PDF",
                "details": str(exc),
            },
        )

    except HTTPException:
        raise  # Re-raise FastAPI HTTP exceptions as-is

    except Exception:
        logger.exception("Unexpected error processing PDF")
        raise HTTPException(
            status_code=500,
            detail={
                "error": "Unable to process PDF",
                "details": "An internal error occurred. Check server logs for details.",
            },
        )

    finally:
        # Ensure the temp file is always cleaned up
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                logger.warning("Failed to clean up temp file: %s", tmp_path)


@router.post("/process/image", dependencies=[Depends(verify_service_token)])
async def process_image_endpoint(file: UploadFile = File(...), ocr_mode: OCRMode = Form("eng")):
    """Apply the same OCR settings to chat photos without storing another copy."""
    from PIL import Image, ImageOps, UnidentifiedImageError
    from app.services.ocr_service import read_image

    if file.size is None or not 0 < file.size <= 10 * 1024**2:
        raise HTTPException(status_code=413, detail="Invalid image size")

    def recognize():
        with Image.open(file.file, formats=["JPEG", "PNG", "WEBP"]) as image:
            if image.width * image.height > 25_000_000:
                raise ValueError("Image too large")
            image.thumbnail((2600, 2600))
            return read_image(ImageOps.exif_transpose(image), ocr_mode)

    try:
        async with processing_lock:
            text = await anyio.to_thread.run_sync(recognize)
        return {"text": text}
    except (UnidentifiedImageError, ValueError, Image.DecompressionBombError) as exc:
        raise HTTPException(status_code=400, detail="Invalid or oversized image") from exc
