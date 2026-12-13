import React, { useRef, useState } from "react";
import { Button, Modal, Space, Tooltip, notification } from "antd";
import {
  CameraOutlined,
  CheckOutlined,
  DeleteOutlined,
  PictureOutlined,
  StopOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { confirmDialog } from "../../helpers/confirmAction";
import { notifyError } from "../../helpers/notifyError";
import { userStore } from "../../store/userStore";
import { ProfileAvatar } from "./ProfileAvatar";
import {
  ProfileData,
  block,
  displayName,
  follow,
  removeAvatar,
  removeCover,
  removeFriendship,
  requestFriendship,
  unblock,
  unfollow,
  uploadAvatar,
  uploadCover,
} from "./profileApi";
import { NOTIFICATION_PLACEMENT, toast } from "../../helpers/toast";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

/** How many days ago a day (YYYY-MM-DD) was, in the time zone of the viewer */
export const daysAgo = (day: string, now = new Date()): number => {
  const [year, month, date] = day.split("-").map(Number);
  const then = Date.UTC(year, month - 1, date);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((today - then) / DAY_IN_MS));
};

interface ProfileHeaderProps {
  profile: ProfileData;
  /** Reloads the profile, once something changed */
  onChange: () => Promise<unknown> | void;
  /** Whether the viewer can follow and ask to be friends (not a guest) */
  canInteract: boolean;
}

/** Avatar (editable on one's own profile) and the uploaded avatar */
const AvatarEditor = ({
  profile,
  onChange,
}: Pick<ProfileHeaderProps, "profile" | "onChange">) => {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async (action: () => Promise<{ avatarUrl: string | null }>) => {
    setIsSaving(true);
    try {
      const { avatarUrl } = await action();
      // The menu of the gallery shows it too
      userStore.setAvatar(avatarUrl);
      notification.success({
        title: t("profile.avatarSaved"),
        placement: NOTIFICATION_PLACEMENT,
      });
      await onChange();
    } catch (err) {
      notifyError(err, t("profile.avatarFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allows choosing the same file again later
    event.target.value = "";
    if (file) save(() => uploadAvatar(file));
  };

  return (
    <div className="profile__avatarEditor">
      <ProfileAvatar user={profile.user} size={112} />
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="profile__avatarInput"
        data-testid="avatar-input"
        onChange={handleFile}
      />
      <Space className="profile__avatarButtons" size={4}>
        <Tooltip title={t("profile.changeAvatar")}>
          <Button
            shape="circle"
            size="small"
            icon={<CameraOutlined />}
            loading={isSaving}
            aria-label={t("profile.changeAvatar")}
            onClick={() => input.current?.click()}
          />
        </Tooltip>
        {profile.user.avatarUrl && (
          <Tooltip title={t("profile.removeAvatar")}>
            <Button
              shape="circle"
              size="small"
              icon={<DeleteOutlined />}
              disabled={isSaving}
              aria-label={t("profile.removeAvatar")}
              onClick={() => save(removeAvatar)}
            />
          </Tooltip>
        )}
      </Space>
    </div>
  );
};

/** Changes or removes the picture behind the header of one's profile */
const CoverEditor = ({
  profile,
  onChange,
}: Pick<ProfileHeaderProps, "profile" | "onChange">) => {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async (action: () => Promise<unknown>) => {
    setIsSaving(true);
    try {
      await action();
      notification.success({
        title: t("profile.coverSaved"),
        placement: NOTIFICATION_PLACEMENT,
      });
      await onChange();
    } catch (err) {
      notifyError(err, t("profile.coverFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allows choosing the same file again later
    event.target.value = "";
    if (file) save(() => uploadCover(file));
  };

  return (
    <div className="profile__coverEditor">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="profile__avatarInput"
        data-testid="cover-input"
        onChange={handleFile}
      />
      <Space size={4}>
        <Tooltip title={t("profile.changeCover")}>
          <Button
            shape="circle"
            size="small"
            icon={<PictureOutlined />}
            loading={isSaving}
            aria-label={t("profile.changeCover")}
            onClick={() => input.current?.click()}
          />
        </Tooltip>
        {profile.user.coverUrl && (
          <Tooltip title={t("profile.removeCover")}>
            <Button
              shape="circle"
              size="small"
              icon={<DeleteOutlined />}
              disabled={isSaving}
              aria-label={t("profile.removeCover")}
              onClick={() => save(removeCover)}
            />
          </Tooltip>
        )}
      </Space>
    </div>
  );
};

/** Follow, and ask to be friends (or answer), from someone's profile */
const SocialActions = ({
  profile,
  onChange,
}: Pick<ProfileHeaderProps, "profile" | "onChange">) => {
  const { t } = useTranslation();
  const [modal, contextHolder] = Modal.useModal();
  const [busy, setBusy] = useState(false);
  const { relation, user } = profile;
  if (!relation) return null;
  const name = displayName(user);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await onChange();
    } catch (err) {
      notifyError(err, t("profile.actionFailed"));
    } finally {
      setBusy(false);
    }
  };

  // A notification says the request is sent (the button then cancels it)
  const sendFriendRequest = async () => {
    const { friendship } = await requestFriendship(user.username);
    if (friendship === "requested") toast.success(t("profile.requestSent"));
  };

  const blockUser = () =>
    confirmDialog(modal.confirm, {
      title: t("profile.blockConfirm", { name }),
      content: t("profile.blockText"),
      okText: t("profile.block"),
      cancelText: t("confirm.cancel"),
      onOk: () => run(() => block(user.username)),
    });

  // A user the viewer blocked: they can only unblock them
  if (relation.isBlocked) {
    return (
      <div className="profile__actions">
        <p className="profile__help">{t("profile.isBlocked")}</p>
        <Button
          icon={<StopOutlined />}
          disabled={busy}
          onClick={() => run(() => unblock(user.username))}
        >
          {t("profile.unblock")}
        </Button>
      </div>
    );
  }

  const unfriend = () =>
    confirmDialog(modal.confirm, {
      title: t("profile.unfriendConfirm", { name }),
      content: t("profile.unfriendText"),
      okText: t("profile.unfriend"),
      cancelText: t("confirm.cancel"),
      onOk: () => run(() => removeFriendship(user.username)),
    });

  const followButton = (
    <Button
      type={relation.isFollowing ? "default" : "primary"}
      disabled={busy}
      onClick={() =>
        run(() =>
          relation.isFollowing
            ? unfollow(user.username)
            : follow(user.username),
        )
      }
    >
      {relation.isFollowing ? t("profile.unfollow") : t("profile.follow")}
    </Button>
  );

  let friendship: React.ReactNode;
  switch (relation.friendship) {
    case "friends":
      friendship = (
        <Tooltip title={t("profile.unfriend")}>
          <Button icon={<CheckOutlined />} disabled={busy} onClick={unfriend}>
            {t("profile.isFriend")}
          </Button>
        </Tooltip>
      );
      break;
    case "requested":
      friendship = (
        <Button
          disabled={busy}
          onClick={() => run(() => removeFriendship(user.username))}
        >
          {t("profile.cancelRequest")}
        </Button>
      );
      break;
    case "incoming":
      friendship = null;
      break;
    default:
      // The user may not accept requests from the viewer (their settings)
      friendship =
        relation.canRequestFriendship === false ? (
          <Tooltip title={t("profile.noFriendRequests")}>
            <Button icon={<UserAddOutlined />} disabled>
              {t("profile.addFriend")}
            </Button>
          </Tooltip>
        ) : (
          <Button
            icon={<UserAddOutlined />}
            disabled={busy}
            onClick={() => run(sendFriendRequest)}
          >
            {t("profile.addFriend")}
          </Button>
        );
  }

  return (
    <div className="profile__actions">
      {contextHolder}
      <Space wrap>
        {followButton}
        {friendship}
        <Tooltip title={t("profile.block")}>
          <Button
            icon={<StopOutlined />}
            disabled={busy}
            aria-label={t("profile.block")}
            onClick={blockUser}
          />
        </Tooltip>
      </Space>
      {relation.friendship === "incoming" && (
        <div className="profile__incoming" role="status">
          <span>{t("profile.incomingRequest", { name })}</span>
          <Space>
            <Button
              type="primary"
              size="small"
              disabled={busy}
              onClick={() => run(() => requestFriendship(user.username))}
            >
              {t("profile.accept")}
            </Button>
            <Button
              size="small"
              disabled={busy}
              onClick={() => run(() => removeFriendship(user.username))}
            >
              {t("profile.decline")}
            </Button>
          </Space>
        </div>
      )}
    </div>
  );
};

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  profile,
  onChange,
  canInteract,
}) => {
  const { t, i18n } = useTranslation();
  const { user, counts } = profile;
  const name = displayName(user);

  const lastOnlineText = (day: string) => {
    const days = daysAgo(day);
    if (days === 0) return t("profile.lastOnlineToday");
    if (days === 1) return t("profile.lastOnlineYesterday");
    return t("profile.lastOnlineDaysAgo", { count: days });
  };

  return (
    <header
      className={
        user.coverUrl
          ? "profile__header profile__header--withCover"
          : "profile__header"
      }
    >
      {user.coverUrl && (
        <div
          className="profile__cover"
          data-testid="profile-cover"
          style={{ backgroundImage: `url("${user.coverUrl}")` }}
        />
      )}
      {profile.isOwn && <CoverEditor profile={profile} onChange={onChange} />}
      <div className="profile__identity">
        {profile.isOwn ? (
          <AvatarEditor profile={profile} onChange={onChange} />
        ) : (
          <ProfileAvatar user={user} size={112} />
        )}
        <div className="profile__identityText">
          <h1 className="profile__name">{name}</h1>
          <div className="profile__meta">
            {name !== user.username && (
              <span className="profile__handle">@{user.username}</span>
            )}
            <span className="profile__since">
              {t("profile.memberSince", {
                date: new Date(user.createdAt).toLocaleDateString(
                  i18n.language,
                  { year: "numeric", month: "long" },
                ),
              })}
            </span>
            {user.lastOnline && (
              <span className="profile__lastOnline">
                {t("profile.lastOnline", {
                  when: lastOnlineText(user.lastOnline),
                })}
              </span>
            )}
          </div>
          {canInteract && !profile.isOwn && (
            <SocialActions profile={profile} onChange={onChange} />
          )}
        </div>
      </div>
      {counts && (
        <dl className="profile__counts">
          {(
            [
              ["pictures", counts.pictures],
              ["followers", counts.followers],
              ["following", counts.following],
              ["friends", counts.friends],
            ] as const
          ).map(([key, value]) => (
            <div key={key} className="profile__countItem">
              <dt>{t(`profile.${key}`)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
};
