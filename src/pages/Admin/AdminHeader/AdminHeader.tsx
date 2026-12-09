import React from "react";
import {
  BarChartOutlined,
  CloseOutlined,
  CloudUploadOutlined,
  CodeOutlined,
  DashboardOutlined,
  MailOutlined,
  PictureOutlined,
  TagsOutlined,
  TeamOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Tooltip } from "antd";

import "./AdminHeader.less";

export type AdminDisplay =
  | "dev"
  | "overview"
  | "stats"
  | "upload"
  | "pic"
  | "tag"
  | "user"
  | "emails"
  | "danger";

export const ADMIN_TABS: {
  key: AdminDisplay;
  /** The tab's name in the URL: /admin?page=<page> */
  page: string;
  label: string;
  icon: React.ReactNode;
}[] = [
  // Development only: always first, and always in green (a dev tool)
  {
    key: "dev",
    page: "dev",
    label: "Dev: be another user",
    icon: <CodeOutlined />,
  },
  {
    key: "overview",
    page: "overview",
    label: "Overview",
    icon: <DashboardOutlined />,
  },
  {
    key: "stats",
    page: "stats",
    label: "Content statistics",
    icon: <BarChartOutlined />,
  },
  {
    key: "upload",
    page: "uploads",
    label: "Upload",
    icon: <CloudUploadOutlined />,
  },
  {
    key: "pic",
    page: "pictures",
    label: "Pictures",
    icon: <PictureOutlined />,
  },
  { key: "tag", page: "tags", label: "Tags", icon: <TagsOutlined /> },
  { key: "user", page: "users", label: "Users", icon: <TeamOutlined /> },
  { key: "emails", page: "emails", label: "Emails", icon: <MailOutlined /> },
  // Always last: actions that affect every user, in red
  {
    key: "danger",
    page: "danger",
    label: "Danger",
    icon: <WarningOutlined />,
  },
];

/** The tab a URL value names: its page name, or its key (older links) */
export const adminDisplayFromPage = (
  value: string | null,
): AdminDisplay | undefined =>
  ADMIN_TABS.find((tab) => tab.page === value || tab.key === value)?.key;

/** The URL value of a tab: /admin?page=<value> */
export const adminPageOf = (display: AdminDisplay): string =>
  ADMIN_TABS.find((tab) => tab.key === display)?.page ?? display;

interface AdminHeaderProps {
  selected: AdminDisplay;
  setDisplay: (display: AdminDisplay) => void;
  /** The tabs to show, in the order of ADMIN_TABS (all by default) */
  tabs?: AdminDisplay[];
  /** Leaves the admin section (the X on the right, when given) */
  onClose?: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  selected,
  setDisplay,
  tabs,
  onClose,
}) => {
  const visible = ADMIN_TABS.filter((tab) => !tabs || tabs.includes(tab.key));
  // The tabs share the width left of the close button
  const tabWidth = onClose
    ? `calc((100% - var(--admin-close-width)) / ${visible.length})`
    : `${100 / visible.length}%`;
  return (
    <div className="adminHeader__main" role="tablist" aria-label="Admin">
      {visible.map((tab) => (
        <Tooltip key={tab.key} title={tab.label} placement="bottom">
          <div
            role="tab"
            tabIndex={0}
            aria-selected={selected === tab.key}
            aria-label={tab.label}
            className={`adminHeader__element${
              selected === tab.key ? " adminHeader__elementSelected" : ""
            }${tab.key === "dev" ? " adminHeader__elementDev" : ""}${
              tab.key === "danger" ? " adminHeader__element--danger" : ""
            }`}
            style={{ width: tabWidth }}
            onClick={() => setDisplay(tab.key)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setDisplay(tab.key);
              }
            }}
          >
            <div className="adminHeader__elementTitle">{tab.icon}</div>
          </div>
        </Tooltip>
      ))}
      {onClose && (
        <Tooltip title="Leave admin" placement="bottomRight">
          <button
            type="button"
            aria-label="Leave admin"
            className="adminHeader__element adminHeader__close"
            onClick={onClose}
          >
            <div className="adminHeader__elementTitle">
              <CloseOutlined />
            </div>
          </button>
        </Tooltip>
      )}
    </div>
  );
};
