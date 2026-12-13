import React from "react";

import "./Loader.less";

export type LoaderSize = "small" | "default" | "large";

export interface LoaderProps {
  /**
   * Centre the loader in the screen (fixed over the page, clicks go through
   * to the header and menus) instead of in the space of its parent.
   */
  fullscreen?: boolean;
  size?: LoaderSize;
  /** A short word under the ring, e.g. "loading". */
  label?: string;
  className?: string;
}

/**
 * The loader of the app: a gold ring that turns, the same everywhere
 * something loads. Pages and panels waiting for their content use it with
 * `fullscreen`; places that wait inside a card or a row use it as is.
 */
export const Loader = ({
  fullscreen = false,
  size = "default",
  label,
  className,
}: LoaderProps) => (
  <div
    className={[
      "kgLoader",
      `kgLoader--${size}`,
      fullscreen && "kgLoader--fullscreen",
      className,
    ]
      .filter(Boolean)
      .join(" ")}
    role="status"
    aria-live="polite"
    aria-label={label ?? "Loading"}
  >
    <LoaderRing />
    {label && <span className="kgLoader__label">{label}</span>}
  </div>
);

/**
 * The ring alone, one em wide. Also the indicator of every antd <Spin> (set
 * once in App.tsx), so its size follows the font size around it.
 */
export const LoaderRing = ({ className }: { className?: string }) => (
  <span
    className={["kgLoader__ring", className].filter(Boolean).join(" ")}
    aria-hidden="true"
  />
);
