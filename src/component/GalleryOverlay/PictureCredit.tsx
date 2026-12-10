import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { fetchJson } from "../../helpers/api";

/**
 * "Uploaded by <username>", with a link to their profile, when the
 * uploader chose to be credited (see the settings). Nothing otherwise.
 */
export const PictureCredit: React.FC<{ pictureId: number }> = ({
  pictureId,
}) => {
  const { t } = useTranslation();
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setUsername(null);
    fetchJson<{ username: string | null }>(
      `/pictures/credit/${pictureId}`,
    ).then((data) => {
      if (!cancelled) setUsername(data?.username ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [pictureId]);

  if (!username) return null;
  return (
    <div className="overlay__credit">
      {t("profile.creditBy")}{" "}
      <Link to={`/profile/${encodeURIComponent(username)}`}>@{username}</Link>
    </div>
  );
};
