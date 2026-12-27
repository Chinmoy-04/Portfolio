"use client";

import { useEffect, useState } from "react";

/* For visitors whose browser has no mail program to open. */
export function CopyEmail({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <button
      type="button"
      className="btn btn-primary no-print min-w-[11rem]"
      onClick={() =>
        navigator.clipboard.writeText(email).then(
          () => setState("copied"),
          () => setState("failed"),
        )
      }
    >
      <span aria-live="polite">
        {state === "copied" ? "Email copied" : state === "failed" ? "Copy blocked" : "Copy email"}
      </span>
    </button>
  );
}
