import API from "./api";
import { isAxiosError } from "axios";

export const uploadError = (error: unknown) =>
  (isAxiosError(error) && (error.response?.data?.error || error.response?.data?.message)) ||
  (error instanceof Error ? error.message : "Upload failed");

export async function waitForJob(id: string, signal?: AbortSignal) {
  for (let i = 0; i < 180; i++) {
    signal?.throwIfAborted();
    await new Promise(resolve => setTimeout(resolve, i < 10 ? 1500 : 5000));
    const { data } = await API.get("/files/jobs/" + id, { signal });
    if (data.state === "completed") return data;
    if (data.state === "failed") throw new Error("File processing failed");
  }
  throw new Error("Processing is taking longer than expected. Check back later.");
}
