export interface Source {
  number: number;
  sourceId: string;
  sourceName: string;
  sourceType: string;
  chunkIndex: number;
  digest: string;
}

export interface Answer {
  content: string;
  model?: string;
  sources?: Source[];
}

export async function readAnswer(response: Response, update: (content: string) => void): Promise<Answer> {
  if (!response.body) throw new Error("No response received.");
  const structured = response.headers.get("content-type")?.includes("application/x-ndjson");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let content = "";
  let result: Answer | undefined;
  let last = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (structured) {
        const lines = (buffer + value).split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.result) result = event.result;
          else content += event.token || "";
        }
      } else {
        content += value;
      }
      if (!result && Date.now() - last >= 50) {
        update(content);
        last = Date.now();
      }
    }
    if (!structured) return { content };
    if (!result?.content || buffer.trim()) throw new Error("The answer was interrupted. Please try again.");
    return result;
  } finally {
    reader.releaseLock();
  }
}
