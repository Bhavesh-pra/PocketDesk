function splitIntoChunks(text, size = 1200, overlap = 250) {
  if (!Number.isInteger(size) || !Number.isInteger(overlap) || overlap < 0 || overlap >= size)
    throw new RangeError("Invalid chunk size");
  const chunks = [];
  const input = text.trim();
  for (let start = 0; start < input.length;) {
    let end = Math.min(start + size, input.length);
    if (end < input.length) {
      const boundary = Math.max(input.lastIndexOf("\n", end), input.lastIndexOf(" ", end));
      if (boundary > start + Math.max(overlap, size / 2)) end = boundary;
    }
    const value = input.slice(start, end).trim();
    if (value) chunks.push(value);
    if (end === input.length) break;
    start = end - overlap;
  }
  return chunks;
}
module.exports = { splitIntoChunks };
