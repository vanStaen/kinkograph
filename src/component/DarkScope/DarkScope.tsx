import React from "react";
import { ConfigProvider, theme } from "antd";

interface DarkScopeProps {
  children: React.ReactNode;
  /**
   * The antd algorithm inside: "dark" (default), or "default" to keep the
   * antd look the page always had (the login form of the welcome page)
   */
  antd?: "dark" | "default";
}

/**
 * Keeps a part of the app dark whatever the theme: the colour tokens of
 * theme.less are the dark ones inside it. Used where pictures are looked at
 * full size, and on the welcome page (over its background photo).
 */
export const DarkScope: React.FC<DarkScopeProps> = ({
  children,
  antd = "dark",
}) => (
  <ConfigProvider
    theme={{
      // Not the tokens of the theme of the app (its black colorBgBase)
      inherit: false,
      algorithm: antd === "dark" ? theme.darkAlgorithm : theme.defaultAlgorithm,
    }}
  >
    <div
      data-theme="dark"
      // The text colour is inherited: set it again from the dark tokens
      style={{ display: "contents", color: "var(--kg-text)" }}
    >
      {children}
    </div>
  </ConfigProvider>
);
