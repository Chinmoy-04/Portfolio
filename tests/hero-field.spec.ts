import { expect, type Page, test } from "@playwright/test";
import { heroProjects } from "../src/content/projects";

/*
  What the particle field shows behind the opening, between chapters and on the
  way to the project list. Works for any number of chapters.
*/

type Clip = { x: number; y: number; width: number; height: number };

const canvas = (page: Page) => page.locator(".hero-canvas");

/** Share of the clip's pixels that are clearly lit, in percent. Lone faint specks do not count. */
async function light(page: Page, clip: Clip) {
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (png) => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${png}`)).blob(),
    );
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    let lit = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 70) lit++;
    return (lit / (data.length / 4)) * 100;
  }, png);
}

/** A clip with less light than this reads as empty; the field gives 5 or more */
const LIT = 1.5;

/** True when the hero's field shows anything inside the clip: hiding it changes the picture. */
async function draws(page: Page, clip: Clip) {
  const shown = await page.screenshot({ clip });
  await canvas(page).evaluate((el) => (el.style.visibility = "hidden"));
  const hidden = await page.screenshot({ clip });
  await canvas(page).evaluate((el) => (el.style.visibility = ""));
  return !shown.equals(hidden);
}

/** The strip between the top bar and the headline, away from the rail. */
async function aboveHeadline(page: Page): Promise<Clip> {
  const name = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  const { width } = page.viewportSize()!;
  return { x: 0, y: 80, width: width * 0.8, height: name.y - 90 };
}

/** Jumps to where a chapter's shape is complete, or `screens` further on. */
const jumpToChapter = (page: Page, slug: string, screens = 0) =>
  page.evaluate(
    ([slug, screens]) => {
      const top = document.getElementById(`chapter-${slug}`)!.getBoundingClientRect().top;
      window.scrollTo({
        top: window.scrollY + top + Number(screens) * window.innerHeight,
        behavior: "instant",
      });
    },
    [slug, screens] as const,
  );

test("a landscape lives behind the headline once the opening is over", async ({ page }) => {
  await page.goto("/?intro=counter&enter=none");
  await expect(page.locator("html")).toHaveAttribute("data-intro-revealed", "", {
    timeout: 12_000,
  });
  const clip = await aboveHeadline(page);
  // The digits have dissolved, and what is left has settled.
  await page.waitForTimeout(3000);
  await expect.poll(() => light(page, clip), { timeout: 15_000 }).toBeGreaterThan(LIT);
  const before = await page.screenshot({ clip });
  await expect
    .poll(async () => before.equals(await page.screenshot({ clip })), { timeout: 15_000 })
    .toBe(false);
});

test("under reduced motion the landscape is there and stands still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?intro=none");
  // The poster holds the place until the field is ready.
  await expect(page.locator(".hero-poster")).toHaveCSS("opacity", "0", { timeout: 15_000 });
  const clip = await aboveHeadline(page);
  await expect.poll(() => light(page, clip)).toBeGreaterThan(LIT);
  const before = await page.screenshot({ clip });
  await page.waitForTimeout(700);
  expect(before.equals(await page.screenshot({ clip }))).toBe(true);
});

test("shapes stay clear of the progress rail", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no rail");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?intro=none");
  await expect(page.locator(".hero-poster")).toHaveCSS("opacity", "0", { timeout: 15_000 });
  for (const width of [1440, 1200, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    const rail = (await page.locator(".hero-rail .rail-bar").first().boundingBox())!;
    // The active tick is 36 px wide; the box shown is the short one.
    const clip = { x: rail.x + rail.width - 36, y: 100, width: 36, height: 660 };
    // Shapes alternate sides, starting on the right, where the rail is.
    for (const project of heroProjects.filter((_, i) => i % 2 === 0)) {
      await jumpToChapter(page, project.slug);
      await expect
        .poll(() => draws(page, clip), { message: `${project.name} at ${width} px` })
        .toBe(false);
    }
  }
});

test("shapes on the left are not cut off by the window", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones centre every shape");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?intro=none");
  await expect(page.locator(".hero-poster")).toHaveCSS("opacity", "0", { timeout: 15_000 });
  const clip = { x: 0, y: 100, width: 12, height: 760 };
  for (const project of heroProjects.filter((_, i) => i % 2 === 1)) {
    // Just after the shape has formed, where it is turned the most.
    await jumpToChapter(page, project.slug, -0.38);
    await expect.poll(() => draws(page, clip), { message: project.name }).toBe(false);
  }
});

test("the field never goes blank between chapters, nor on the way to the list", async ({
  page,
}) => {
  await page.goto("/?intro=none");
  await expect(page.locator(".hero-poster")).toHaveCSS("opacity", "0", { timeout: 15_000 });
  const { width, height } = page.viewportSize()!;
  const last = heroProjects[heroProjects.length - 1];

  // Chapters are two screens long and anchored just past their middle.
  if (heroProjects.length > 1) {
    await jumpToChapter(page, heroProjects[0].slug, 0.9);
    const middle = { x: 0, y: 100, width: width * 0.8, height: height - 200 };
    await expect.poll(() => light(page, middle)).toBeGreaterThan(LIT);
  }
  // The end of the last chapter, then with the list half up the screen.
  await jumpToChapter(page, last.slug, 0.9);
  const ground = { x: 0, y: height * 0.4, width, height: height * 0.3 };
  await expect.poll(() => light(page, ground)).toBeGreaterThan(LIT);
  await jumpToChapter(page, last.slug, 1.4);
  const top = { x: 0, y: 80, width, height: height * 0.3 };
  await expect.poll(() => light(page, top)).toBeGreaterThan(LIT);
});
