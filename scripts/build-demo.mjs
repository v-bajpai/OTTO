// Builds the public demo for GitHub Pages into dist/demo. It needs no server.
import { copyFile, rm, writeFile } from "node:fs/promises";
import { build } from "vite";

process.env.VITE_DEMO_SITE = "1";
const out = "dist/demo";
await build({ base: "/OTTO/", build: { outDir: out, emptyOutDir: true } });
await rm(`${out}/logo-options`, { recursive: true, force: true });
// GitHub Pages serves overview.html at /overview, so every page opens directly.
const pages = ["overview", "simulation", "grow", "future-you", "approvals", "subscriptions", "chat", "404"];
await Promise.all(pages.map((page) => copyFile(`${out}/index.html`, `${out}/${page}.html`)));
await writeFile(`${out}/.nojekyll`, "");
