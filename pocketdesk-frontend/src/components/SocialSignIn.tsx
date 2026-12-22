import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Github } from "lucide-react";
import API from "../services/api";

const labels = { google: "Google", github: "GitHub" };
type Provider = keyof typeof labels;
interface Options { providers: Provider[]; connected?: Provider[] }

const notices = new Map([
  ["existing", "This email already has a workspace. Sign in as usual, then connect the provider under Sign-in methods on Home."],
  ["unverified", "Use an account with a verified primary email."],
  ["disabled", "This PocketDesk account is deactivated."],
  ["cancelled", "Sign-in cancelled. You can try again."],
  ["expired", "Your sign-in request expired. Start again in this browser."],
  ["mismatch", "Choose a provider account with your PocketDesk email that isn’t linked elsewhere."],
  ["failed", "Couldn’t finish sign-in. Please try again."],
]);

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.909c1.702-1.567 2.683-3.875 2.683-6.614Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.957-2.181l-2.909-2.258c-.806.54-1.837.859-3.048.859-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.964 10.709A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.96H.957A9 9 0 0 0 0 9c0 1.452.348 2.827.957 4.041l3.007-2.332Z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.346l2.582-2.582C13.463.892 11.426 0 9 0A9 9 0 0 0 .957 4.959L3.964 7.29C4.672 5.164 6.656 3.58 9 3.58Z" />
    </svg>
  );
}

export default function SocialSignIn({ connect = false }: { connect?: boolean }) {
  const [params] = useSearchParams();
  const [options, setOptions] = useState<Options>({ providers: [] });
  const [busy, setBusy] = useState<Provider>();
  const [error, setError] = useState("");
  const notice = error || notices.get(params.get("social") || "");

  useEffect(() => {
    const controller = new AbortController();
    API.get<Options>(connect ? "/auth/connections" : "/auth/providers", { signal: controller.signal })
      .then(({ data }) => {
        if (Array.isArray(data.providers)) setOptions(data);
      })
      .catch(() => { /* Email sign-in stays available during provider outages. */ });
    const restore = () => setBusy(undefined);
    window.addEventListener("pageshow", restore);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", restore);
    };
  }, [connect]);

  async function start(provider: Provider) {
    setBusy(provider);
    setError("");
    try {
      const { data } = await API.post<{ url: string }>(`/auth/oauth/${provider}/${connect ? "link" : "start"}`);
      window.location.assign(data.url);
    } catch {
      setBusy(undefined);
      setError("Couldn’t start sign-in. Refresh the page and try again.");
    }
  }

  if (!options.providers.length && !notice) return null;
  return (
    <section aria-label="Sign-in methods" className="space-y-3">
      {connect && <div>
        <h2 className="font-semibold text-white">Sign-in methods</h2>
        <p className="text-sm text-neutral-400 mt-1">Connect an account with the same email as your workspace.</p>
      </div>}
      <div className={connect ? "flex flex-wrap gap-3" : "grid gap-3"}>
        {options.providers.map(provider => {
          const connected = options.connected?.includes(provider);
          return (
            <button type="button" key={provider} disabled={!!busy || connected}
              onClick={() => start(provider)}
              className="flex items-center justify-center gap-3 rounded-lg border border-neutral-400 bg-white px-4 py-3 text-sm font-medium text-neutral-800 hover:bg-neutral-100 disabled:opacity-80">
              {provider === "google" ? <GoogleIcon /> : <Github size={18} />}
              {connected ? <>{labels[provider]} connected <Check size={16} /></>
                : busy === provider ? "Opening " + labels[provider] + "…"
                : (connect ? "Connect " : "Continue with ") + labels[provider]}
            </button>
          );
        })}
      </div>
      {notice && <p role="status" className="text-sm text-amber-200">{notice}</p>}
      {!connect && options.providers.length > 0 && (
        <div className="flex items-center gap-3 pt-3 text-sm text-neutral-400">
          <hr className="flex-1 border-neutral-700" />or use email<hr className="flex-1 border-neutral-700" />
        </div>
      )}
    </section>
  );
}
