import React, { useState, useEffect } from "react";
import { notification } from "antd";
import { CameraOutlined, FileImageOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { Login } from "../../component/Login/Login";
import { FooterStartPage } from "../../component/FooterStartPage/FooterStartPage";
import { LanguageDropDown } from "../../component/LanguageDropDown/LanguageDropDown";
import {
  getNewPicSinceDays,
  getTotalPictures,
} from "../../store/calls/getPictures";
import { getTagsCount } from "../../store/calls/getTags";
import { authStore } from "../../store/authStore";
import { isMobileCheck } from "../../helpers/checkMobileTablet";

import { DarkScope } from "../../component/DarkScope/DarkScope";

import "./Welcome.less";

const COUNT_PICTURE_SINCE_DAYS = 30;
const TEASER_NEW_PICTURES = "welcome-teaser-new-pictures";
const TEASER_TOTAL = "welcome-teaser-total";

export const Welcome = ({ signup = false }) => {
  const { t } = useTranslation();
  const [loginWithCode, setLoginWithCode] = useState(false);

  useEffect(() => {
    if (isMobileCheck()) {
      return;
    }
    // Cleared when the page unmounts (after logging in, or the double mount
    // of React's StrictMode in development), so each teaser shows once.
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const showLater = (delay: number, show: () => void) => {
      timers.push(
        setTimeout(() => {
          if (!cancelled && authStore.hasAccess === false) {
            show();
          }
        }, delay),
      );
    };

    const teaserNotifications = async () => {
      const [numbNewPicSince30Days, totalPictures, totalTags] =
        await Promise.all([
          getNewPicSinceDays(COUNT_PICTURE_SINCE_DAYS),
          getTotalPictures(),
          getTagsCount(),
        ]);
      if (cancelled) {
        return;
      }

      if (numbNewPicSince30Days > 0) {
        showLater(3000, () =>
          notification.open({
            key: TEASER_NEW_PICTURES,
            title: `${numbNewPicSince30Days} ${t("welcome.newPicturesAdded")} ${COUNT_PICTURE_SINCE_DAYS} ${t("welcome.days")}`,
            placement: "bottomLeft",
            className: "app__blackNotification",
            duration: 0,
            icon: <CameraOutlined style={{ color: "var(--kg-text-subtle)" }} />,
          }),
        );
      }

      showLater(6000, () =>
        notification.open({
          key: TEASER_TOTAL,
          title: `${t("welcome.aTotalOf")} ${totalPictures} ${t("welcome.picOrganisedWith")} ${totalTags} ${t("welcome.tagsKeywords")}`,
          placement: "bottomLeft",
          className: "app__blackNotification",
          duration: 0,
          icon: (
            <FileImageOutlined style={{ color: "var(--kg-text-subtle)" }} />
          ),
        }),
      );
    };

    teaserNotifications().catch(console.error);

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      notification.destroy(TEASER_NEW_PICTURES);
      notification.destroy(TEASER_TOTAL);
    };
  }, [t]);

  // The welcome page is laid over a photo: it keeps its look in both themes
  return (
    <DarkScope antd="default">
      <div className="welcome__main">
        <LanguageDropDown />
        <div className="welcome__container">
          <div className="App__title">&nbsp;kinkograph</div>
          <Login loginWithCode={loginWithCode} signup={signup} />
        </div>
        <FooterStartPage
          loginWithCode={loginWithCode}
          setLoginWithCode={setLoginWithCode}
        />
      </div>
    </DarkScope>
  );
};
