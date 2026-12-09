import React from "react";
import { PictureOutlined } from "@ant-design/icons";

/** Shown while the first pictures of the moderation queue are loading */
export const ModerationLoader = () => (
  <div className="moderationLoader" role="status" aria-live="polite">
    <div className="moderationLoader__frames" aria-hidden="true">
      <span className="moderationLoader__frame" />
      <span className="moderationLoader__frame" />
      <span className="moderationLoader__frame">
        <PictureOutlined />
      </span>
    </div>
    <div className="moderationLoader__text">
      loading pictures for moderation
    </div>
  </div>
);
