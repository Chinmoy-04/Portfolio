/*
  Checks src/content/projects.ts before a build, so a broken entry fails here
  with a clear message instead of silently in the browser.

    npm run check:projects        (also runs before every `npm run build`)
*/
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { projects } from "../src/content/projects.ts";

const root = join(import.meta.dirname, "..");
const errors = [];

/*
  Names registered in an engine file's `export const <list> = { ... }`. Read as
  text, because the engine's own imports only resolve inside Next.js.
*/
function registered(file, list) {
  const code = readFileSync(join(root, "src/engine/particles", file), "utf8");
  const body = code.match(new RegExp(`export const ${list} = \\{([^}]*)\\}`))?.[1] ?? "";
  return [...body.matchAll(/^\s*"?([\w-]+)"?\s*[:,]/gm)].map((m) => m[1]);
}
const ids = {
  shape: registered("shapes/index.ts", "shapes"),
  generator: registered("generators.ts", "generators"),
};
const seen = new Set();

for (const p of projects) {
  const at = `"${p.slug}"`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug))
    errors.push(`${at}: slug must be lowercase words joined by hyphens`);
  if (seen.has(p.slug)) errors.push(`${at}: slug is used by more than one project`);
  seen.add(p.slug);

  if (p.image) {
    const { file, alt } = p.image;
    if (!alt?.trim()) errors.push(`${at}: image needs an alt text that says what it shows`);
    if (!existsSync(join(root, "src/content/screenshots", file)))
      errors.push(`${at}: image ${file} not found (expected src/content/screenshots/${file})`);
  }

  for (const { label, value, compare } of p.metrics ?? []) {
    if (!compare) continue;
    const [min, max] = compare.scale;
    for (const end of [compare.from, compare.to])
      if (end.value < min || end.value > max)
        errors.push(
          `${at}: metric "${label}": ${end.label} (${end.value}) is outside its scale, ${min} to ${max}`,
        );
    // The drawn number and the written one must agree ("−0.29" uses a real minus sign).
    for (const [text, number] of [
      [value, compare.to.value],
      [compare.from.text, compare.from.value],
    ])
      if (parseFloat(text.replace("−", "-")) !== number)
        errors.push(`${at}: metric "${label}" says "${text}" but draws ${number}`);
  }

  if (!p.hero) continue;
  const emblem = p.hero.emblem;
  if (!emblem) {
    errors.push(`${at}: hero has no emblem. { kind: "text" } is enough, or delete the hero block`);
    continue;
  }
  if (ids[emblem.kind] && !ids[emblem.kind].includes(emblem.id))
    errors.push(
      `${at}: there is no ${emblem.kind} called "${emblem.id}". Use one of: ${ids[emblem.kind].join(", ")}`,
    );
  if (!["shape", "generator", "svg", "text"].includes(emblem.kind))
    errors.push(
      `${at}: emblem kind "${emblem.kind}" does not work. Use "text", "svg", "shape" or "generator"`,
    );
  if (emblem.kind !== "svg") continue;

  if (!emblem.src) {
    errors.push(`${at}: the svg emblem has no src, for example "/emblems/${p.slug}.svg"`);
    continue;
  }
  const file = join(root, "public", emblem.src);
  if (!emblem.src.startsWith("/") || !existsSync(file)) {
    errors.push(`${at}: emblem ${emblem.src} not found (expected public${emblem.src})`);
    continue;
  }
  const svg = readFileSync(file, "utf8");

  const viewBox = svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/);
  const [, , w, h] = viewBox
    ? viewBox[1]
        .trim()
        .split(/[\s,]+/)
        .map(Number)
    : [];
  if (!viewBox) errors.push(`${at}: ${emblem.src} has no viewBox`);
  else if (w !== h) errors.push(`${at}: ${emblem.src} viewBox is ${w}×${h}, it must be square`);

  const accent = p.hero.accentRegion;
  if (accent && !new RegExp(`\\bid="${accent}"`).test(svg))
    errors.push(`${at}: accentRegion "${accent}" has no matching id="${accent}" in ${emblem.src}`);
}

if (errors.length) {
  console.error(`projects.ts has ${errors.length} problem(s):\n  ${errors.join("\n  ")}`);
  process.exitCode = 1;
} else {
  console.log(
    `projects.ts OK: ${projects.length} projects, ${projects.filter((p) => p.hero).length} in the hero.`,
  );
}
