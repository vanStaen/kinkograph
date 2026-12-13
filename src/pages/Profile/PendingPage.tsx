import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { PersonalHeader } from "../../component/PersonalSpace/PersonalHeader";
import { PersonalPage } from "../../component/PersonalSpace/PersonalPage";
import { PendingPictures } from "./PendingPictures";

import "./Profile.less";

/**
 * /pending: the pictures of the logged in user waiting for moderation, to
 * tag or withdraw. Linked from the sidebar of the profile on narrower
 * screens, where the sidebar only has room for a link.
 */
export const PendingPage = observer(() => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [count, setCount] = useState<number | null>(null);

  return (
    <PersonalPage>
      <div className="personalPage">
        <PersonalHeader
          section="profile"
          title={t("profile.pending")}
          subtitle={count !== null ? String(count) : undefined}
          onClose={() => navigate("/profile")}
        />
        <div className="profile__content pendingPage">
          <PendingPictures onCount={setCount} />
        </div>
      </div>
    </PersonalPage>
  );
});
