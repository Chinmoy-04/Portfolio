import { useSyncExternalStore } from "react";
import type { ProjectDomain } from "@/content/projects";

/*
  What the project list is narrowed to. Shared, because the Stack section
  sets it too: a skill there lists the projects that used it.
*/
export type ProjectFilter = { domain: ProjectDomain } | { skill: string } | null;

let current: ProjectFilter = null;
const listeners = new Set<() => void>();

export function setProjectFilter(next: ProjectFilter) {
  current = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useProjectFilter() {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
