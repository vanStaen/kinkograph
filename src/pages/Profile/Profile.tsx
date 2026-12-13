import React, { useCallback, useEffect, useState } from "react";
import {
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { observer } from "mobx-react";
import { Badge, ConfigProvider, Tabs } from "antd";
import { useTranslation } from "react-i18next";

import { authStore } from "../../store/authStore";
import { userStore } from "../../store/userStore";
import { ErrorState } from "../../component/ErrorState/ErrorState";
import { PersonalHeader } from "../../component/PersonalSpace/PersonalHeader";
import { NotFound } from "../NotFound/NotFound";
import { toApiError } from "../../helpers/errors";
import { ProfileHeader } from "./ProfileHeader";
import { Activity } from "./Activity";
import { Following } from "./Following";
import { Friends } from "./Friends";
import { MyPictures } from "./MyPictures";
import { ProfileFavorites } from "./ProfileFavorites";
import { ProfileSidebar } from "./ProfileSidebar";
import { ProfileData, getFriendRequests, getProfile } from "./profileApi";
import { GOLD_THEME } from "../../style/goldTheme";
import { Loader } from "../../component/Loader/Loader";

import "./Profile.less";

const OWN_TABS = ["pictures", "activity", "following", "friends"];
const VISITOR_TABS = ["activity", "following", "friends", "favorites"];

/** The profile of a user, as the viewer sees it */
const ProfileView = observer(({ username }: { username: string }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [requests, setRequests] = useState(0);
  // Pictures uploaded from the sidebar: one's own pictures load again
  const [uploads, setUploads] = useState(0);
  // One's pictures withdrawn or put offline: the sidebar loads them again
  const [pictureChanges, setPictureChanges] = useState(0);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await getProfile(username);
      setProfile(data);
      if (data.isOwn) {
        const pending = await getFriendRequests().catch(() => []);
        setRequests(pending.length);
      }
    } catch (err) {
      setError(err);
    }
  }, [username]);

  useEffect(() => {
    setProfile(null);
    load();
  }, [load]);

  if (error) {
    return toApiError(error).kind === "notFound" ? (
      <NotFound message={t("profile.notFound")} />
    ) : (
      <ErrorState error={error} onRetry={load} />
    );
  }
  // The same header as the favorites and the collections; the profile of
  // someone else lights none of the sections
  const header = (
    <PersonalHeader
      section={profile?.isOwn ? "profile" : null}
      title={t("profile.title")}
      onClose={() => navigate("/")}
      showNav={!authStore.isGuest}
    />
  );

  if (!profile) {
    return (
      <div className="profile">
        <div className="personalPage">
          {header}
          <Loader fullscreen />
        </div>
      </div>
    );
  }

  // What the privacy settings of the user let the viewer see
  const visibility = profile.visibility ?? {
    profile: true,
    activity: true,
    following: true,
  };
  // The favorites only show when the user opens them to the viewer (one's
  // own have their own page)
  const tabs = (profile.isOwn ? OWN_TABS : VISITOR_TABS).filter(
    (tab) =>
      tab === "pictures" ||
      (visibility.profile &&
        (tab !== "activity" || visibility.activity) &&
        (tab !== "following" || visibility.following) &&
        (tab !== "favorites" || visibility.favorites)),
  );
  const requestedTab = searchParams.get("tab");
  const activeTab =
    requestedTab && tabs.includes(requestedTab) ? requestedTab : tabs[0];

  const items = [
    profile.isOwn && {
      key: "pictures",
      label: t("profile.tabMyPictures"),
      children: (
        <MyPictures
          onChange={() => {
            setPictureChanges((count) => count + 1);
            return load();
          }}
          uploads={uploads}
        />
      ),
    },
    {
      key: "activity",
      label: t("profile.tabActivity"),
      children: <Activity user={profile.user} />,
    },
    {
      key: "following",
      label: t("profile.tabFollowing"),
      children: <Following username={profile.user.username} />,
    },
    {
      key: "friends",
      label: (
        <Badge
          count={profile.isOwn ? requests : 0}
          size="small"
          offset={[8, 0]}
        >
          {t("profile.tabFriends")}
        </Badge>
      ),
      children: (
        <Friends
          username={profile.user.username}
          isOwn={profile.isOwn}
          onChange={load}
        />
      ),
    },
    {
      key: "favorites",
      label: t("profile.tabFavorites"),
      children: <ProfileFavorites username={profile.user.username} />,
    },
  ].filter((item) => item && tabs.includes(item.key)) as {
    key: string;
    label: React.ReactNode;
    children: React.ReactNode;
  }[];

  return (
    // Gold where antd would be blue, modals included
    <ConfigProvider theme={GOLD_THEME}>
      <div className="profile">
        <div className="personalPage">
          {header}
          <div className="profile__layout">
            {/* What the logged in user does, whoever's profile it is.
                Guests can neither upload nor look for users. */}
            {!authStore.isGuest && (
              <ProfileSidebar
                onUploaded={() => setUploads((count) => count + 1)}
                refresh={uploads + pictureChanges}
              />
            )}
            <div className="profile__content">
              <ProfileHeader
                profile={profile}
                onChange={load}
                canInteract={!authStore.isGuest}
              />
              {!visibility.profile ? (
                <p className="profile__private" role="status">
                  {t("profile.private")}
                </p>
              ) : items.length > 0 ? (
                <Tabs
                  className="profile__tabs"
                  activeKey={activeTab}
                  destroyOnHidden
                  onChange={(tab) =>
                    setSearchParams({ tab }, { replace: true })
                  }
                  items={items}
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </ConfigProvider>
  );
});

/**
 * /profile/:username, and /profile for one's own. For logged in users and
 * guests; guests have no profile of their own.
 */
export const Profile = observer(() => {
  const { t } = useTranslation();
  const { username } = useParams();

  if (authStore.loading) return null;
  if (!authStore.hasAccess) return <Navigate to="/" replace />;

  if (username) {
    return <ProfileView key={username} username={username} />;
  }
  if (authStore.isGuest) {
    return <NotFound message={t("profile.guestNoProfile")} />;
  }
  if (userStore.username) {
    return (
      <Navigate
        to={`/profile/${encodeURIComponent(userStore.username)}`}
        replace
      />
    );
  }
  return null;
});
