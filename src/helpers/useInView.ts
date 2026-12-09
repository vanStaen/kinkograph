import { useEffect, useState, type RefObject } from "react";

interface UseInViewOptions {
  /** Margin around the viewport, to start before the element is visible */
  rootMargin?: string;
  /** Stays true once the element has been seen (for lazy loading) */
  once?: boolean;
}

/**
 * Whether the element of `ref` is in (or near) the viewport. Without
 * IntersectionObserver (old browsers, tests), the element counts as visible.
 */
export const useInView = (
  ref: RefObject<Element | null>,
  { rootMargin = "0px", once = false }: UseInViewOptions = {},
): boolean => {
  const [inView, setInView] = useState(
    typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) {
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, rootMargin, once]);

  return inView;
};
