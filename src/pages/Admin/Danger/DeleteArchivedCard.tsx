import React, { useCallback, useEffect, useState } from "react";
import { Alert, Button, Segmented, Spin } from "antd";
import { DeleteOutlined, UserDeleteOutlined } from "@ant-design/icons";

import { Confirm } from "../../../component/Confirm/Confirm";
import {
  ARCHIVED_AGES,
  ArchivedAge,
  ArchivedCounts,
  DeleteArchivedResult,
  deleteArchivedUsers,
  fetchArchivedCounts,
} from "./archivedUsers";
import { describeError, plural } from "./dangerHelpers";

const accounts = (n: number) => plural(n, "archived account");

interface DeleteArchivedCardProps {
  /** Called once accounts were deleted (the users list is then stale) */
  onDeleted?: () => void;
}

/**
 * Deletes for good, with their collections, the accounts archived for more
 * than 30, 60, 120 or 365 days, after a confirmation. Each one goes through
 * the deletion of a single account of the Users tab.
 */
export const DeleteArchivedCard: React.FC<DeleteArchivedCardProps> = ({
  onDeleted,
}) => {
  const [days, setDays] = useState<ArchivedAge>(ARCHIVED_AGES[0]);
  const [data, setData] = useState<ArchivedCounts | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DeleteArchivedResult | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await fetchArchivedCounts());
    } catch (e) {
      setError(describeError(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const count = data?.counts[days] ?? 0;

  const remove = async () => {
    setDeleting(true);
    setError(null);
    setResult(null);
    try {
      const outcome = await deleteArchivedUsers(days);
      setResult(outcome);
      if (outcome.deleted > 0) onDeleted?.();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setDeleting(false);
      load();
    }
  };

  return (
    <section
      className="danger__card"
      aria-labelledby="danger-archived-title"
      // Focusable, so that a click anywhere on it turns it red
      tabIndex={-1}
    >
      <div className="danger__header">
        <UserDeleteOutlined className="danger__icon" />
        <div>
          <h2 className="danger__title" id="danger-archived-title">
            Delete archived accounts
          </h2>
          <p className="danger__description">
            Deletes for good the accounts archived for more than the chosen
            time: the users, their collections, their favorites, and their place
            in the collections shared with them. Admin accounts are never
            archived, so never deleted. This can&apos;t be undone.
          </p>
        </div>
      </div>

      {error && (
        <Alert
          className="danger__alert"
          type="error"
          showIcon
          title="The archived accounts could not be loaded or deleted"
          description={error}
        />
      )}
      {result && (
        <Alert
          className="danger__alert"
          type={result.failed.length ? "warning" : "success"}
          showIcon
          title={`${plural(result.deleted, "account")} deleted${
            result.failed.length
              ? `, ${result.failed.length} could not be deleted`
              : ""
          }`}
          description={
            result.failed.length > 0 && (
              <ul className="danger__failures">
                {result.failed.map((f) => (
                  <li key={f.id}>
                    {f.username} (#{f.id}): {f.error}
                  </li>
                ))}
              </ul>
            )
          }
        />
      )}

      <div className="danger__field">
        <span className="danger__label" id="danger-archived-age">
          Archived for more than
        </span>
        <Segmented
          aria-labelledby="danger-archived-age"
          value={days}
          onChange={(value) => setDays(value as ArchivedAge)}
          disabled={deleting}
          options={ARCHIVED_AGES.map((age) => ({
            value: age,
            label: `${age} days${data ? ` (${data.counts[age]})` : ""}`,
          }))}
        />
      </div>

      <div className="danger__status" role="status">
        {data ? (
          <span>
            <strong>{accounts(count)}</strong> archived for more than {days}{" "}
            days, out of {data.total} archived
          </span>
        ) : (
          !error && <Spin size="small" />
        )}
      </div>

      <div className="danger__actions">
        <Confirm
          icon={<DeleteOutlined />}
          title={`Delete ${accounts(count)} for good?`}
          description={`Every account archived for more than ${days} days is deleted from the database, with its collections. This can't be undone.`}
          okText="Delete for good"
          cancelText="Cancel"
          onConfirm={remove}
        >
          <Button
            danger
            type="primary"
            icon={<DeleteOutlined />}
            loading={deleting}
            disabled={!data || count === 0}
          >
            Delete {accounts(count)}
          </Button>
        </Confirm>
      </div>
    </section>
  );
};
