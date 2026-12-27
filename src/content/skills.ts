import type { Project } from "./projects";

/*
  Which projects used a skill from profile.stack. Read from each project's own
  `stack`, so the Stack section follows projects.ts by itself.
*/

/** Skills that a project's stack names differently */
const NAMED: Record<string, string[]> = {
  SQL: ["PostgreSQL", "SQLite"],
  "R and tidyverse": ["R", "tidyverse"],
};

/** True when one of the project's stack items names the skill as a whole word ("YOLO11n" counts as YOLO). */
export function usesSkill(project: Project, skill: string) {
  return (NAMED[skill] ?? [skill]).some((name) => {
    const word = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(^|[^a-z0-9])${word}(?![a-z])`, "i");
    return project.stack.some((item) => pattern.test(item));
  });
}
