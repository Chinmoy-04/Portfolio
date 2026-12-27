"use client";

import { useState } from "react";
import { setProjectFilter } from "@/lib/projectFilter";

export type Skill = {
  name: string;
  logo: React.ReactNode;
  /** One entry per project, in the list's order; true where it used this skill */
  used: boolean[];
};

/*
  The skills of the Stack section with their evidence: a cell per project, filled
  where that project used the skill. Pointing at a skill names the projects;
  selecting it lists them. A skill no listed project used is plain text.
*/
export function SkillList({
  groups,
  projects,
}: {
  groups: { name: string; skills: Skill[] }[];
  projects: { slug: string; name: string }[];
}) {
  const [pointed, setPointed] = useState<Skill | null>(null);
  const names = (skill: Skill) => projects.filter((_, i) => skill.used[i]).map((p) => p.name);

  return (
    <>
      {/* Two lines are kept free, so a long list of names moves nothing. */}
      <p
        data-field-clear
        aria-hidden="true"
        className="text-muted mt-4 max-w-[62ch] sm:min-h-[3.4em]"
      >
        {pointed ? (
          <>
            <span className="text-accent">{pointed.name}</span> in {names(pointed).join(", ")}
          </>
        ) : (
          "A filled cell is a project that uses the skill. Select a skill to list its projects."
        )}
      </p>

      <div data-field-clear data-reveal className="mt-8 gap-x-12 sm:columns-2">
        {groups.map((group) => (
          <div key={group.name} className="mb-12 break-inside-avoid last:mb-0">
            <h3 className="type-label text-accent">{group.name}</h3>
            <ul className="type-mono border-line mt-4 border-t">
              {group.skills.map((skill) => {
                const used = names(skill);
                const row = "flex min-h-11 items-center gap-3";
                return (
                  <li key={skill.name} className="border-line border-b">
                    {used.length === 0 ? (
                      <span className={row}>
                        {skill.logo}
                        {skill.name}
                      </span>
                    ) : (
                      <a
                        href="#projects"
                        aria-label={`${skill.name}: used in ${used.join(", ")}`}
                        onClick={() => setProjectFilter({ skill: skill.name })}
                        onPointerEnter={(e) => e.pointerType !== "touch" && setPointed(skill)}
                        onPointerLeave={() => setPointed(null)}
                        onFocus={(e) =>
                          e.currentTarget.matches(":focus-visible") && setPointed(skill)
                        }
                        onBlur={() => setPointed(null)}
                        data-figure={projects[skill.used.indexOf(true)].slug}
                        className={`skill ${row}`}
                      >
                        {skill.logo}
                        {skill.name}
                        <span className="ml-auto flex">
                          {projects.map((project, i) => (
                            // The padding is part of the cell, so the pointer never falls between two.
                            <span
                              key={project.slug}
                              data-figure={skill.used[i] ? project.slug : undefined}
                              className="px-[2px] py-3"
                            >
                              <span
                                data-used={skill.used[i] || undefined}
                                className="skill-cell block"
                              />
                            </span>
                          ))}
                        </span>
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
