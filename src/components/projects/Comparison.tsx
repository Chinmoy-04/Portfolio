import type { Metric } from "@/content/projects";

/*
  Two values of one metric on a line: a hollow square for the counterpart (the
  paper, the baseline), an amber one for this project. Same squares as the
  Education rail. Both numbers are written out below, so the drawing itself is
  hidden from screen readers. Drawn with borders only, which also print.
*/
export function Comparison({ value, compare }: { value: string; compare: Metric["compare"] & {} }) {
  const { scale, from, to } = compare;
  const [min, max] = scale;
  const at = (v: number) => ((v - min) / (max - min)) * 100;
  const left = Math.min(at(from.value), at(to.value));
  const width = Math.abs(at(to.value) - at(from.value));

  return (
    <>
      <span aria-hidden="true" className="type-label text-dim mt-2 flex items-center gap-3">
        {String(min).replace("-", "−")}
        <span className="relative h-[11px] flex-1">
          <span className="border-dim absolute inset-x-0 top-[5px] border-t" />
          {min < 0 && <span className="border-dim absolute inset-y-0 left-1/2 border-l" />}
          <span
            className="compare-bar border-accent absolute top-1 border-t-[3px]"
            style={
              {
                left: `${left}%`,
                width: `${width}%`,
                "--from": from.value > to.value ? "100%" : "0%",
              } as React.CSSProperties
            }
          />
          <span
            className="border-text bg-bg absolute top-0 size-[11px] -translate-x-1/2 border-2"
            style={{ left: `${at(from.value)}%` }}
          />
          <span
            className="border-accent absolute top-[2px] size-0 -translate-x-1/2 border-[3.5px]"
            style={{ left: `${at(to.value)}%` }}
          />
        </span>
        {max}
      </span>
      <span className="type-mono text-muted mt-2 flex flex-wrap gap-x-5 gap-y-1">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="border-text size-[9px] shrink-0 border-2" />
          {from.label} {from.text}
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="border-accent size-0 shrink-0 border-[4.5px]" />
          {to.label} {value}
        </span>
      </span>
    </>
  );
}
