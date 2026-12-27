import { expect, type Page, test } from "@playwright/test";
import { heroProjects, projects } from "../src/content/projects";

const firstChapter = heroProjects[0];
const lastChapter = heroProjects[heroProjects.length - 1];

test("View projects in the top bar reaches the project list", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Primary" });
  await nav.getByRole("link", { name: "View projects" }).click();
  await expect(page).toHaveURL(/#projects$/);
  await expect(page.getByRole("heading", { name: "Projects", level: 2 })).toBeInViewport();
});

test("a project row expands in place and collapses again", async ({ page }) => {
  await page.goto("/#projects");
  const toggle = page.getByRole("button", { name: /SubspaceAD/ }).first();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const panel = page.getByRole("region", { name: "SubspaceAD details" });
  await expect(panel.getByRole("link", { name: "Live demo" })).toBeVisible();
  await expect(page).toHaveURL(/#p-subspacead$/);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("only one row is open at a time", async ({ page }) => {
  await page.goto("/#projects");
  await page
    .getByRole("button", { name: /^ShopCrew/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: /^PaintOps/ })
    .first()
    .click();
  await expect(page.getByRole("button", { name: /^ShopCrew/ }).first()).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(page.getByRole("button", { name: /^PaintOps/ }).first()).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

test("a #p-<slug> link opens that project", async ({ page }) => {
  await page.goto("/#p-german-air");
  const toggle = page.getByRole("button", { name: /^German Air/ }).first();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(toggle).toBeInViewport();
});

test("project links point at the real repositories", async ({ page }) => {
  await page.goto("/work");
  const panel = page.getByRole("region", { name: "SubspaceAD details" });
  await expect(panel.getByRole("link", { name: "Code" })).toHaveAttribute(
    "href",
    "https://github.com/Chinmoy-04/Subspacead",
  );
});

test("/work shows every project open", async ({ page }) => {
  await page.goto("/work");
  await expect(page.getByRole("heading", { name: "Chinmoy Jyoti Bora", level: 1 })).toBeVisible();
  const regions = page.getByRole("region", { name: / details$/ });
  await expect(regions).toHaveCount(projects.length);
  for (const region of await regions.all()) {
    await expect(region).toHaveAttribute("data-open", "true");
  }
});

test("no page scrolls sideways", async ({ page }) => {
  for (const path of ["/", "/work"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(0);
  }
});

test("the hero has one chapter per project, each linking to its row", async ({ page }) => {
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Introduction" });
  const links = hero.getByRole("link", { name: "Read the project" });
  await expect(links).toHaveCount(heroProjects.length);
  await expect(links.first()).toHaveAttribute("href", `#p-${firstChapter.slug}`);
  await expect(links.last()).toHaveAttribute("href", `#p-${lastChapter.slug}`);
});

test("?intro= picks the opening, and the counter clears by its cap", async ({ page }) => {
  await page.goto("/?intro=none");
  await expect(page.locator("html")).toHaveAttribute("data-intro", "none");
  await expect(page.locator(".intro-counter")).toBeHidden();

  await page.goto("/?intro=counter&enter=none");
  await expect(page.locator("html")).toHaveAttribute("data-intro", "counter");
  // The cap is 3 s; the CSS fallback adds 0.3 s and a 0.5 s fade.
  await expect(page.locator(".intro-counter")).toBeHidden({ timeout: 4500 });
  await expect(page.getByRole("heading", { name: "Chinmoy Jyoti Bora", level: 1 })).toBeVisible();
});

test("without WebGL the hero is just the name, then the project list", async ({ page }) => {
  await page.goto("/?webgl=0");
  await expect(page.locator("html")).not.toHaveAttribute("data-hero", "live");
  await expect(page.locator("html")).toHaveAttribute("data-intro", "none");
  await expect(page.getByRole("heading", { name: "Chinmoy Jyoti Bora", level: 1 })).toBeVisible();
  const hero = page.getByRole("region", { name: "Introduction" });
  await expect(hero.locator("canvas")).toBeHidden();
  await expect(hero.getByRole("article")).toHaveCount(0);
  // The project list starts right after the first screen.
  const projectsTop = await page
    .getByRole("heading", { name: "Projects", level: 2 })
    .evaluate((el) => el.getBoundingClientRect().top / window.innerHeight);
  expect(projectsTop).toBeLessThan(1.5);
});

test("the Enter button holds the counter until pressed", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no Enter button");
  for (const enter of ["before", "after"]) {
    await page.goto(`/?intro=counter&enter=${enter}`);
    const button = page.getByRole("button", { name: "Enter", exact: true });
    await expect(button).toBeVisible({ timeout: 12_000 });
    // Past the cap, the counter is still waiting.
    await page.waitForTimeout(3500);
    await expect(page.locator(".intro-counter")).toBeVisible();
    await button.click();
    await expect(page.locator(".intro-counter")).toBeHidden({ timeout: 8000 });
    await expect(page.getByRole("heading", { name: "Chinmoy Jyoti Bora", level: 1 })).toBeVisible();
  }
});

test("Skip to projects moves keyboard focus to the project list", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard path");
  await page.goto("/?intro=none");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to projects" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  // The filters come first, then the rows.
  await expect(page.locator("#projects button").first()).toBeFocused();
});

test("the Enter button comes right after the top bar in tab order", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard path");
  await page.goto("/?intro=counter&enter=before");
  const enter = page.getByRole("button", { name: "Enter", exact: true });
  await expect(enter).toBeVisible({ timeout: 12_000 });
  // Skip link, name, Sound, CV, View projects, then Enter.
  await page.keyboard.press("Tab", { delay: 0 });
  for (let i = 0; i < 5; i++) await page.keyboard.press("Tab");
  await expect(enter).toBeFocused();
});

test("every project has a heading and a distinct hero link", async ({ page }) => {
  await page.goto("/work");
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(projects.length);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Chinmoy Jyoti Bora", exact: true, level: 1 }),
  ).toBeAttached();
  await expect(
    page.getByRole("link", { name: `Read the project: ${lastChapter.name}` }),
  ).toHaveCount(1);
});

test("View projects while the Enter button waits skips the opening", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no Enter button");
  await page.goto("/?intro=counter&enter=after");
  await expect(page.getByRole("button", { name: "Enter", exact: true })).toBeVisible({
    timeout: 12_000,
  });
  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "View projects" })
    .click();
  await expect(page.getByRole("heading", { name: "Projects", level: 2 })).toBeInViewport();
  await expect(page.locator(".intro-counter")).toBeHidden();
});

test("coming home from /work keeps the live hero", async ({ page }) => {
  await page.goto("/work");
  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "Full site" })
    .click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("data-hero", "live");
  await expect(page.locator(".intro-counter")).toBeHidden();
});

/** Records the scroll position on every frame from now on, in window.__scrolls. */
async function recordScroll(page: Page) {
  await page.evaluate(() => {
    const scrolls: number[] = [];
    Object.assign(window, { __scrolls: scrolls });
    const tick = () => {
      scrolls.push(Math.round(window.scrollY));
      requestAnimationFrame(tick);
    };
    tick();
  });
}

/**
 * Distinct positions the page passed through: the start and the landing, plus one
 * more where the browser's own anchor jump comes first. A glide has dozens.
 */
const scrollStops = (page: Page) =>
  page.evaluate(() => [...new Set((window as unknown as { __scrolls: number[] }).__scrolls)]);

/** Where a target ends up under the top bar: scroll-padding-top, nav height plus 1rem. */
const LANDING = 80;
const topOf = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => Math.round(el.getBoundingClientRect().top));

test("View projects jumps straight to the list, not through the chapters", async ({ page }) => {
  await page.goto("/?intro=none");
  await recordScroll(page);
  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "View projects" })
    .click();
  await expect.poll(() => topOf(page, "#projects")).toBe(LANDING);
  await page.waitForTimeout(500);
  expect(await topOf(page, "#projects")).toBe(LANDING);
  expect((await scrollStops(page)).length).toBeLessThanOrEqual(3);
});

test("a chapter link jumps to its row, also while another row is open", async ({ page }) => {
  await page.goto(`/?intro=none#p-${firstChapter.slug}`);
  // The page's own jump has run once the row is open.
  await expect(page.locator(`#p-${firstChapter.slug} h3 button`)).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect.poll(() => topOf(page, `#p-${firstChapter.slug}`)).toBe(LANDING);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await recordScroll(page);
  const link = page.getByRole("link", { name: `Read the project: ${lastChapter.name}` });
  await link.dispatchEvent("click", { button: 0 });
  await expect.poll(() => topOf(page, `#p-${lastChapter.slug}`)).toBe(LANDING);
  // The row above it has closed without dragging the target away.
  await page.waitForTimeout(700);
  expect(await topOf(page, `#p-${lastChapter.slug}`)).toBe(LANDING);
  expect((await scrollStops(page)).length).toBeLessThanOrEqual(3);
  await expect(page).toHaveURL(new RegExp(`#p-${lastChapter.slug}$`));
});

test("the page runs Projects, Stack, About, Contact, and so does its section nav", async ({
  page,
  isMobile,
}) => {
  await page.goto("/?intro=none");
  const order = ["Projects", "Stack", "About", "Contact"];
  await expect(page.locator("main section[id]:not(#top) h2")).toHaveText(order);
  if (isMobile) return;
  await expect(
    page.getByRole("navigation", { name: "Sections" }).getByRole("link", { includeHidden: true }),
  ).toHaveText(order);
});

test("blocks below the hero appear once reached, and never hide under reduced motion", async ({
  page,
}) => {
  await page.goto("/?intro=none");
  const about = page.locator("#about [data-reveal]").first();
  await expect(about).toHaveAttribute("data-wait", "");
  await about.scrollIntoViewIfNeeded();
  await expect(about).not.toHaveAttribute("data-wait");
  await expect(about).toHaveCSS("opacity", "1");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page.locator("[data-wait]")).toHaveCount(0);
});

test("the cursor lets go of the Enter button once it is gone", async ({ page, isMobile }) => {
  test.skip(isMobile, "no custom cursor on touch");
  await page.goto("/?intro=counter&enter=after");
  const enter = page.getByRole("button", { name: "Enter", exact: true });
  await expect(enter).toBeVisible({ timeout: 12_000 });
  await enter.hover();
  const cursor = page.locator(".cursor-layer");
  await expect(cursor).toHaveAttribute("data-state", "link");
  await enter.click();
  await expect(cursor).not.toHaveAttribute("data-state", "link");
});

test("the cursor takes the place of a button's border only while it is there", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "no custom cursor on touch");
  await page.goto("/?intro=none#projects");
  const chip = page.locator("#projects .chip").nth(1);
  const border = () => chip.evaluate((el) => getComputedStyle(el).borderTopColor);
  const own = await border();
  await chip.hover();
  await expect.poll(border).toBe("rgba(0, 0, 0, 0)");
  await page.mouse.move(5, 300);
  await expect.poll(border).toBe(own);
});

test("the quiet field is ready before the list is reached, so a jump lands on it", async ({
  page,
}) => {
  // Notes every canvas that has been drawn to.
  await page.addInitScript(() => {
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      if (this.canvas instanceof HTMLCanvasElement) this.canvas.dataset.drawn = "";
      return draw.apply(this, args);
    };
  });
  await page.goto("/?intro=none");
  // Compiled and drawn while the visitor is still at the top of the page: on a
  // first visit that takes seconds, which a one-frame jump cannot hide.
  const field = page.locator("canvas[data-ascii-kit]");
  await expect(field).toHaveAttribute("data-drawn", "", { timeout: 20_000 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "View projects" })
    .click();
  // It shows by itself, without a scroll. Only the field is drawn in the page's
  // left margin, so hiding it must change the picture there.
  const margin = { x: 0, y: 100, width: 14, height: 500 };
  await expect
    .poll(async () => {
      const shown = await page.screenshot({ clip: margin });
      await field.evaluate((el) => (el.style.visibility = "hidden"));
      const hidden = await page.screenshot({ clip: margin });
      await field.evaluate((el) => (el.style.visibility = ""));
      return shown.equals(hidden);
    })
    .toBe(false);
});

test("the quiet field compiles only the scene it shows, and looks the same for it", async ({
  page,
}) => {
  // Undoes QuietField's constants when asked to, and notes that they were there.
  await page.addInitScript(() => {
    // The field stays quiet around text. The menu moves its words a little while the page
    // loads, so without this the pictures depend on when each was drawn.
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "aside * { display: none !important }";
      document.head.append(style);
    });
    const set = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
      if (source.includes("uClearMapOn")) {
        const cut = ["uScene", "uHoverMode"].every((n) => source.includes(`const int ${n} = `));
        document.documentElement.dataset.oneScene = String(cut);
        if (location.search.includes("whole"))
          source = source.replace(/const int (uScene|uHoverMode) = \d+;/g, "uniform int $1;");
      }
      set.call(this, shader, source);
    };
  });
  // One still frame, so the two pictures can be compared.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const field = page.locator("canvas[data-ascii-kit]");
  const picture = async (query: string) => {
    await page.goto(`/?intro=none&${query}#projects`);
    await expect(page.locator("html")).toHaveAttribute("data-one-scene", "true");
    await expect(field).toBeVisible();
    // The left half of the first screen of the list, once the field has drawn.
    const shot = () => page.screenshot({ clip: { x: 0, y: 80, width: 200, height: 400 } });
    await expect
      .poll(
        async () => {
          const shown = await shot();
          await field.evaluate((el) => (el.style.visibility = "hidden"));
          const hidden = await shot();
          await field.evaluate((el) => (el.style.visibility = ""));
          return shown.equals(hidden);
        },
        { timeout: 20_000 },
      )
      .toBe(false);
    return shot();
  };
  const cut = await picture("cut");
  expect(cut.equals(await picture("whole"))).toBe(true);
});

test("a broken hash in the address does not stop the hero", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?intro=none#100%");
  await expect(page.locator(".hero-poster")).toHaveCSS("opacity", "0", { timeout: 15_000 });
  expect(errors).toEqual([]);
});

test("on a phone the email stays on one line and links are easy to hit", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "touch layout");
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/?intro=none#contact");
    const email = page.locator("#contact a[href^='mailto:']");
    const { height, lineHeight } = await email.evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      lineHeight: parseFloat(getComputedStyle(el).lineHeight),
    }));
    expect(height, `${width} px`).toBeLessThan(lineHeight * 1.5);
  }
  for (const link of await page.locator("#contact .btn").all())
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // A little above the text of a plain link still hits it.
  const code = page.locator("#projects a.link").first();
  await code.scrollIntoViewIfNeeded();
  const box = (await code.boundingBox())!;
  const hit = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.closest("a")?.getAttribute("href"),
    [box.x + box.width / 2, box.y - 6],
  );
  expect(hit).toBe(await code.getAttribute("href"));
});

test("losing the WebGL context leaves the visitor at the projects, not at the end", async ({
  page,
}) => {
  const loseContext = () =>
    page
      .locator(".hero-canvas")
      .evaluate((el: HTMLCanvasElement) =>
        el.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext(),
      );
  // In a chapter: the list comes up in its place.
  await page.goto("/?intro=none");
  await expect(page.locator(".hero-poster")).toHaveCSS("opacity", "0", { timeout: 15_000 });
  await page.evaluate(
    (id) => document.getElementById(id)!.scrollIntoView(),
    `chapter-${lastChapter.slug}`,
  );
  await loseContext();
  await expect(page.locator("html")).not.toHaveAttribute("data-hero", "live");
  await expect.poll(() => topOf(page, "#projects")).toBe(LANDING);

  // Below the hero: nothing moves.
  await page.goto("/?intro=none&again#stack");
  await expect(page.locator(".hero-poster")).toHaveCSS("opacity", "0", { timeout: 15_000 });
  await expect.poll(() => topOf(page, "#stack")).toBe(LANDING);
  await loseContext();
  await expect(page.locator("html")).not.toHaveAttribute("data-hero", "live");
  await page.waitForTimeout(500);
  expect(Math.abs((await topOf(page, "#stack")) - LANDING)).toBeLessThanOrEqual(1);
});

test("the home page prints without its chapters, and every button can be read", async ({
  page,
}) => {
  await page.goto("/?intro=none");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("heading", { name: "Chinmoy Jyoti Bora", level: 1 })).toBeVisible();
  const hero = page.getByRole("region", { name: "Introduction" });
  expect(await hero.evaluate((el) => el.clientHeight / window.innerHeight)).toBeLessThan(1);
  await expect(hero.getByRole("article")).toHaveCount(0);

  await page.goto("/work");
  const demo = page.locator(".btn-primary").first();
  await expect(demo).toHaveCSS("color", "rgb(17, 17, 17)");
  await expect(demo).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("the sound stops when the page is left from inside a chapter", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no sound");
  // Notes the first gain node, which carries the background sound.
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const node = create.call(this);
      Object.assign(window, { __bed: (window as unknown as { __bed?: GainNode }).__bed ?? node });
      return node;
    };
  });
  const level = () =>
    page.evaluate(() => (window as unknown as { __bed?: GainNode }).__bed?.gain.value ?? 0);
  await page.goto("/work");
  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "Full site" })
    .click();
  await expect(page.locator(".hero-poster")).toHaveCSS("opacity", "0", { timeout: 15_000 });
  await page.mouse.click(700, 400);
  await page.evaluate(
    (id) => document.getElementById(id)!.scrollIntoView(),
    `chapter-${firstChapter.slug}`,
  );
  await expect.poll(level).toBeGreaterThan(0.05);
  await page.goBack();
  await expect(page).toHaveURL(/\/work$/);
  await expect.poll(level).toBeLessThan(0.005);
});
