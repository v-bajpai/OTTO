import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import superjson from "superjson";
import { DEMO_SITE } from "./demoSite";
import { claimGuestData, switchProfile, GUEST } from "./profile";

export type User = { id: string; name: string; email: string };
type Credentials = { email: string; password: string };
const GUEST_FLAG = "guest-visit";

async function request(body?: unknown): Promise<User | null> {
  const response = await fetch(
    "/_api/auth",
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  let data: { user?: User | null; error?: string };
  try {
    data = superjson.parse(await response.text());
  } catch {
    throw new Error("Could not reach OTTO. Try again.");
  }
  if (!response.ok) throw new Error(data.error || "Could not log in.");
  return data.user ?? null;
}

const AuthState = createContext<{
  user: User | null;
  guest: boolean;
  ready: boolean;
  login: (c: Credentials, next: string) => Promise<void>;
  signup: (c: Credentials & { name: string }, next: string) => Promise<void>;
  logout: () => Promise<void>;
  exploreAsGuest: () => void;
} | null>(null);

export function useAuth() {
  const value = useContext(AuthState);
  if (!value) throw new Error("Auth provider is missing.");
  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(DEMO_SITE),
    [guest, setGuest] = useState(() => {
      if (DEMO_SITE) return true;
      try {
        return sessionStorage.getItem(GUEST_FLAG) === "1";
      } catch {
        return false;
      }
    });
  useEffect(() => {
    if (DEMO_SITE) return;
    let active = true;
    request()
      .then((found) => {
        if (!active) return;
        try {
          switchProfile(found?.id || GUEST, localStorage);
        } catch {
          /* Browser storage is unavailable, so there is nothing saved to separate. */
        }
        setUser(found);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  function setGuestFlag(on: boolean) {
    try {
      if (on) sessionStorage.setItem(GUEST_FLAG, "1");
      else sessionStorage.removeItem(GUEST_FLAG);
    } catch {}
    setGuest(on);
  }
  // Changing account reloads the page so no in-memory data crosses over.
  return (
    <AuthState.Provider
      value={{
        user,
        guest,
        ready,
        login: async (credentials, next) => {
          await request({ action: "login", ...credentials });
          setGuestFlag(false);
          window.location.assign(next);
        },
        signup: async (details, next) => {
          const created = await request({ action: "signup", ...details });
          try {
            if (created) claimGuestData(created.id, localStorage);
          } catch {}
          setGuestFlag(false);
          window.location.assign(next);
        },
        logout: async () => {
          await request({ action: "logout" });
          setGuestFlag(false);
          window.location.assign("/");
        },
        exploreAsGuest: () => setGuestFlag(true),
      }}
    >
      {children}
    </AuthState.Provider>
  );
}
