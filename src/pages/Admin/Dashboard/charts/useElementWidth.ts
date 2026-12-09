import { RefObject, useEffect, useState } from "react";

// Width of an element, kept up to date when it is resized
export const useElementWidth = (
  ref: RefObject<HTMLElement>,
  fallback = 600,
): number => {
  const [width, setWidth] = useState<number>(fallback);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const w = element.getBoundingClientRect().width;
      if (w > 0) setWidth(w);
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return width;
};
