import { profile } from "@/content/profile";
import { projects } from "@/content/projects";
import { usesSkill } from "@/content/skills";
import { SkillList } from "./SkillList";
import { stackIcons } from "./stackIcons";

/** An item without an entry in stackIcons keeps an empty slot so the names stay aligned. */
function StackLogo({ name }: { name: string }) {
  const icon = stackIcons[name];
  const maskId = `stack-logo-${name.replace(/\W/g, "")}`;
  return (
    <svg
      viewBox={icon?.viewBox ?? "0 0 24 24"}
      aria-hidden="true"
      className="text-muted size-[1.1em] shrink-0"
    >
      {icon?.holes && (
        <mask id={maskId}>
          <rect x="-9999" y="-9999" width="99999" height="99999" fill="white" />
          <path d={icon.holes} fill="black" />
        </mask>
      )}
      {icon && (
        <path
          d={icon.d}
          fill={icon.stroke ? "none" : "currentColor"}
          fillRule={icon.evenOdd ? "evenodd" : undefined}
          stroke={icon.stroke ? "currentColor" : undefined}
          strokeWidth={icon.stroke ? 2 : undefined}
          strokeLinecap="round"
          mask={icon.holes ? `url(#${maskId})` : undefined}
        />
      )}
    </svg>
  );
}

/* What the owner works with, and in which of the listed projects (content/skills.ts). */
export function Stack() {
  return (
    <section id="stack" aria-labelledby="stack-title" className="pt-28 lg:pt-36">
      <div data-reveal>
        <h2 id="stack-title" data-field-clear className="type-h1 w-fit">
          Stack
        </h2>
      </div>
      <SkillList
        projects={projects.map(({ slug, name }) => ({ slug, name }))}
        groups={profile.stack.map(({ group, items }) => ({
          name: group,
          skills: items.map((name) => ({
            name,
            logo: <StackLogo name={name} />,
            used: projects.map((p) => usesSkill(p, name)),
          })),
        }))}
      />
    </section>
  );
}
