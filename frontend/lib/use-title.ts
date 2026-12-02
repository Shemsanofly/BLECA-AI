"use client";
import { useEffect } from "react";

/** Give each page a descriptive browser title (WCAG 2.4.2), e.g. "Courses · BLECA AI". */
export function useTitle(title: string | null | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · BLECA AI`;
  }, [title]);
}
