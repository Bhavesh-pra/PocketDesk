"""
Integration tests for the PDF processing API.

Tests use PDFium to programmatically generate test PDFs so there are no
external fixture dependencies.  All PDFs are created in-memory or in
temporary files and cleaned up automatically.

Run:  pytest tests/test_api.py -v
"""

from __future__ import annotations

import io
import os
import tempfile

import pypdfium2 as pdfium
import pytest
from httpx import ASGITransport, AsyncClient
from PIL import Image, ImageDraw

from app.main import app
from app.services.ocr_service import is_tesseract_available

# ---------------------------------------------------------------------------
from tests.pdf_samples import _make_text_pdf, _make_image_pdf, _make_mixed_pdf

# Fixtures
# ---------------------------------------------------------------------------

TEST_TOKEN = "test-pocketdesk-token"
AUTH_HEADERS = {"X-Python-Service-Token": TEST_TOKEN}


@pytest.fixture(autouse=True)
def setup_service_token(monkeypatch):
    """Ensure PYTHON_SERVICE_TOKEN is set for API tests."""
    monkeypatch.setattr("app.api.pdf.PYTHON_SERVICE_TOKEN", TEST_TOKEN)
    monkeypatch.setattr("app.config.PYTHON_SERVICE_TOKEN", TEST_TOKEN)


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c


# ---------------------------------------------------------------------------
# Test 1 — Native text PDF
# ---------------------------------------------------------------------------

@pytest.mark.anyio
async def test_native_text_pdf(client):
    """All pages have embedded text → 0 OCR pages."""
    pdf_bytes = _make_text_pdf(pages=5)

    resp = await client.post(
        "/process/pdf",
        headers=AUTH_HEADERS,
        files={"file": ("test.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["pages"] == 5
    assert data["ocr_pages"] == []
    assert data["native_text_pages"] == 5
    assert len(data["text"]) > 0


# ---------------------------------------------------------------------------
# Test 2 — Scanned (image-only) PDF
# ---------------------------------------------------------------------------

@pytest.mark.anyio
async def test_scanned_pdf(client):
    """Pages are images → OCR should trigger for every page."""
    if not is_tesseract_available():
        pytest.skip("Tesseract not available")

    pdf_bytes = _make_image_pdf(pages=2)

    resp = await client.post(
        "/process/pdf",
        headers=AUTH_HEADERS,
        files={"file": ("scanned.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["pages"] == 2
    assert len(data["ocr_pages"]) > 0  # At least some pages needed OCR
    assert len(data["text"]) > 0


# ---------------------------------------------------------------------------
# Test 3 — Mixed PDF (native + scanned)
# ---------------------------------------------------------------------------

@pytest.mark.anyio
async def test_mixed_pdf(client):
    """
    Mix of text and image pages.
    Native pages should NOT be sent to OCR.
    """
    if not is_tesseract_available():
        pytest.skip("Tesseract not available")

    pdf_bytes = _make_mixed_pdf(text_pages=3, image_pages=2)

    resp = await client.post(
        "/process/pdf",
        headers=AUTH_HEADERS,
        files={"file": ("mixed.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["pages"] == 5
    assert data["native_text_pages"] == 3
    # OCR pages should be a subset, not all 5
    assert len(data["ocr_pages"]) <= 2
    assert len(data["text"]) > 0


# ---------------------------------------------------------------------------
# Test 4 — Large PDF (50 pages, automated)
# ---------------------------------------------------------------------------

@pytest.mark.anyio
async def test_large_pdf(client):
    """50-page native PDF processes quickly and returns correct diagnostics."""
    pdf_bytes = _make_text_pdf(pages=50)

    resp = await client.post(
        "/process/pdf",
        headers=AUTH_HEADERS,
        files={"file": ("large.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["pages"] == 50
    assert data["ocr_pages"] == []
    assert data["native_text_pages"] == 50
    # Should be fast — pure native extraction
    assert data["processing_time_seconds"] < 30


# ---------------------------------------------------------------------------
# Test 5 — Invalid / malformed file
# ---------------------------------------------------------------------------

@pytest.mark.anyio
async def test_invalid_file(client):
    """Non-PDF data should return a structured error."""
    resp = await client.post(
        "/process/pdf",
        headers=AUTH_HEADERS,
        files={"file": ("bad.pdf", b"this is not a pdf at all", "application/pdf")},
    )
    assert resp.status_code == 400
    data = resp.json()
    assert data["success"] is False
    assert "error" in data
    assert "details" in data
    assert data["error"] == "Unable to process PDF"
    assert "Cannot open PDF" in data["details"]


@pytest.mark.anyio
async def test_wrong_extension(client):
    """A file with a non-.pdf extension should be rejected."""
    resp = await client.post(
        "/process/pdf",
        headers=AUTH_HEADERS,
        files={"file": ("image.png", b"fake", "image/png")},
    )
    assert resp.status_code == 400
    data = resp.json()
    assert data["success"] is False
    assert "error" in data
    assert "details" in data
    assert "Invalid file extension" in data["details"]


@pytest.mark.anyio
async def test_empty_upload(client):
    """An empty file should be rejected."""
    resp = await client.post(
        "/process/pdf",
        headers=AUTH_HEADERS,
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert resp.status_code == 400
    data = resp.json()
    assert data["success"] is False
    assert "error" in data
    assert "details" in data
    assert "empty" in data["details"]


@pytest.mark.anyio
async def test_encrypted_or_corrupt_pdf(client):
    """A header-only truncated PDF should fail gracefully with structured error."""
    resp = await client.post(
        "/process/pdf",
        headers=AUTH_HEADERS,
        files={"file": ("corrupt.pdf", b"%PDF-1.4\n%EOF", "application/pdf")},
    )
    assert resp.status_code == 400
    data = resp.json()
    assert data["success"] is False
    assert data["error"] == "Unable to process PDF"
    assert "details" in data


# ---------------------------------------------------------------------------
# Authentication Tests
# ---------------------------------------------------------------------------

@pytest.mark.anyio
async def test_missing_token(client):
    """Missing X-Python-Service-Token header should return 401 Unauthorized."""
    pdf_bytes = _make_text_pdf(pages=1)
    resp = await client.post(
        "/process/pdf",
        files={"file": ("test.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 401
    data = resp.json()
    assert data["success"] is False
    assert data["error"] == "Unauthorized"
    assert data["details"] == "Invalid or missing service authentication token"


@pytest.mark.anyio
async def test_invalid_token(client):
    """Incorrect X-Python-Service-Token header should return 401 Unauthorized."""
    pdf_bytes = _make_text_pdf(pages=1)
    resp = await client.post(
        "/process/pdf",
        headers={"X-Python-Service-Token": "wrong-secret-token"},
        files={"file": ("test.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 401
    data = resp.json()
    assert data["success"] is False
    assert data["error"] == "Unauthorized"
    assert data["details"] == "Invalid or missing service authentication token"


@pytest.mark.anyio
async def test_unconfigured_server_token_fails_closed(client, monkeypatch):
    """When PYTHON_SERVICE_TOKEN is unconfigured (empty), endpoints fail closed."""
    monkeypatch.setattr("app.api.pdf.PYTHON_SERVICE_TOKEN", "")
    pdf_bytes = _make_text_pdf(pages=1)
    resp = await client.post(
        "/process/pdf",
        headers=AUTH_HEADERS,
        files={"file": ("test.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 401
    data = resp.json()
    assert data["success"] is False
    assert data["error"] == "Unauthorized"


# ---------------------------------------------------------------------------
# Health check (Public & Unauthenticated)
# ---------------------------------------------------------------------------

@pytest.mark.anyio
async def test_health(client):
    """Health check must remain accessible without authentication."""
    resp = await client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "pdfium_version" in data
    assert "tesseract_available" in data
    assert "pymupdf_version" in data



@pytest.mark.anyio
async def test_size_limit(client, monkeypatch):
    monkeypatch.setattr("app.api.pdf.MAX_UPLOAD_BYTES", 6)
    response = await client.post("/process/pdf", headers=AUTH_HEADERS,
                                 files={"file": ("test.pdf", b"%PDF-123", "application/pdf")})
    assert response.status_code == 413
    assert not response.json()["success"]


@pytest.mark.anyio
async def test_page_limit(client, monkeypatch):
    monkeypatch.setattr("app.services.pdf_processor.MAX_PAGES", 1)
    response = await client.post("/process/pdf", headers=AUTH_HEADERS,
                                 files={"file": ("test.pdf", _make_text_pdf(2), "application/pdf")})
    assert response.status_code == 400
    assert "page limit" in response.json()["details"]


@pytest.mark.anyio
async def test_ocr_timeout_surfaces_as_failure(client, monkeypatch):
    from app.services import ocr_service

    class SlowTesseract:
        @staticmethod
        def image_to_string(image, lang, timeout):
            assert lang == "eng"
            assert timeout == 30
            raise RuntimeError("OCR timeout")

    monkeypatch.setattr(ocr_service, "_pytesseract", SlowTesseract)
    monkeypatch.setattr(ocr_service, "_tesseract_available", True)
    response = await client.post("/process/pdf", headers=AUTH_HEADERS,
                                 files={"file": ("scan.pdf", _make_image_pdf(1), "application/pdf")})
    assert response.status_code == 500
    assert response.json()["success"] is False


def test_cancelled_document_stops_before_next_page(tmp_path):
    from threading import Event
    from app.services.pdf_processor import process_pdf

    path = tmp_path / "cancelled.pdf"
    path.write_bytes(_make_text_pdf(2))
    cancelled = Event()
    cancelled.set()
    with pytest.raises(InterruptedError):
        process_pdf(str(path), cancelled)


@pytest.mark.anyio
async def test_multipart_body_limit(client, monkeypatch):
    monkeypatch.setattr("app.main.MAX_UPLOAD_BYTES", 1024)
    response = await client.post("/process/pdf", headers=AUTH_HEADERS,
                                 files={"file": ("file.pdf", b"%PDF-" + b"x" * 70000, "application/pdf")})
    assert response.status_code == 413
    assert response.json()["success"] is False


@pytest.mark.anyio
async def test_mode_validation_and_routing(client, monkeypatch):
    from app.services import pdf_processor
    monkeypatch.setattr(pdf_processor, "is_tesseract_available", lambda: True)
    monkeypatch.setattr(pdf_processor, "ocr_page", lambda page, mode: "recognized " + mode)
    for mode in ["hin", "spa", "handwriting", "../bad"]:
        response = await client.post("/process/pdf", headers=AUTH_HEADERS,
                                     data={"ocr_mode": mode},
                                     files={"file": ("scan.pdf", _make_image_pdf(1), "application/pdf")})
        if mode == "../bad":
            assert response.status_code == 400
        else:
            assert response.json()["text"] == "recognized " + mode


@pytest.mark.anyio
async def test_image_ocr_is_authenticated(client, monkeypatch):
    import io
    from PIL import Image
    from app.services import ocr_service
    monkeypatch.setattr(ocr_service, "read_image", lambda image, mode: mode)
    stream = io.BytesIO()
    Image.new("RGB", (24, 24)).save(stream, format="PNG")
    files = {"file": ("photo.png", stream.getvalue(), "image/png")}
    assert (await client.post("/process/image", files=files)).status_code == 401
    result = await client.post("/process/image", files=files, headers=AUTH_HEADERS,
                               data={"ocr_mode": "handwriting"})
    assert result.json() == {"text": "handwriting"}
