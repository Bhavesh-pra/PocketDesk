import { afterEach, expect, it, vi } from "vitest";
import axios from "axios";
import { clearAccessToken, getAccessToken, renewToken, setAccessToken } from "./api";

afterEach(() => {
  clearAccessToken();
  vi.restoreAllMocks();
});

it("coalesces refreshes and ignores a late 401 for an older token", async () => {
  setAccessToken("old");
  const request = vi.spyOn(axios, "post").mockResolvedValue({data:{accessToken:"new"}});
  expect(await Promise.all([renewToken("old"),renewToken("old")])).toEqual(["new","new"]);
  expect(await renewToken("old")).toBe("new");
  expect(request).toHaveBeenCalledTimes(1);
  expect(getAccessToken()).toBe("new");
});

it("clears a failed refresh promise so a network failure can be retried", async () => {
  setAccessToken("current");
  const request = vi.spyOn(axios, "post").mockRejectedValueOnce(new Error("network"))
    .mockResolvedValueOnce({data:{accessToken:"retried"}});
  await expect(renewToken("current")).rejects.toThrow("network");
  expect(await renewToken("current")).toBe("retried");
  expect(request).toHaveBeenCalledTimes(2);
});
