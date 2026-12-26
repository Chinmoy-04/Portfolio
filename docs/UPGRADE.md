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
- Work is split into small sessions. No pull requests: push to `main`.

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
- Screenshot, comparable metrics, demo link and highlights are optional. A row without them looks finished, not empty.
- Nothing is hard-coded to seven or eight projects, or to a certain project's slug: not the layout, camera path, colours, sound or tests.
- `npm run check:projects` explains in plain words what is wrong with an entry.
- The template at the top of `projects.ts` stays correct and complete.

Session 6 proves it: add a made-up ninth and tenth project (one text, one SVG) using only the template, check every page and size, then remove them.

## How a 3D chapter works

One canvas, one `Points` object, the same morph and ASCII pass. What changes is the data and the shading:

- **Shapes are true 3D surfaces**, built in code. No model files. Each has its own file in `src/engine/particles/shapes/`, and returns points, accent flags and surface normals. Points come out in random order, so any prefix is an even subsample.
- **Lighting in the particle shader.** Normals give a key light, a rim and dimmed far sides, so a solid reads as solid in ASCII. Brightness feeds the ASCII ramp as it does today.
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
| 5   | Air Gesture Controller | Open hand with real volume inside a 3D detection box    | The fingertips                |
| 6   | LightRAG Local         | Knowledge graph spread through a sphere, about 30 nodes | The hub                       |
| 7   | German Air             | Germany as hexagonal columns of different heights       | The flagged columns           |
| 8   | Bottle Inspection      | A turned glass bottle                                   | The inspected band            |

German Air's column heights must come from real data or be equal; do not make up a pattern that looks like data.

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
| 1   | 3D engine, interaction, and the SubspaceAD nut as the reference shape                                  | `src/engine/particles/`, `Hero.tsx`, `projects.ts` (`hero` blocks)                                           | –     |        |
| 2   | Page below the hero: order, instant jump button, project rows                                          | `ProjectList.tsx`, `src/components/sections/`, `page.tsx`, `SmoothScroll.tsx`, `lib/scroll.ts`, `Cursor.tsx` | –     | Done 26 Dec 2026. "View projects" and `#p-` links jump at once; order is Projects, Stack, About, Contact; open rows show real screenshots (6 of 8 projects) and comparison lines, both optional fields in `projects.ts`; layout shift 0, also on deep links. Checked with two made-up projects, since removed. |
| 3   | Shapes A: ShopCrew, PaintOps, RAG Eval Engine, LightRAG                                                | their own files in `shapes/`                                                                                 | 1     |        |
| 4   | Shapes B: Air Gesture, German Air, Bottle Inspection                                                   | their own files in `shapes/`                                                                                 | 1     |        |
| 5   | Opening and camera: living field behind the name, camera travel between chapters, hand-off to the list | `Hero.tsx`, `ParticleField.ts`                                                                               | 1     |        |
| 6   | Whole-site check: phone, fallbacks, accessibility, performance, code review                            | all                                                                                                          | 2–5   |        |
| 7   | Level 3 preview at `/lab/level-3`                                                                      | `src/app/lab/level-3/`                                                                                       | 6     |        |
| 8   | Level 4 preview at `/lab/level-4`                                                                      | `src/app/lab/level-4/`                                                                                       | 6     |        |

1 and 2 run at the same time, then 3, 4 and 5, then 6, then 7 and 8.

The `/lab` pages are unlisted: `noindex`, out of the sitemap, blocked in `robots.ts`, not linked from the site, and none of their code loads on `/`.

## Rules for every session

- Before each push: `npm run lint`, `npm run build` and `npm test` pass, and you have looked at the result in a real browser at desktop and phone size.
- Push with `git fetch`, `git rebase origin/main`, checks again if anything came in, then `git push origin HEAD:main`. Never force-push. Every push to `main` goes live on Vercel, so never push something half-finished.
- No pull requests.
- Commit messages describe the change and carry no co-author or tool attribution lines.
- Sessions run side by side in their own checkouts. Use your own port for dev servers and tests (`PORT=310<session number> npm test`), so you never test another checkout.
- Touch only what your row needs. Report other findings; do not fix them.
