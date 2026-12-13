import React, { useState } from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react";
import { RightOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { DropZone } from "../Admin/Uploader/DropZone/DropZone";
import { userStore } from "../../store/userStore";
import { ProfileAvatar } from "./ProfileAvatar";
import { UserSearch } from "./UserSearch";
import { PendingPictures } from "./PendingPictures";
import { displayName, profilePath } from "./profileApi";
import { usePictureUpload } from "./usePictureUpload";

import "./ProfileSidebar.less";

interface ProfileSidebarProps {
  /** Runs once pictures were uploaded */
  onUploaded?: () => unknown;
  /** Changes when one's pictures changed: the pending ones load again */
  refresh?: number;
  /** Runs once a picture waiting for moderation was withdrawn */
  onPendingChange?: () => unknown;
}

/** The page of the pictures waiting for moderation (narrower screens) */
export const PENDING_PATH = "/pending";

/**
 * Beside every profile, whoever's it is: what the logged in user does
 * (upload pictures, find people). Black in the dark theme, white in the
 * light one, with a gold edge: never taken for a part of the profile shown.
 * On narrower screens it goes above the profile (whose length is unknown)
 * as a compact bar: oneself, the upload and the search on one row.
 * The pictures waiting for moderation show here, to tag or withdraw; on
 * narrower screens only a link to them, on a page of their own.
 */
export const ProfileSidebar = observer(
  ({ onUploaded, refresh = 0, onPendingChange }: ProfileSidebarProps) => {
    const { t } = useTranslation();
    const { upload, isUploading, progress, contextHolder } =
      usePictureUpload(onUploaded);
    const [pendingCount, setPendingCount] = useState<number | null>(null);
    const me = {
      username: userStore.username ?? "",
      firstname: userStore.firstname,
      lastname: userStore.lastname,
      avatarUrl: userStore.avatar,
    };

    const pendingLinkContent = (
      <>
        <span className="sidebar__pendingBadge">{pendingCount ?? 0}</span>
        <span className="sidebar__pendingLinkText">
          {t("profile.sidebarPendingLink", { count: pendingCount ?? 0 })}
        </span>
        <RightOutlined className="sidebar__pendingArrow" aria-hidden />
      </>
    );

    return (
      <aside className="sidebar" aria-label={t("profile.sidebarTitle")}>
        {contextHolder}
        {/* Says whose it is: the logged in user's, not the profile shown */}
        <p className="sidebar__heading">{t("profile.sidebarTitle")}</p>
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
            shortLabel={t("profile.uploadTitle")}
          />
        </section>

        <section className="sidebar__section sidebar__section--pending">
          <h2 className="sidebar__title">
            {t("profile.pending")}
            {pendingCount !== null && (
              <span className="sidebar__count">{pendingCount}</span>
            )}
          </h2>
          <PendingPictures
            refresh={refresh}
            onChange={onPendingChange}
            onCount={setPendingCount}
          />
          {/* Narrower screens: only a link, to a page of their own;
              disabled while no picture is waiting */}
          {pendingCount ? (
            <Link className="sidebar__pendingLink" to={PENDING_PATH}>
              {pendingLinkContent}
            </Link>
          ) : (
            <span
              className="sidebar__pendingLink sidebar__pendingLink--disabled"
              aria-disabled="true"
            >
              {pendingLinkContent}
            </span>
          )}
        </section>

        <section className="sidebar__section sidebar__section--search">
          <UserSearch />
        </section>
      </aside>
    );
  },
);
