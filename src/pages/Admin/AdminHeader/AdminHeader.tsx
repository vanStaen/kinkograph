import React from "react";
import {
  BarChartOutlined,
  CloudUploadOutlined,
  DashboardOutlined,
  PictureOutlined,
  TagsOutlined,
  TeamOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Tooltip } from "antd";

import "./AdminHeader.less";

export type AdminDisplay =
  "overview" | "stats" | "upload" | "pic" | "tag" | "user" | "danger";

// Danger stays the last tab: actions that affect every user
export const ADMIN_TABS: {
  key: AdminDisplay;
  label: string;
  icon: React.ReactNode;
}[] = [
  { key: "overview", label: "Overview", icon: <DashboardOutlined /> },
  { key: "stats", label: "Content statistics", icon: <BarChartOutlined /> },
  { key: "upload", label: "Upload", icon: <CloudUploadOutlined /> },
  { key: "pic", label: "Pictures", icon: <PictureOutlined /> },
  { key: "tag", label: "Tags", icon: <TagsOutlined /> },
  { key: "user", label: "Users", icon: <TeamOutlined /> },
  { key: "danger", label: "Danger", icon: <WarningOutlined /> },
];

const TABS = ADMIN_TABS;

export const isAdminDisplay = (value: unknown): value is AdminDisplay =>
  ADMIN_TABS.some((tab) => tab.key === value);

interface AdminHeaderProps {
  selected: AdminDisplay;
  setDisplay: (display: AdminDisplay) => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  selected,
  setDisplay,
}) => (
  <div className="adminHeader__main" role="tablist" aria-label="Admin">
    {TABS.map((tab) => (
      <Tooltip key={tab.key} title={tab.label} placement="bottom">
        <div
          role="tab"
          tabIndex={0}
          aria-selected={selected === tab.key}
          aria-label={tab.label}
          className={`adminHeader__element${
            selected === tab.key ? " adminHeader__elementSelected" : ""
          }${tab.key === "danger" ? " adminHeader__element--danger" : ""}`}
          style={{ width: `${100 / TABS.length}%` }}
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
  </div>
);
