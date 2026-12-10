import React from "react";
import {
  BarChartOutlined,
  CloseOutlined,
  CloudUploadOutlined,
  CodeOutlined,
  DashboardOutlined,
  EyeInvisibleOutlined,
  MailOutlined,
  MessageOutlined,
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
  | "adult"
  | "tag"
  | "user"
  | "contact"
  | "emails"
  | "danger";

export const ADMIN_TABS: {
  key: AdminDisplay;
  /** The tab's name in the URL: /admin?page=<page> */
  page: string;
  /** The tab's accessible name, also its tooltip */
  label: string;
  /** The short name shown in the header, next to the icon */
  short: string;
  icon: React.ReactNode;
}[] = [
  // Development only: always first, and always in green (a dev tool)
  {
    key: "dev",
    page: "dev",
    label: "Dev: be another user",
    short: "Dev",
    icon: <CodeOutlined />,
  },
  {
    key: "overview",
    page: "overview",
    label: "Overview",
    short: "Overview",
    icon: <DashboardOutlined />,
  },
  {
    key: "stats",
    page: "stats",
    label: "Content statistics",
    short: "Content",
    icon: <BarChartOutlined />,
  },
  {
    key: "upload",
    page: "uploads",
    label: "Upload",
    short: "Upload",
    icon: <CloudUploadOutlined />,
  },
  {
    key: "pic",
    page: "pictures",
    label: "Pictures",
    short: "Pictures",
    icon: <PictureOutlined />,
  },
  {
    key: "adult",
    page: "18",
    label: "Pictures that are probably 18+",
    short: "+18",
    icon: <EyeInvisibleOutlined />,
  },
  {
    key: "tag",
    page: "tags",
    label: "Tags",
    short: "Tags",
    icon: <TagsOutlined />,
  },
  {
    key: "user",
    page: "users",
    label: "Users",
    short: "Users",
    icon: <TeamOutlined />,
  },
  {
    key: "contact",
    page: "contact",
    label: "Contact messages",
    short: "Contact",
    icon: <MessageOutlined />,
  },
  {
    key: "emails",
    page: "emails",
    label: "Emails",
    short: "Emails",
    icon: <MailOutlined />,
  },
  // Always last: actions that affect every user, in red
  {
    key: "danger",
    page: "danger",
    label: "Danger",
    short: "Danger",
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
  /** A number shown on a tab (unread contact messages...), when above 0 */
  counts?: Partial<Record<AdminDisplay, number>>;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  selected,
  setDisplay,
  tabs,
  onClose,
  counts,
}) => {
  const visible = ADMIN_TABS.filter((tab) => !tabs || tabs.includes(tab.key));
  return (
    <header className="adminHeader__main">
      <div className="adminHeader__top">
        <div className="adminHeader__title">
          <div className="adminHeader__wordmark">kinkograph</div>
          <div className="adminHeader__subtitle">Administration</div>
        </div>
        {onClose && (
          <Tooltip title="Leave admin" placement="bottomRight">
            <button
              type="button"
              aria-label="Leave admin"
              className="adminHeader__close"
              onClick={onClose}
            >
              <CloseOutlined />
            </button>
          </Tooltip>
        )}
      </div>
      <nav className="adminHeader__nav" role="tablist" aria-label="Admin">
        {visible.map((tab) => (
          <Tooltip
            key={tab.key}
            title={tab.label !== tab.short ? tab.label : undefined}
            placement="bottom"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selected === tab.key}
              aria-label={tab.label}
              className={`adminHeader__element${
                selected === tab.key ? " adminHeader__elementSelected" : ""
              }${tab.key === "dev" ? " adminHeader__elementDev" : ""}${
                tab.key === "danger" ? " adminHeader__element--danger" : ""
              }`}
              onClick={() => setDisplay(tab.key)}
            >
              <span className="adminHeader__icon" aria-hidden>
                {tab.icon}
              </span>
              <span className="adminHeader__label">{tab.short}</span>
              {!!counts?.[tab.key] && (
                <span
                  className="adminHeader__count"
                  aria-label={`${counts[tab.key]} unread`}
                >
                  {counts[tab.key]}
                </span>
              )}
            </button>
          </Tooltip>
        ))}
      </nav>
    </header>
  );
};
