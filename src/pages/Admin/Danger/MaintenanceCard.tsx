import React, { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { Alert, Button, Input, Spin } from "antd";
import { PoweroffOutlined, WarningOutlined } from "@ant-design/icons";

import { Confirm } from "../../../component/Confirm/Confirm";
import { maintenanceStore } from "../../../store/maintenanceStore";
import { postMaintenance } from "../../../store/calls/maintenance";
import { formatDate } from "../Dashboard/helpers/format";
import { describeError } from "./dangerHelpers";

// Matches MAINTENANCE_MESSAGE_MAX_LENGTH on the server
export const MESSAGE_MAX_LENGTH = 500;

/**
 * Puts the app offline for maintenance (every user but the admins sees the
 * maintenance page), with an optional message, and back online.
 */
export const MaintenanceCard: React.FC = observer(() => {
  const [message, setMessage] = useState<string>(maintenanceStore.message);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The latest state, in case another admin changed it
  useEffect(() => {
    maintenanceStore.check().then(() => setMessage(maintenanceStore.message));
  }, []);

  const { enabled, since } = maintenanceStore;

  const save = async (nextEnabled: boolean) => {
    setSaving(true);
    setError(null);
    try {
      maintenanceStore.setState(await postMaintenance(nextEnabled, message));
      maintenanceStore.setCanBypass(true);
    } catch (e) {
      setError(describeError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className={`danger__card${enabled ? " danger__card--active" : ""}`}
      aria-labelledby="danger-maintenance-title"
      // Focusable, so that a click anywhere on it turns it red
      tabIndex={-1}
    >
      <div className="danger__header">
        <WarningOutlined className="danger__icon" />
        <div>
          <h2 className="danger__title" id="danger-maintenance-title">
            Offline for maintenance
          </h2>
          <p className="danger__description">
            Every visitor and user but the admins sees the maintenance page
            instead of the gallery, and the API refuses their requests. Admins
            keep full access to the app and to this page.
          </p>
        </div>
      </div>

      {!maintenanceStore.isChecked ? (
        <Spin size="small" />
      ) : (
        <>
          <div className="danger__status" role="status">
            <span
              className={`danger__dot${enabled ? " danger__dot--on" : ""}`}
              aria-hidden="true"
            />
            {enabled ? (
              <span>
                <strong>The app is offline</strong>
                {since &&
                  ` since ${formatDate(since)}, ${new Date(
                    since,
                  ).toLocaleTimeString()}`}
              </span>
            ) : (
              <span>The app is online</span>
            )}
          </div>

          {error && (
            <Alert
              className="danger__alert"
              type="error"
              showIcon
              title="The maintenance mode could not be changed"
              description={error}
            />
          )}

          <label className="danger__field">
            <span className="danger__label">
              Message on the maintenance page (optional)
            </span>
            <Input.TextArea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={MESSAGE_MAX_LENGTH}
              showCount
              autoSize={{ minRows: 2, maxRows: 6 }}
              placeholder="E.g. We are moving to a new server, back around 14:00."
              disabled={saving}
            />
          </label>

          <div className="danger__actions">
            {enabled ? (
              <>
                <Button
                  onClick={() => save(true)}
                  loading={saving}
                  disabled={message.trim() === maintenanceStore.message}
                >
                  Update the message
                </Button>
                <Button
                  className="danger__safe"
                  icon={<PoweroffOutlined />}
                  onClick={() => save(false)}
                  loading={saving}
                >
                  Bring the app back online
                </Button>
              </>
            ) : (
              <Confirm
                icon={<PoweroffOutlined />}
                title="Put the app offline?"
                description="Every visitor and user but the admins loses access to the gallery until you bring it back online."
                okText="Go offline"
                cancelText="Cancel"
                onConfirm={() => save(true)}
              >
                <Button
                  danger
                  type="primary"
                  icon={<PoweroffOutlined />}
                  loading={saving}
                >
                  Put offline for maintenance
                </Button>
              </Confirm>
            )}
          </div>
        </>
      )}
    </section>
  );
});
