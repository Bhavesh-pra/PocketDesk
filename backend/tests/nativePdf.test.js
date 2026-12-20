const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const nativePdf = require("../services/nativePdf");
const { splitIntoChunks } = require("../services/pdfService");

function fixture(lines) {
  const stream = "BT /F1 10 Tf 45 750 Td 15 TL " + lines.map(s => "(" + s + ") Tj T*").join(" ") + " ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  objects.forEach((value, i) => {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += (i + 1) + " 0 obj\n" + value + "\nendobj\n";
  });
  return pdf + xref + "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + pdf.length + "\n%%EOF\n";
}

test("PDFium reads a multi-chunk PDF locally and defers empty pages to OCR", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "pd-test-"));
  const file = path.join(directory, "fixture.pdf");
  try {
    const lines = Array.from({ length: 44 }, (_, i) =>
      "Section " + i + " Botanical records list greenhouse moisture levels and watering cycles."
    );
    await fs.writeFile(file, fixture(lines));
    const chunks = splitIntoChunks(await nativePdf(file));
    expect(chunks.length).toBe(4);
    expect(chunks.at(-1)).toContain(lines.at(-1));
    await fs.writeFile(file, fixture([]));
    expect(await nativePdf(file)).toBeNull();
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
