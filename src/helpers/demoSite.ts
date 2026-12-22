// True only in the public demo build (npm run build:demo), which has no server.
// It always uses the sample month, so logins and sandbox transfers are hidden.
export const DEMO_SITE = import.meta.env?.VITE_DEMO_SITE === "1";
