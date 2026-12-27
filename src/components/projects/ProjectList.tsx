"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { FigureSlot } from "@/components/figure/FigureSlot";
import { domainLabels, type Project } from "@/content/projects";
import { usesSkill } from "@/content/skills";
import { type ProjectFilter, setProjectFilter, useProjectFilter } from "@/lib/projectFilter";
import { scrollToElement, syncLenis } from "@/lib/scroll";
import { Comparison } from "./Comparison";
import { ProjectFilters } from "./ProjectFilters";

type Props = {
  projects: Project[];
  /** /work and print: every row open, no toggling. */
  expandAll?: boolean;
};

/** Skills named in a row before it is opened */
const STACK_SHOWN = 5;

const matches = (project: Project, filter: ProjectFilter) =>
  !filter ||
  ("domain" in filter ? project.domain === filter.domain : usesSkill(project, filter.skill));

/*
  Numbered project rows that expand in place. One row open at a time.
  #p-<slug> in the URL opens that row and scrolls to it, which is where the
  hero chapter links point. The list can be narrowed to a field or a skill; a
  link to a row that is filtered out brings all of them back.

  Only the row the visitor clicked animates. A row that closes because another
  one opened, and a row opened from the hash, change at once: the layout is
  final before the page is scrolled, so the target row never drifts away.
*/
export function ProjectList({ projects, expandAll = false }: Props) {
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  /** The row whose panel animates: the one last clicked. */
  const [animatedSlug, setAnimatedSlug] = useState<string | null>(null);
  /** Until this is set, CSS opens the row named in the URL (:target), so it is open from the first paint. */
  const [ready, setReady] = useState(false);
  const chosen = useProjectFilter();
  const filter = expandAll ? null : chosen;
  /** Rows that come back after a filter print in; before the first one they are simply there. */
  const [filtered, setFiltered] = useState(false);
  if (filter && !filtered) setFiltered(true);

  useEffect(() => {
    if (expandAll) return;
    /** Opens the row named in the hash, if there is one, and jumps to it. */
    const openFromHash = () => {
      const project = projects.find((p) => window.location.hash === `#p-${p.slug}`);
      const slug = project?.slug;
      flushSync(() => {
        setReady(true);
        if (project) setProjectFilter(null);
        if (!slug) return;
        setAnimatedSlug(null);
        setOpenSlug(slug);
      });
      if (!slug) return;
      const row = document.getElementById(`p-${slug}`);
      if (row) scrollToElement(row, { immediate: true });
    };
    // Open the row in the next task rather than the next frame: frames can be
    // held up for seconds while the hero engine starts on a slow device.
    const timer = setTimeout(openFromHash);
    const onHashChange = () => {
      // Back to the bare page: the row opened from the hash closes with it.
      if (!window.location.hash) setOpenSlug(null);
      else openFromHash();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [expandAll, projects]);

  const toggle = (slug: string) => {
    const next = openSlug === slug ? null : slug;
    const row = document.getElementById(`p-${slug}`);
    const top = row?.getBoundingClientRect().top ?? 0;
    flushSync(() => {
      setAnimatedSlug(slug);
      setOpenSlug(next);
    });
    // An open row above has just closed: keep the clicked row where it was.
    const moved = (row?.getBoundingClientRect().top ?? 0) - top;
    if (moved !== 0) {
      window.scrollBy({ top: moved, behavior: "instant" });
      syncLenis();
    }
    // Keep the URL shareable without triggering a jump.
    const url = next ? `#p-${next}` : `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, "", url);
  };

  const rows = (
    <ol data-ready={ready} data-filtered={filtered || undefined} className="border-line border-b">
      {projects.map((project, index) => (
        <ProjectRow
          key={project.slug}
          project={project}
          index={index}
          hidden={!matches(project, filter)}
          open={expandAll || openSlug === project.slug}
          animated={animatedSlug === project.slug}
          toggleable={!expandAll}
          onToggle={() => toggle(project.slug)}
        />
      ))}
    </ol>
  );
  if (expandAll) return rows;
  return (
    <>
      <ProjectFilters
        projects={projects}
        filter={filter}
        shown={projects.filter((p) => matches(p, filter)).length}
      />
      {rows}
    </>
  );
}

function ProjectRow({
  project,
  index,
  hidden,
  open,
  animated,
  toggleable,
  onToggle,
}: {
  project: Project;
  index: number;
  hidden: boolean;
  open: boolean;
  animated: boolean;
  toggleable: boolean;
  onToggle: () => void;
}) {
  const panelId = `panel-${project.slug}`;
  const number = String(index + 1).padStart(2, "0");

  const heading = (
    <>
      <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="type-h2 group-hover:text-accent min-w-0 transition-colors duration-200">
          {project.name}
        </span>
        <span className="type-label flex gap-x-4">
          <span className="text-accent">{domainLabels[project.domain]}</span>{" "}
          <span className="text-dim">{project.year}</span>
        </span>
      </span>
      <span className="text-muted mt-2 block max-w-[62ch]">{project.oneLine}</span>
      {toggleable && (
        <span className="type-mono text-dim mt-3 flex flex-wrap gap-x-4 gap-y-1">
          {project.stack.slice(0, STACK_SHOWN).map((item) => (
            <span key={item}>{item} </span>
          ))}
          {project.stack.length > STACK_SHOWN && (
            <span>+{project.stack.length - STACK_SHOWN} more</span>
          )}
        </span>
      )}
    </>
  );

  return (
    <li
      id={`p-${project.slug}`}
      data-figure={project.slug}
      hidden={hidden}
      className="project-row border-line border-t"
    >
      <div
        data-field-clear
        data-reveal
        className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-6 sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:gap-x-4 lg:py-7"
      >
        <span className="row-number type-mono text-dim pt-[0.35em]" aria-hidden="true">
          {number}
        </span>

        {/* A heading per row, so screen readers can jump between projects. */}
        <h3>
          {toggleable ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={onToggle}
              className="group w-full text-left"
            >
              {heading}
            </button>
          ) : (
            heading
          )}
        </h3>

        <div className="col-start-2 mt-4 flex items-center gap-5 sm:col-start-3 sm:row-start-1 sm:mt-1 sm:items-start">
          <QuickLinks project={project} />
          {toggleable && (
            <button
              type="button"
              aria-label={`${open ? "Collapse" : "Expand"} ${project.name}`}
              aria-expanded={open}
              aria-controls={panelId}
              onClick={onToggle}
              className="border-line text-muted hover:border-accent hover:text-accent no-print grid size-8 shrink-0 place-items-center border transition-colors"
            >
              <span
                aria-hidden="true"
                className={`font-mono text-lg leading-none transition-transform duration-300 ${
                  open ? "rotate-45" : ""
                }`}
              >
                +
              </span>
            </button>
          )}
        </div>
      </div>

      <div
        id={panelId}
        role="region"
        aria-label={`${project.name} details`}
        data-open={open}
        data-animated={animated}
        inert={!open}
        className="project-panel grid"
      >
        <div className="overflow-hidden">
          {toggleable && (
            <FigureSlot kind="row" slug={project.slug} className="relative mb-6 h-80" />
          )}
          <ProjectDetails project={project} />
        </div>
      </div>
    </li>
  );
}

function QuickLinks({ project }: { project: Project }) {
  const { repo, demo } = project.links;
  return (
    <span className="type-label no-print flex gap-4">
      {demo && (
        <a className="link" href={demo} target="_blank" rel="noreferrer">
          Live demo <span aria-hidden="true">&#8599;</span>
        </a>
      )}
      {repo && (
        <a className="link" href={repo} target="_blank" rel="noreferrer">
          Code <span aria-hidden="true">&#8599;</span>
        </a>
      )}
    </span>
  );
}

function ProjectDetails({ project }: { project: Project }) {
  const { repo, demo, paper } = project.links;
  /** A project with neither figures nor a role takes the full width. */
  const aside = !!project.metrics?.length || !!project.role;

  return (
    <div data-field-clear className="pb-10 pl-[calc(2.25rem+0.75rem)] sm:pl-[calc(3rem+1rem)]">
      {/* The columns follow the row's own width, not the window's: beside the sticky
          column a row is narrow on a wide screen. */}
      <div className="@container">
        <div
          className={`grid grid-cols-[minmax(0,1fr)] gap-10 ${
            aside ? "@min-[46rem]:grid-cols-[minmax(0,1fr)_17rem] @min-[46rem]:gap-12" : ""
          }`}
        >
          <div>
            <p className="max-w-[62ch]">{project.summary}</p>

            {project.highlights && project.highlights.length > 0 && (
              <ul className="mt-5 flex max-w-[62ch] flex-col gap-2">
                {project.highlights.map((h) => (
                  <li key={h} className="text-muted grid grid-cols-[1rem_1fr]">
                    <span aria-hidden="true" className="text-accent font-mono">
                      &gt;
                    </span>
                    {h}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-7 flex flex-wrap gap-3">
              {demo && (
                <a className="btn btn-primary" href={demo} target="_blank" rel="noreferrer">
                  Live demo
                </a>
              )}
              {repo && (
                <a className="btn btn-ghost" href={repo} target="_blank" rel="noreferrer">
                  Code
                </a>
              )}
              {paper && (
                <a className="btn btn-ghost" href={paper} target="_blank" rel="noreferrer">
                  Paper
                </a>
              )}
            </div>

            <div className="mt-9">
              <p className="type-label text-dim">Built with</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {project.stack.map((item) => (
                  <li key={item} className="type-label border-line text-muted border px-2 py-1">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {aside && (
            <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-8">
              {project.metrics && project.metrics.length > 0 && (
                <dl className="grid grid-flow-dense grid-cols-2 gap-x-4 gap-y-6">
                  {project.metrics.map((m) => (
                    <div key={m.label} className={m.compare && "col-span-2 print:col-span-1"}>
                      <dt className="type-label text-dim">{m.label}</dt>
                      <dd className="text-accent mt-1 font-mono text-xl">{m.value}</dd>
                      {m.compare && (
                        <dd>
                          <Comparison value={m.value} compare={m.compare} />
                        </dd>
                      )}
                    </div>
                  ))}
                </dl>
              )}

              {project.role && (
                <div>
                  <p className="type-label text-dim">Role</p>
                  <p className="text-muted mt-2 text-sm">{project.role}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
