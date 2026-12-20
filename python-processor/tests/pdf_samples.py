import io
import pypdfium2 as pdfium
from PIL import Image, ImageDraw

def _make_page_bytes(text: str) -> bytes:
    stream_content = f"BT /F1 12 Tf 72 712 Td ({text}) Tj ET\n"
    stream_bytes = stream_content.encode("utf-8")
    return (
        f"%PDF-1.4\n"
        f"1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj\n"
        f"2 0 obj <</Type /Pages /Kids [3 0 R] /Count 1>> endobj\n"
        f"3 0 obj <</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources <</Font <</F1 5 0 R>>>>>> endobj\n"
        f"4 0 obj <</Length {len(stream_bytes)}>> stream\n"
        f"{stream_content}"
        f"endstream\n"
        f"endobj\n"
        f"5 0 obj <</Type /Font /Subtype /Type1 /BaseFont /Helvetica>> endobj\n"
        f"xref\n0 6\n0000000000 65535 f \n"
        f"trailer <</Size 6 /Root 1 0 R>>\n"
        f"startxref\n0\n%%EOF"
    ).encode("utf-8")


def _make_text_pdf(pages: int = 5, chars_per_page: int = 200) -> bytes:
    """Create a PDF with native (embedded) text on every page."""
    doc = pdfium.PdfDocument.new()
    for i in range(pages):
        text = f"Page {i + 1}. " + ("Lorem ipsum dolor sit amet. " * (chars_per_page // 28))
        page_pdf = pdfium.PdfDocument(_make_page_bytes(text))
        doc.import_pages(page_pdf)
        page_pdf.close()
    buf = io.BytesIO()
    doc.save(buf)
    doc.close()
    return buf.getvalue()


def _make_image_pdf(pages: int = 2) -> bytes:
    """Create a PDF where each page is a rasterised image of text."""
    images = []
    for i in range(pages):
        img = Image.new("RGB", (612, 792), color=(255, 255, 255))
        d = ImageDraw.Draw(img)
        d.text((72, 200), f"Scanned page {i + 1}: This text should only be recoverable via OCR.", fill=(0, 0, 0))
        images.append(img)
    buf = io.BytesIO()
    images[0].save(buf, format="PDF", save_all=True, append_images=images[1:])
    return buf.getvalue()


def _make_mixed_pdf(text_pages: int = 3, image_pages: int = 2) -> bytes:
    """Create a PDF with a mix of native-text pages and image-only pages."""
    doc = pdfium.PdfDocument.new()
    for i in range(text_pages):
        text = f"Native text page {i + 1}. " + ("The quick brown fox jumps over the lazy dog. " * 6)
        page_pdf = pdfium.PdfDocument(_make_page_bytes(text))
        doc.import_pages(page_pdf)
        page_pdf.close()

    img_bytes = _make_image_pdf(image_pages)
    img_pdf = pdfium.PdfDocument(img_bytes)
    doc.import_pages(img_pdf)
    img_pdf.close()

    buf = io.BytesIO()
    doc.save(buf)
    doc.close()
    return buf.getvalue()


# ---------------------------------------------------------------------------
