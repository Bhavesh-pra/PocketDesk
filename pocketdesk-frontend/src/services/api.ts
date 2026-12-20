import axios from "axios";

const isLocalhostUrl = (url?: string): boolean => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  } catch {
    return url.includes("localhost") || url.includes("127.0.0.1");
  }
};

const getBaseApiUrl = (): string => {
  const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
  const defaultDevApiUrl = "http://localhost:5000";
  if (import.meta.env.DEV) {
    // In development:
    // 1. Explicitly reject any production Render URLs
    // 2. Only allow configured development URL if it is also localhost
    // 3. Otherwise default to http://localhost:5000
    if (configuredApiUrl && !configuredApiUrl.includes("onrender.com") && isLocalhostUrl(configuredApiUrl)) {
      return configuredApiUrl;
    }
    return defaultDevApiUrl;
  }

  if (["www.pocketdesk.in", "pocketdesk.in"].includes(window.location.hostname)) return window.location.origin;
  return configuredApiUrl || window.location.origin;
};

const rawApiUrl = getBaseApiUrl();
export const API_BASE_URL = `${rawApiUrl.replace(/\/+$/, "")}/api`;

const API = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true
});

let accessToken: string | null = null;

export const getAccessToken = () => accessToken;

export const setAccessToken = (token: string) => {
  accessToken = token;
};

export const clearAccessToken = () => {
  accessToken = null;
};

API.interceptors.request.use((req) => {
  if (accessToken) {
    req.headers.Authorization = `Bearer ${accessToken}`;
  }
  return req;
});

let pending: Promise<{accessToken: string; email: string; role: string}> | undefined;

async function requestRefresh() {
  const { data } = await axios.post(API_BASE_URL + "/auth/refresh", {}, { withCredentials: true });
  setAccessToken(data.accessToken);
  return data;
}

export function refreshSession() {
  // Tabs share an HTTP-only cookie. Serialize rotation across tabs where supported.
  pending ??= (globalThis.navigator?.locks
    ? navigator.locks.request("pocketdesk-refresh", requestRefresh)
    : requestRefresh()).finally(() => { pending = undefined; });
  return pending;
}

export async function logoutSession() {
  await pending?.catch(() => undefined);
  clearAccessToken();
  await API.post("/auth/logout");
}

export async function renewToken(previous: string | null) {
  if (previous === accessToken && previous) {
    try {
      await refreshSession();
    } catch (error) {
      if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) {
        clearAccessToken();
        if (window.location.pathname !== "/login") window.location.replace("/login");
      }
      throw error;
    }
  }
  return accessToken;
}

API.interceptors.response.use(response => response, async error => {
  const request = error.config;
  if (error.response?.status === 401 && request && !request._retry &&
      !request.url?.includes("/auth/") && accessToken) {
    request._retry = true;
    if (request.headers.Authorization === "Bearer " + accessToken) await renewToken(accessToken);
    if (accessToken) return API(request);
  }
  throw error;
});

export default API;
