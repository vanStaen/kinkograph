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
  label: string;
  icon: React.ReactNode;
}[] = [
  // Development only: always first, and always in green (a dev tool)
  { key: "dev", label: "Dev: be another user", icon: <CodeOutlined /> },
  { key: "overview", label: "Overview", icon: <DashboardOutlined /> },
  { key: "stats", label: "Content statistics", icon: <BarChartOutlined /> },
  { key: "upload", label: "Upload", icon: <CloudUploadOutlined /> },
  { key: "pic", label: "Pictures", icon: <PictureOutlined /> },
  { key: "tag", label: "Tags", icon: <TagsOutlined /> },
  { key: "user", label: "Users", icon: <TeamOutlined /> },
  { key: "emails", label: "Emails", icon: <MailOutlined /> },
  // Always last: actions that affect every user, in red
  { key: "danger", label: "Danger", icon: <WarningOutlined /> },
];

export const isAdminDisplay = (value: unknown): value is AdminDisplay =>
  ADMIN_TABS.some((tab) => tab.key === value);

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
