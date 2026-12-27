# 3D upgrade plan

Written 26 Dec 2026. Builds on [PLAN.md](PLAN.md), which still describes the site and its engine.
Where the two disagree, this file wins.

## What the owner asked for

- **Same format, improved.** This is an upgrade of the current site, not a redesign.
- Page order:
  1. The intro (counter, Enter, name).
  2. The project showcase: every project is a proper 3D chapter, made of the particle engine, and interactive.
  3. The project section: the list with links, details and tech stack.
  4. Information about the owner: About, Education, Contact.
- A button that is always at the top and goes to the project section **immediately**.
- Chapters are **not** small demos. That was judged too heavy. They are good 3D objects you can turn and touch.
- "Level 3" (chapters as demos) and "level 4" (one continuous world) are wanted later, as **previews to look at**. They do not go into the home page.
- Decided 27 Dec 2026, after seeing both previews: **the home page keeps its present form.** The previews stay on the owner's computer and are not pushed. The project section and everything below it get another round (session 9).
- Work is split into small sessions. No pull requests: push to `main`, but only after the owner has checked the result locally and said yes.

## What must not change

- Amber `#FFB020` accent, near-black background, off-white glyphs, dark only, square corners, Archivo and JetBrains Mono.
- The particles, chaos to shape, printed as live ASCII. Amber marks the one thing that matters in each shape.
- **The quiet ASCII background behind the project list** (`QuietField.tsx`, `asciify-engine`). Keep the library, its look and its settings.
- The counter opening with Enter after 100, sound, the progress rail, `/work`, and all fallbacks (no WebGL, reduced motion, phones).
- Real numbers only in `projects.ts`. Invent nothing about a project.

## Adding a project later must stay easy

The owner will add more projects. This is a requirement for every session, not a nice-to-have.

- One new entry in `src/content/projects.ts` is enough. The chapter, progress rail, scroll length, project row and `/work` all follow from it. No other file has to change.
- No custom shape is needed. A chapter with only an SVG, or with `{ kind: "text" }`, still gets real depth, lighting and the same interaction by default. A hand-built shape is an optional extra: one file in `shapes/` and one line to register it.
- Comparable metrics, demo link and highlights are optional. A row without them looks finished, not empty.
- Nothing is hard-coded to seven or eight projects, or to a certain project's slug: not the layout, camera path, colours, sound or tests.
- No project screenshots on the page: the owner does not want them (26 Dec 2026).
- `npm run check:projects` explains in plain words what is wrong with an entry.
- The template at the top of `projects.ts` stays correct and complete.

Session 6 proves it: add a made-up ninth and tenth project (one text, one SVG) using only the template, check every page and size, then remove them.

## How a 3D chapter works

One canvas, one `Points` object, the same morph and ASCII pass. What changes is the data and the shading:

- **Shapes are true 3D surfaces**, built in code. No model files. Each has its own file in `src/engine/particles/shapes/`, and returns points, accent flags and surface normals. Points come out in random order, so any prefix is an even subsample.
- **Lighting in the particle shader.** Normals give a key light, a gloss and a rim. Brightness feeds the ASCII ramp as it does today. As a solid forms, its points grow into small opaque discs, and the ASCII pass's scene target has a depth buffer, so near parts hide far ones. It is still one draw and no extra pass. Points that only add up, as before, let the nut's bore shine through its face.
- **Interaction, the same in every chapter:** the shape leans towards the pointer; dragging turns it with some inertia; then it eases back to its scroll-driven pose. Points near the pointer are pushed aside and spring back. On touch, only a sideways drag turns it, so vertical scrolling always works.
- **Quiet life:** at most one small idle movement per shape, done in the shared shader. No simulation, no extra render passes, no per-chapter libraries.
- Reduced motion: still frames, no lean, no idle movement.

### The eight shapes

| #   | Project                | Shape                                                   | Amber                         |
| --- | ---------------------- | ------------------------------------------------------- | ----------------------------- |
| 1   | SubspaceAD             | Hex nut with a threaded bore and chamfered edges        | A scratch patch on one face   |
| 2   | ShopCrew               | Agent graph in space: spheres joined by tubes           | The node waiting for approval |
| 3   | PaintOps               | Spray gun with cup, trigger, nozzle and a cone of spray | The blemish in the spray      |
| 4   | RAG Eval Engine        | Raised radar relief over a stack of document pages      | The score polygon             |
| 5   | Air Gesture Controller | Open hand with rounded fingers and a modelled palm      | The fingertips                |
| 6   | LightRAG Local         | Knowledge graph spread through a sphere, about 30 nodes | The hub                       |
| 7   | German Air             | Germany as hexagonal columns of different heights       | The flagged columns           |
| 8   | Bottle Inspection      | A turned glass bottle                                   | The inspected band            |

German Air's column heights must come from real data or be equal; do not make up a pattern that looks like data.

## The page below the hero (session 9)

Live since 27 Dec 2026, after the owner's check. The hero did not change.

- **The figure.** One small canvas with the chapters' own shapes goes with the visitor. On wide screens it stands in the left column and shows the project being read or pointed at; on narrow ones it stands in the open row. In Contact it is a landscape like the opening's, out of which an @ gathers. It reuses the points the hero has already sampled, starts only when the visitor comes near, and draws only while it is on screen.
- **Projects.** Each row names its first skills. Filters by field, with counts, come from `projects.ts`.
- **Stack.** One cell per project beside each skill, filled where that project's `stack` names it. Selecting a skill lists those projects. A skill that no listed project names has no cells: do not invent evidence.
- **About.** The portrait develops out of characters, and phrases in the text link to the projects that show them.
- **Contact.** Copy email, LinkedIn, GitHub and CV as buttons.
- A new project still needs one entry and nothing else: figure, filters and cells follow from it.

## How to write a shape

A shape is one file in `src/engine/particles/shapes/` that exports a `Shape`: a function from a point count to a cloud. `hexNut.ts` is the reference. All eight are already registered in `shapes/index.ts` and named in `projects.ts`, so replacing a placeholder means editing its own file only.

```ts
export const thing: Shape = (count) =>
  new Solid()
    .sphere([0, 1, 0], 0.3, { accent: true, breath: 0.03 })
    .tube([0, -1, 0], [0, 1, 0], 0.05)
    .turn(-0.3, 0.1)
    .cloud(count);
```

**Orientation and scale.** x right, y up, z towards the visitor. Use any units: `cloud()` centres the posed shape and scales it so the longer of its width and height spans -1 to 1, which is about 320 px from the centre on a 1440x900 screen and 155 px on a phone. Leave some depth: a shape much deeper than it is wide swings out of its place when it turns.

**Pose.** `turn(yaw, tilt, roll)` is the view at mid-hold, the one that must read at a glance. Around it the hero turns the shape by `CHAPTER_TURN` over the chapter (about 10 degrees to each side during the hold) and always looks down on it by `SHAPE_TILT`, so do not add much tilt. Phones and desktop show the same view.

**Helpers** on `Solid` (`shapes/solid.ts`), all sampled evenly by area:

| Call | Gives |
| --- | --- |
| `sphere(centre, r)` | Ball, or an ellipsoid with `[rx, ry, rz]` |
| `tube(a, b, ra, rb?)` | Round bar, tapered if `rb` differs. The ends are open: cap them with spheres |
| `lathe([[r, y], ...])` | Turned body about the vertical axis, bottom to top. Sharp corners get an edge |
| `extrude(outline, z0, z1, finish?, holes?)` | 2D outline with depth, edges included |
| `sheet((u, v) => point, nu, nv)` | Any smooth surface. The normal is du x dv; `{ flip: true }` turns it round |
| `polygon(points)`, `quad`, `tri` | Flat faces, anticlockwise seen from outside |
| `edge(a, b, normal)` | Extra bright points along a sharp edge, for a crisp silhouette |

**Finish**, the last options object of each call:

- `accent`: amber, `true` or a test on the point (in your own units, before `turn`). One thing per shape.
- `breath`: the shape's one idle movement. These points swell along their normal by this much and glow with it. Around 0.02 to 0.05.
- `tone`: brightness of the surface, 0 to 1.9. Darken places light does not reach; the nut's thread is only readable because its grooves are dark.
- `density`: points per area. Raise it where detail is small. The total stays the same, so the rest gets coarser.

**Limits.** 40,000 points cover a nut with cells to spare, but a phone has 6,000 and cells of 6x9 px: details under about 15 px vanish there. A surface facing away from the visitor is dropped, so thin sheets need both sides. Keep the patch count under about 20,000 and build without `await` where you can; each shape is built in its own task at load. `cloud()` samples in tasks of its own and pauses on slow devices, so only the building counts: over about 25 ms on a desktop, pause in between as `openHand.ts` does.

**Preview.** `npm run dev -- -p <port>`, then `/debug/particles?shape=<id>&turn=30`. It opens fully formed; drag it, or use the Turn slider, which does what scrolling does. Add `&tier=low` for the phone's point count. Shapes not in the hero are listed too. Judge it in ASCII, and in a visible window: a hidden browser pane draws too few frames.

**No shape needed.** An `svg`, `generator` or `text` emblem gets a front, a back and side walls by itself (`emblem.ts`), so it is lit and turns like the rest. `depth` on an `svg` emblem sets how thick. The placeholders call `sampleSvg` and `sampleGenerator` with `{ solid: true, depth }` for the same result. Only the openings' text stays flat.

## Budgets

- Hero no slower than before on the same machine. Measure before and after with the same script.
- 60 fps target on desktop, 30 fps floor on phones. Tiers stay 40k / 12k / 6k points.
- At most 15 KB of extra gzipped JavaScript for all shapes together.
- Building the clouds must not freeze the page: no task over 100 ms at 4x CPU throttle, if it can be avoided.
- No layout shift.

## Sessions

Each session does only its own row, and ticks it here with the date and one or two lines on the result.

| #   | Session                                                                                                | Main files                                                                                                   | Needs | Status |
| --- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | ----- | ------ |
| 1   | 3D engine, interaction, and the SubspaceAD nut as the reference shape                                  | `src/engine/particles/`, `Hero.tsx`, `projects.ts` (`hero` blocks)                                           | –     | Done 26 Dec 2026. Shapes are lit solids with normals and real occlusion; the nut is real, six chapters use placeholders with depth, the bottle is ready but switched off. Lean, drag, push and breath work in every chapter, also for plain SVG and text emblems. Chapters draw about twice as fast (integrated GPU, 6.9 to 3.4 ms a frame for the nut at mid-hold), the opening about the same. On a cold start the field is ready at 0.7 s instead of 1.1 s. Load work at 4x CPU throttle rose from about 650 to 950 ms, spread over small tasks, with the longest one no longer than before; home page JavaScript is up 13 KB gzipped, engine included. |
| 2   | Page below the hero: order, instant jump button, project rows                                          | `ProjectList.tsx`, `src/components/sections/`, `page.tsx`, `SmoothScroll.tsx`, `lib/scroll.ts`, `Cursor.tsx` | –     | Done 26 Dec 2026. "View projects" and `#p-` links jump at once; order is Projects, Stack, About, Contact; open rows show comparison lines, an optional field in `projects.ts` (the screenshots it also added were removed at the owner's request); layout shift 0, also on deep links. Checked with two made-up projects, since removed. The quiet field now starts with the page, so it is there when a jump lands. |
| 3   | Shapes A: ShopCrew, PaintOps, RAG Eval Engine, LightRAG                                                | their own files in `shapes/`                                                                                 | 1     | Done 27 Dec 2026. ShopCrew, PaintOps, RAG Eval Engine and LightRAG are real lit solids that read through the whole hold on desktop and at phone size. Frame time is no slower and JavaScript is up 1.5 KB gzipped; load work needs measuring again on a quiet machine. |
| 4   | Shapes B: Air Gesture, German Air, Bottle Inspection                                                   | their own files in `shapes/`                                                                                 | 1     | Done 27 Dec 2026. The hand is one rounded skin with amber fingertips and no brackets, Germany is 134 columns as tall as each state's real mean NO₂ (the three highest are amber), and the bottle is a fluted longneck with an amber inspection band and its own eighth chapter. Frame time is unchanged and JavaScript is up 5.6 KB gzipped. |
| 5   | Opening and camera: living field behind the name, camera travel between chapters, hand-off to the list | `Hero.tsx`, `ParticleField.ts`                                                                               | 1     | Done 27 Dec 2026. A living ASCII landscape with one amber peak stands behind the name; the first shape is built out of it, and the last one falls back into it and settles into the project list. The camera flies between shapes and stands still while one holds, and shapes stay clear of the progress rail at any width. The opening costs 0.3 to 0.5 ms more per frame; the chapters cost the same. |
| 6   | Whole-site check: phone, fallbacks, accessibility, performance, code review                            | all                                                                                                          | 2–5   | Done 27 Dec 2026. The freeze on a first visit is gone (longest stop after Enter from about 2.3 s to under 0.1 s, median of cold starts), and the quiet field is ready within a second of a first load. No shape takes over 100 ms per load task at 4x CPU throttle; total load work is down by about a third. Radar and map are clearer on phones. Fixed on the way: a lost WebGL context, a broken hash, sound after leaving the page, print, phone tap targets, contrast. Two made-up projects worked from the template alone. Still open: real phones were not measured. |
| 7   | Level 3 preview at `/lab/level-3`                                                                      | `src/app/lab/level-3/`                                                                                       | 6     | Built 27 Dec 2026, kept local. Branch `claude/upgrade-7-level-3-94bd26`, not merged, not pushed. If it is ever used: Rerank context precision in the radar demo must read 0.70, not 0.71. |
| 8   | Level 4 preview at `/lab/level-4`                                                                      | `src/app/lab/level-4/`                                                                                       | 6     | Built 27 Dec 2026, kept local. Branch `claude/upgrade-8-level-4-6a35e7`, not merged, not pushed. |
| 9   | Project section and everything below it: a 3D figure beside the list, filters, skills with evidence, About, Contact | `src/components/figure/`, `src/components/projects/`, `src/components/sections/` | 6 | Done 27 Dec 2026. The hero is unchanged. The page still runs at about 155 to 165 frames a second on the owner's laptop (160 to 165 before), and JavaScript is up 4 KB gzipped; the longest frame after "View projects" is 73 to 97 ms instead of 55. `/work` has the new open rows too. Checked with two made-up projects, since removed. Still open: real phones were not measured. |

1 and 2 run at the same time, then 3, 4 and 5, then 6, then 7 and 8, then 9.

The `/lab` pages are unlisted: `noindex`, out of the sitemap, blocked in `robots.ts`, not linked from the site, and none of their code loads on `/`.

## Rules for every session

- Before each push: `npm run lint`, `npm run build` and `npm test` pass, and you have looked at the result in a real browser at desktop and phone size.
- **The owner checks locally first.** When the work is done, do not push. Leave a local server running, give the owner the address and a short list of what to look at, and wait for a clear yes. Each push needs its own yes.
- Then push with `git fetch`, `git rebase origin/main`, checks again if anything came in, then `git push origin HEAD:main`. Never force-push. Every push to `main` goes live on Vercel, so never push something half-finished.
- No pull requests.
- Commit messages describe the change and carry no co-author or tool attribution lines.
- Sessions run side by side in their own checkouts. Use your own port for dev servers and tests (`PORT=310<session number> npm test`), so you never test another checkout.
- Touch only what your row needs. Report other findings; do not fix them.
