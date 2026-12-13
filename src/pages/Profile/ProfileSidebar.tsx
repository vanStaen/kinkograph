import React from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react";
import { RightOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { DarkScope } from "../../component/DarkScope/DarkScope";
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
 * (upload pictures, find people). Black, so that it never passes for a
 * part of the profile shown.
 */
export const ProfileSidebar = observer(
  ({ onUploaded }: ProfileSidebarProps) => {
    const { t } = useTranslation();
    const { upload, isUploading, progress, contextHolder } =
      usePictureUpload(onUploaded);
    const me = {
      username: userStore.username ?? "",
      firstname: userStore.firstname,
      lastname: userStore.lastname,
      avatarUrl: userStore.avatar,
    };

    return (
      <DarkScope>
        <aside className="sidebar" aria-label={t("profile.sidebarTitle")}>
          {contextHolder}
          {me.username && (
            <Link className="sidebar__me" to={profilePath(me.username)}>
              <ProfileAvatar user={me} size={44} />
              <span className="sidebar__meText">
                <span className="sidebar__label">
                  {t("profile.signedInAs")}
                </span>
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

          <section className="sidebar__section">
            <UserSearch />
          </section>
        </aside>
      </DarkScope>
    );
  },
);
