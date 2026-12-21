import { expect, test } from "vitest";
import { readAnswer } from "./chatStream";

const headers = { "Content-Type": "application/x-ndjson" };

test("handles split UTF-8, JSON lines and final source metadata", async () => {
  const result = { content: "📕 [S1]", sources: [{ number: 1 }], model: "test" };
  const bytes = new TextEncoder().encode('{"token":"📕"}\n' + JSON.stringify({ result }) + "\n");
  const response = new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  }), { headers });
  expect(await readAnswer(response, () => {})).toEqual(result);
});

test("requires the final event on structured streams and supports legacy plain text", async () => {
  await expect(readAnswer(new Response('{"token":"half"}\n', { headers }), () => {})).rejects.toThrow("interrupted");
  expect(await readAnswer(new Response("legacy"), () => {})).toEqual({ content: "legacy" });
});
