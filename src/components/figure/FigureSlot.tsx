/*
  A place for the figure (Figure.tsx), which moves between them:
    column   beside Projects and Stack, on wide screens
    row      in an open project row, where there is no column
    contact  the whole Contact section; the shape stands on its [data-figure-spot]
  Empty and hidden without WebGL 2 (globals.css).
*/
export function FigureSlot({
  kind,
  slug,
  className = "",
}: {
  kind: "column" | "row" | "contact";
  /** The project of a row slot */
  slug?: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      data-figure-slot={kind}
      data-figure={slug}
      className={`figure-slot no-print ${className}`}
    />
  );
}
