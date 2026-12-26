/*
  Checks src/content/projects.ts before a build, so a broken entry fails here
  with a clear message instead of silently in the browser.

    npm run check:projects        (also runs before every `npm run build`)

  Generator ids are checked by TypeScript, not here.
*/
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
// Installed with Next.js, which uses it to resize images.
import sharp from "sharp";
import { projects } from "../src/content/projects.ts";

const root = join(import.meta.dirname, "..");
const errors = [];
const seen = new Set();

for (const p of projects) {
  const at = `"${p.slug}"`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug))
    errors.push(`${at}: slug must be lowercase words joined by hyphens`);
  if (seen.has(p.slug)) errors.push(`${at}: slug is used by more than one project`);
  seen.add(p.slug);

  if (p.image) {
    const { src, alt, width, height } = p.image;
    const file = join(root, "public", src);
    if (!alt.trim()) errors.push(`${at}: image needs an alt text that says what it shows`);
    if (!src.startsWith("/") || !existsSync(file))
      errors.push(`${at}: image ${src} not found (expected public${src})`);
    else {
      const real = await sharp(file).metadata();
      if (real.width !== width || real.height !== height)
        errors.push(
          `${at}: image ${src} is ${real.width}×${real.height} pixels, but the entry says ${width}×${height}`,
        );
    }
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

  const emblem = p.hero?.emblem;
  if (emblem?.kind !== "svg") continue;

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
