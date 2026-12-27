import { expect, type Page, test } from "@playwright/test";
import { profile } from "../src/content/profile";
import { domainLabels, projects } from "../src/content/projects";
import { usesSkill } from "../src/content/skills";

/** A skill that some of the projects used, not all of them */
const skill = profile.stack
  .flatMap((group) => group.items as readonly string[])
  .find((name) => {
    const uses = projects.filter((p) => usesSkill(p, name)).length;
    return uses > 1 && uses < projects.length;
  })!;
const withSkill = projects.filter((p) => usesSkill(p, skill));

const rows = (page: Page) => page.locator("#projects .project-row:visible");
const caption = (page: Page) => page.locator("[data-figure-caption]");

test("a field narrows the list, and All brings it back", async ({ page }) => {
  await page.goto("/?intro=none#projects");
  const { domain } = projects[projects.length - 1];
  const filters = page.getByRole("group", { name: "Filter projects" });
  await filters.getByRole("button", { name: domainLabels[domain] }).click();
  await expect(rows(page)).toHaveCount(projects.filter((p) => p.domain === domain).length);
  await filters.getByRole("button", { name: /^All/ }).click();
  await expect(rows(page)).toHaveCount(projects.length);
});

test("a skill lists the projects that used it, and a project link brings all back", async ({
  page,
}) => {
  await page.goto("/?intro=none#stack");
  const link = page.locator("#stack").getByRole("link", { name: `${skill}: used in` });
  await expect(link).toHaveAccessibleName(
    `${skill}: used in ${withSkill.map((p) => p.name).join(", ")}`,
  );
  await link.click();
  await expect(rows(page)).toHaveCount(withSkill.length);
  await expect(page.getByRole("heading", { name: "Projects", level: 2 })).toBeInViewport();

  const other = projects.find((p) => !usesSkill(p, skill))!;
  await page.evaluate((slug) => (location.hash = `p-${slug}`), other.slug);
  await expect(rows(page)).toHaveCount(projects.length);
  await expect(page.locator(`#p-${other.slug} h3 button`)).toBeInViewport();
});

test("skills count only what a project's stack names", () => {
  const using = (stack: string[]) => ({ ...projects[0], stack });
  expect(usesSkill(using(["React + TypeScript"]), "React")).toBe(true);
  expect(usesSkill(using(["Ultralytics YOLO11n"]), "Ultralytics YOLO")).toBe(true);
  expect(usesSkill(using(["PostgreSQL"]), "SQL")).toBe(true);
  expect(usesSkill(using(["React", "PyTorch"]), "R and tidyverse")).toBe(false);
});

test("every project named in About exists", async ({ page }) => {
  await page.goto("/?intro=none");
  const links = page.locator("#about a[href^='#p-']");
  expect(await links.count()).toBeGreaterThan(0);
  for (const href of await links.evaluateAll((all) => all.map((a) => a.getAttribute("href")!)))
    await expect(page.locator(href)).toBeAttached();
});

test("the figure shows the project that is read or pointed at", async ({ page, isMobile }) => {
  test.skip(isMobile, "no column on narrow screens");
  await page.goto("/?intro=none#projects");
  await expect(caption(page)).toHaveText(projects[0].name, { timeout: 20_000 });
  await expect(page.locator("[data-figure-slot='column'] canvas")).toBeVisible();

  const second = page.locator(`#p-${projects[1].slug}`);
  await second.locator("h3").hover();
  await expect(caption(page)).toHaveText(projects[1].name);
  await expect(second).toHaveAttribute("data-current", "");

  // On the way to turn it, and while it is turned, it stays.
  // It can be turned once it has gathered.
  await page.waitForTimeout(1500);
  const box = (await page.locator("[data-figure-slot='column']").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator("[data-figure-hint]")).toBeHidden();
  await expect(caption(page)).toHaveText(projects[1].name);
});

test("on a phone the figure stands in the open row, then in Contact", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "narrow screens only");
  await page.goto(`/?intro=none#p-${projects[1].slug}`);
  const canvas = page.locator(".figure-stage canvas");
  await expect(page.locator(`#p-${projects[1].slug}`).locator(".figure-stage canvas")).toBeVisible({
    timeout: 20_000,
  });
  await page.evaluate(() => window.scrollTo({ top: 1e6, behavior: "instant" }));
  await expect(page.locator("#contact .figure-stage canvas")).toBeVisible();
  await expect(canvas).toHaveCount(1);
});

test("without WebGL nothing is left empty for the figure", async ({ page }) => {
  await page.goto(`/?webgl=0#p-${projects[0].slug}`);
  await expect(page.locator(`#p-${projects[0].slug} h3 button`)).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  for (const slot of await page.locator(".figure-slot, .figure-caption").all())
    await expect(slot).toBeHidden();
  await expect(page.locator(".figure-stage")).toHaveCount(0);
});

test("the email can be copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/?intro=none#contact");
  await page.getByRole("button", { name: "Copy email" }).click();
  await expect(page.getByRole("button", { name: "Email copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(profile.links.email);
});
