import React, { useEffect, useMemo, useState } from "react";
import { Alert, Select, Spin } from "antd";

import { DevUser, DevUsers, fetchDevUsers, setDevUser } from "./devApi";

import "./DevTab.less";

const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : String(e);

/** "First Last (@username) · id 3", and whether admin / archived */
export const devUserLabel = (user: DevUser): string => {
  const name = [user.firstname, user.lastname].filter(Boolean).join(" ");
  return [
    `${name ? `${name} ` : ""}(@${user.username})`,
    `id ${user.id}`,
    user.is_admin ? "admin" : null,
    user.archived ? "archived" : null,
  ]
    .filter(Boolean)
    .join(" · ");
};

interface DevTabProps {
  /** Called once the user is changed (reloads the app by default) */
  onUserChanged?: () => void;
}

/**
 * Development only: choose the user the dev login shortcut of
 * `npm run dev:backend` authenticates the local requests as.
 */
export const DevTab: React.FC<DevTabProps> = ({
  onUserChanged = () => window.location.reload(),
}) => {
  const [data, setData] = useState<DevUsers | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchDevUsers()
      .then(setData)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const options = useMemo(
    () =>
      (data?.users ?? [])
        // Archived users are hidden, unless being one already
        .filter((user) => !user.archived || user.id === data?.userId)
        .map((user) => ({ value: user.id, label: devUserLabel(user) })),
    [data],
  );

  const handleChange = async (userId: number) => {
    if (userId === data?.userId) return;
    setSaving(true);
    setError(null);
    try {
      await setDevUser(userId);
      onUserChanged();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  };

  return (
    <div className="devTab">
      <div className="devTab__card">
        <h1 className="devTab__title">Be another user</h1>
        <p className="devTab__description">
          The local requests are logged in as the user chosen here, with this
          user&apos;s rights: the app reloads as them. Without the admin rights,
          the admin page only shows this tab, to switch back.
        </p>
        {error && (
          <Alert
            className="devTab__error"
            type="error"
            showIcon
            title="The dev user could not be loaded or changed"
            description={`${error}. The backend must run the dev login shortcut (npm run dev:backend).`}
          />
        )}
        {!data && !error && <Spin />}
        {data && (
          <label className="devTab__field">
            <span className="devTab__label">User</span>
            <Select<number>
              className="devTab__select"
              showSearch={{ optionFilterProp: "label" }}
              value={data.userId}
              loading={saving}
              disabled={saving}
              onChange={handleChange}
              aria-label="User"
              options={options}
            />
          </label>
        )}
        <p className="devTab__note">
          This tab only exists locally, in development: a development build on
          localhost, with a backend started by <code>npm run dev</code>{" "}
          (DEV_AUTH_BYPASS=true, never in production). The choice is kept in a
          temp file, so it survives the restarts of the backend.
        </p>
      </div>
    </div>
  );
};
