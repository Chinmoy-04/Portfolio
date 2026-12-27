import { domainLabels, type Project, type ProjectDomain } from "@/content/projects";
import { type ProjectFilter, setProjectFilter } from "@/lib/projectFilter";

/*
  Narrows the list to one field, or shows the skill picked in the Stack section
  and lets go of it. The fields and their counts come from projects.ts.
*/
export function ProjectFilters({
  projects,
  filter,
  shown,
}: {
  projects: Project[];
  filter: ProjectFilter;
  /** How many projects are listed now */
  shown: number;
}) {
  const domains = (Object.keys(domainLabels) as ProjectDomain[])
    .map((domain) => ({ domain, count: projects.filter((p) => p.domain === domain).length }))
    .filter(({ count }) => count > 0);

  return (
    <div data-reveal data-field-clear className="no-print mb-8">
      <div role="group" aria-label="Filter projects" className="flex flex-wrap gap-2">
        <button
          type="button"
          className="chip type-label"
          aria-pressed={!filter}
          onClick={() => setProjectFilter(null)}
        >
          All <span className="text-dim">{projects.length}</span>
        </button>
        {domains.map(({ domain, count }) => (
          <button
            key={domain}
            type="button"
            className="chip type-label"
            aria-pressed={filter !== null && "domain" in filter && filter.domain === domain}
            onClick={() => setProjectFilter({ domain })}
          >
            {domainLabels[domain]} <span className="text-dim">{count}</span>
          </button>
        ))}
        {filter && "skill" in filter && (
          <button
            type="button"
            className="chip type-label"
            aria-pressed="true"
            aria-label={`Stop filtering by ${filter.skill}`}
            onClick={() => setProjectFilter(null)}
          >
            {filter.skill} <span className="text-dim">{shown}</span>
            <span aria-hidden="true" className="text-accent">
              &times;
            </span>
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {filter ? `${shown} of ${projects.length} projects listed` : ""}
      </p>
    </div>
  );
}
