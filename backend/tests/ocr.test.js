jest.mock("axios", () => ({ post: jest.fn() }));
const axios = require("axios");
const { extractTextWithPython } = require("../services/pythonPdfService");

function extract(data) {
  axios.post.mockResolvedValueOnce({ data });
  return extractTextWithPython(__filename);
}

test("short scans keep their OCR content and page numbers", async () => {
  const result = await extract({ success: true, text: "Meet at Cedar Park", ocr_pages: [1] });
  expect(result.ocr_pages).toEqual([1]);
  expect(result.text).toBe("Meet at Cedar Park");
});

test("blank PDFs do not produce empty indexes or repeated OCR attempts", async () => {
  await expect(extract({ success: true, text: "  " })).rejects.toBeInstanceOf(
    require("bullmq").UnrecoverableError
  );
});

test("missing OCR cannot silently discard scanned pages from a mixed PDF", async () => {
  await expect(extract({
    text: "Native introduction",
    diagnostics: { tesseract_available: false, pages_with_no_text: 1 },
  })).rejects.toThrow("OCR unavailable");
});
