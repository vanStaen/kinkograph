import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react";
import { Button } from "antd";
import { RightOutlined, UploadOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { DropZone } from "../Admin/Uploader/DropZone/DropZone";
import { userStore } from "../../store/userStore";
import { ProfileAvatar } from "./ProfileAvatar";
import { UserSearch } from "./UserSearch";
import { displayName, profilePath } from "./profileApi";
import { usePictureUpload } from "./usePictureUpload";

import "./ProfileSidebar.less";

interface ProfileSidebarProps {
  /** Runs once pictures were uploaded */
  onUploaded?: () => unknown;
}

/**
 * Beside every profile, whoever's it is: what the logged in user does
 * (upload pictures, find people). Black in the dark theme, white in the
 * light one, with a gold edge: never taken for a part of the profile shown.
 * On narrower screens it goes above the profile (whose length is unknown)
 * as one minimal row: an upload button and the search of users.
 */
export const ProfileSidebar = observer(
  ({ onUploaded }: ProfileSidebarProps) => {
    const { t } = useTranslation();
    const { upload, isUploading, progress, contextHolder } =
      usePictureUpload(onUploaded);
    const fileInput = useRef<HTMLInputElement>(null);
    const me = {
      username: userStore.username ?? "",
      firstname: userStore.firstname,
      lastname: userStore.lastname,
      avatarUrl: userStore.avatar,
    };

    return (
      <aside className="sidebar" aria-label={t("profile.sidebarTitle")}>
        {contextHolder}
        {me.username && (
          <Link className="sidebar__me" to={profilePath(me.username)}>
            <ProfileAvatar user={me} size={44} />
            <span className="sidebar__meText">
              <span className="sidebar__meName">{displayName(me)}</span>
              <span className="sidebar__meHandle">@{me.username}</span>
            </span>
            <RightOutlined className="sidebar__meArrow" aria-hidden />
          </Link>
        )}

        <section className="sidebar__section">
          <h2 className="sidebar__title">{t("profile.uploadTitle")}</h2>
          <p className="sidebar__help">{t("profile.uploadIntro")}</p>
          <DropZone
            large={false}
            isUploading={isUploading}
            uploadProgress={progress}
            onFiles={upload}
          />
        </section>

        <section className="sidebar__section sidebar__section--search">
          <UserSearch
            action={
              // The upload of the minimal row (narrower screens)
              <span className="sidebar__quickUpload">
                <input
                  ref={fileInput}
                  type="file"
                  className="sidebar__fileInput"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  tabIndex={-1}
                  aria-hidden
                  disabled={isUploading}
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    // Allows choosing the same file again later
                    event.target.value = "";
                    if (files.length > 0) upload(files);
                  }}
                />
                <Button
                  icon={<UploadOutlined />}
                  loading={isUploading}
                  aria-label={t("profile.uploadTitle")}
                  onClick={() => fileInput.current?.click()}
                >
                  {isUploading && progress[1] > 0
                    ? `${progress[0]}/${progress[1]}`
                    : t("profile.uploadShort")}
                </Button>
              </span>
            }
          />
        </section>
      </aside>
    );
  },
);
