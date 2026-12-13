import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react";
import { PictureOutlined, RightOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { DropZone } from "../Admin/Uploader/DropZone/DropZone";
import { userStore } from "../../store/userStore";
import { ProfileAvatar } from "./ProfileAvatar";
import { UserSearch } from "./UserSearch";
import {
  ProfilePicture,
  displayName,
  getOwnPictures,
  profilePath,
} from "./profileApi";
import { usePictureUpload } from "./usePictureUpload";

import "./ProfileSidebar.less";

interface ProfileSidebarProps {
  /** Runs once pictures were uploaded */
  onUploaded?: () => unknown;
  /** Changes when one's pictures changed: the pending ones load again */
  refresh?: number;
}

/** Thumbnails shown in the sidebar; the rest are counted on the last one */
const MAX_PENDING = 9;

/**
 * Beside every profile, whoever's it is: what the logged in user does
 * (upload pictures, find people). Black in the dark theme, white in the
 * light one, with a gold edge: never taken for a part of the profile shown.
 * On narrower screens it goes above the profile (whose length is unknown)
 * as a compact bar: oneself, the upload and the search on one row.
 * The pictures waiting for moderation show as thumbnails, or, on narrower
 * screens, as a link to them (the pictures tab of one's profile).
 */
export const ProfileSidebar = observer(
  ({ onUploaded, refresh = 0 }: ProfileSidebarProps) => {
    const { t } = useTranslation();
    const { upload, isUploading, progress, contextHolder } =
      usePictureUpload(onUploaded);
    const [pending, setPending] = useState<ProfilePicture[]>([]);

    // Again once pictures were uploaded, withdrawn or put offline
    useEffect(() => {
      let current = true;
      Promise.resolve(getOwnPictures())
        .then((pictures) => {
          if (current) setPending(pictures?.pending ?? []);
        })
        // Nothing to show: the sidebar stays as it is
        .catch(() => undefined);
      return () => {
        current = false;
      };
    }, [refresh]);
    const me = {
      username: userStore.username ?? "",
      firstname: userStore.firstname,
      lastname: userStore.lastname,
      avatarUrl: userStore.avatar,
    };
    const pendingPath = me.username
      ? `${profilePath(me.username)}?tab=pictures`
      : null;
    const shown = pending.slice(0, MAX_PENDING);
    const more = pending.length - shown.length;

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
            shortLabel={t("profile.uploadTitle")}
          />
        </section>

        {pendingPath && pending.length > 0 && (
          <section className="sidebar__section sidebar__section--pending">
            <h2 className="sidebar__title">
              {t("profile.sidebarPending")}
              <span className="sidebar__count">{pending.length}</span>
            </h2>
            <ul className="sidebar__pending">
              {shown.map((picture, index) => (
                <li key={picture.id} className="sidebar__pendingThumb">
                  <Link
                    to={pendingPath}
                    aria-label={t("profile.sidebarPendingOpen")}
                  >
                    {picture.thumbUrl ? (
                      <img src={picture.thumbUrl} alt="" loading="lazy" />
                    ) : (
                      <PictureOutlined className="sidebar__pendingMissing" />
                    )}
                    {more > 0 && index === shown.length - 1 && (
                      <span className="sidebar__pendingMore">+{more}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
            {/* Narrower screens: only a link */}
            <Link className="sidebar__pendingLink" to={pendingPath}>
              <span className="sidebar__pendingLinkText">
                {t("profile.sidebarPendingLink", { count: pending.length })}
              </span>
              <RightOutlined aria-hidden />
            </Link>
          </section>
        )}

        <section className="sidebar__section sidebar__section--search">
          <UserSearch />
        </section>
      </aside>
    );
  },
);
