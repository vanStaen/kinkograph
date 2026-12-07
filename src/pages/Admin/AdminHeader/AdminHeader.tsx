import React, { useState } from "react";
import {
  CloudUploadOutlined,
  PictureOutlined,
  TagsOutlined,
  TeamOutlined,
} from "@ant-design/icons";

import "./AdminHeader.less";

const TABS = [
  { key: "upload", label: "Upload", icon: <CloudUploadOutlined /> },
  { key: "pic", label: "Pictures", icon: <PictureOutlined /> },
  { key: "tag", label: "Tags", icon: <TagsOutlined /> },
  { key: "user", label: "Users", icon: <TeamOutlined /> },
];

export const AdminHeader = (props) => {
  const [selected, setSelected] = useState("upload");
  const clickHandler = (target) => {
    setSelected(target);
    props.setDisplay(target);
  };

  return (
    <nav className="adminHeader__main" role="tablist" aria-label="Admin">
      {TABS.map((tab) => (
        <button
          type="button"
          role="tab"
          key={tab.key}
          aria-selected={selected === tab.key}
          className={`adminHeader__element${
            selected === tab.key ? " adminHeader__elementSelected" : ""
          }`}
          onClick={() => clickHandler(tab.key)}
        >
          <span className="adminHeader__elementIcon">{tab.icon}</span>
          <span className="adminHeader__elementLabel">{tab.label}</span>
        </button>
      ))}
    </nav>
  );
};
