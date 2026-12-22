export const APP_PAGES = [
  "/overview",
  "/simulation",
  "/grow",
  "/future-you",
  "/approvals",
  "/subscriptions",
  "/chat",
];
// Only ever continue to a page of this app, never to an address from the link.
export const nextPage = (value: string | null) =>
  value && APP_PAGES.includes(value) ? value : "/overview";
