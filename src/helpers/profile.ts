// Plans, chats and drafts live in this browser. Give each account its own set, so
// logging in on a shared computer never shows someone else's.
const CURRENT = "otto-profile";
const STASH = "otto-profile-data:";
export const GUEST = "guest";

const ownKeys = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)!).filter(
    (key) =>
      key.startsWith("otto") && key !== CURRENT && !key.startsWith(STASH),
  );
export function switchProfile(id: string, storage: Storage) {
  const current = storage.getItem(CURRENT) || GUEST;
  if (current === id) return;
  const keys = ownKeys(storage);
  storage.setItem(
    STASH + current,
    JSON.stringify(
      Object.fromEntries(keys.map((key) => [key, storage.getItem(key)])),
    ),
  );
  for (const key of keys) storage.removeItem(key);
  const saved = storage.getItem(STASH + id);
  if (saved)
    for (const [key, value] of Object.entries(JSON.parse(saved)))
      storage.setItem(key, String(value));
  storage.removeItem(STASH + id);
  storage.setItem(CURRENT, id);
}
// A new account keeps whatever its owner made while exploring as a guest.
export function claimGuestData(id: string, storage: Storage) {
  if ((storage.getItem(CURRENT) || GUEST) !== GUEST) return;
  storage.setItem(CURRENT, id);
  // Guests are always on the sample month; a new account should open on the sandbox.
  storage.removeItem("otto-data-source");
}
