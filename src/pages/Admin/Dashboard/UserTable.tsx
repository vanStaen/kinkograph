import React, { useMemo, useState } from "react";
import { Button, Input, Modal, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CrownOutlined,
  DeleteOutlined,
  InboxOutlined,
  KeyOutlined,
  RollbackOutlined,
} from "@ant-design/icons";

import { confirmDialog } from "../../../helpers/confirmAction";
import { notifyError } from "../../../helpers/notifyError";
import { AdminUserRow } from "./adminTypes";
import { UserAvatar } from "./UserAvatar";
import { UserFavorites } from "./UserFavorites";
import { formatDate, formatNumber, formatRelative } from "./helpers/format";
import { fullName, languageLabel } from "./helpers/labels";
import { toast } from "../../../helpers/toast";

const byDate = (a: string | null, b: string | null) =>
  (a ? new Date(a).getTime() : 0) - (b ? new Date(b).getTime() : 0);

const byFlag = (a: boolean, b: boolean) => Number(a) - Number(b);

interface UserTableProps {
  users: AdminUserRow[];
  now: Date;
  onArchive: (userId: number, archived: boolean) => Promise<void>;
  onDelete: (userId: number) => Promise<void>;
  onOpenPicture: (key: string) => void;
}

type Action = "archive" | "delete";

/**
 * Every account: searchable, sortable, archived accounts hidden unless asked
 * for. Admin accounts can't be archived nor deleted; only archived accounts
 * can be deleted. Every action asks for a confirmation first.
 */
export const UserTable: React.FC<UserTableProps> = ({
  users,
  now,
  onArchive,
  onDelete,
  onOpenPicture,
}) => {
  const [modal, contextHolder] = Modal.useModal();
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [pending, setPending] = useState<{ id: number; action: Action } | null>(
    null,
  );
  const archivedCount = users.filter((u) => u.archived).length;
  const listed = showArchived ? users : users.filter((u) => !u.archived);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return listed;
    return listed.filter((u) =>
      [u.username, u.firstname, u.lastname, u.email, String(u.id)]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(query)),
    );
  }, [listed, search]);

  const run = async (
    user: AdminUserRow,
    action: Action,
    task: () => Promise<void>,
    done: string,
    failed: string,
  ) => {
    setPending({ id: user.id, action });
    try {
      await task();
      toast.success(done);
    } catch (err) {
      notifyError(err, failed);
    } finally {
      setPending(null);
    }
  };

  const askArchive = (user: AdminUserRow) => {
    const archived = !user.archived;
    confirmDialog(modal.confirm, {
      icon: archived ? <InboxOutlined /> : <RollbackOutlined />,
      title: archived
        ? `Archive ${user.username}?`
        : `Restore ${user.username}?`,
      content: archived
        ? `The account is no longer counted as a user. It can be restored, or deleted for good.`
        : "The account is counted as a user again.",
      okText: archived ? "Archive" : "Restore",
      cancelText: "Cancel",
      danger: archived,
      onOk: () =>
        run(
          user,
          "archive",
          () => onArchive(user.id, archived),
          archived
            ? `${user.username} has been archived`
            : `${user.username} has been restored`,
          `${user.username} could not be ${archived ? "archived" : "restored"}`,
        ),
    });
  };

  const askDelete = (user: AdminUserRow) => {
    confirmDialog(modal.confirm, {
      icon: <DeleteOutlined />,
      title: `Delete ${user.username} for good?`,
      content: `The account, its ${formatNumber(user.collections)} ${
        user.collections === 1 ? "collection" : "collections"
      }, its favorites and its avatar are deleted. This can't be undone.`,
      okText: "Delete for good",
      cancelText: "Cancel",
      onOk: () =>
        run(
          user,
          "delete",
          () => onDelete(user.id),
          `${user.username} has been deleted`,
          `${user.username} could not be deleted`,
        ),
    });
  };

  const isPending = (user: AdminUserRow, action: Action) =>
    pending?.id === user.id && pending.action === action;

  const columns: ColumnsType<AdminUserRow> = [
    {
      title: "User",
      key: "user",
      width: 210,
      sorter: (a, b) => a.username.localeCompare(b.username),
      render: (_, u) => (
        <div className="userTable__user">
          <UserAvatar user={u} size={32} />
          <div className="userTable__names">
            <span>{u.username}</span>
            <span className="userTable__muted">
              {[fullName(u), languageLabel(u.language)]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {u.has_access_code && (
              <span className="userTable__muted">
                <KeyOutlined /> Access code
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Email",
      dataIndex: "email",
      width: 170,
      ellipsis: true,
      render: (email: string | null) =>
        email ? (
          <a className="userTable__email" href={`mailto:${email}`}>
            {email}
          </a>
        ) : (
          "—"
        ),
    },
    {
      title: "Verified",
      key: "verified",
      width: 120,
      sorter: (a, b) => byFlag(a.verifiedEmail, b.verifiedEmail),
      render: (_, u) =>
        u.verifiedEmail ? (
          <Tag icon={<CheckCircleOutlined />} color="success">
            Verified
          </Tag>
        ) : (
          // Not worth a warning once the account is archived
          <Tag
            icon={<ClockCircleOutlined />}
            color={u.archived ? "default" : "warning"}
          >
            Unverified
          </Tag>
        ),
    },
    {
      title: "Admin",
      key: "admin",
      width: 90,
      sorter: (a, b) => byFlag(a.is_admin, b.is_admin),
      render: (_, u) =>
        u.is_admin ? (
          <Tag icon={<CrownOutlined />} color="gold">
            Admin
          </Tag>
        ) : null,
    },
    {
      title: "Archived",
      key: "archived",
      width: 104,
      sorter: (a, b) => byFlag(a.archived, b.archived),
      render: (_, u) =>
        u.archived ? <Tag icon={<InboxOutlined />}>Archived</Tag> : null,
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      width: 108,
      sorter: (a, b) => byDate(a.createdAt, b.createdAt),
      defaultSortOrder: "descend",
      render: (value: string | null) => formatDate(value),
    },
    {
      title: "Last login",
      dataIndex: "last_login",
      width: 104,
      sorter: (a, b) => byDate(a.last_login, b.last_login),
      render: (value: string | null) => (
        <span title={formatDate(value)}>{formatRelative(value, now)}</span>
      ),
    },
    {
      title: "Favorites",
      dataIndex: "favorites",
      width: 96,
      align: "right",
      sorter: (a, b) => a.favorites - b.favorites,
      render: formatNumber,
    },
    {
      title: "Collections",
      dataIndex: "collections",
      width: 110,
      align: "right",
      sorter: (a, b) => a.collections - b.collections,
      render: formatNumber,
    },
    {
      title: "",
      key: "actions",
      width: 164,
      fixed: "right",
      render: (_, u) =>
        // An admin account can't be archived nor deleted
        u.is_admin ? null : (
          <div className="userTable__actions">
            <Button
              size="small"
              icon={u.archived ? <RollbackOutlined /> : <InboxOutlined />}
              loading={isPending(u, "archive")}
              disabled={pending?.id === u.id}
              onClick={() => askArchive(u)}
            >
              {u.archived ? "Restore" : "Archive"}
            </Button>
            {u.archived && (
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                loading={isPending(u, "delete")}
                disabled={pending?.id === u.id}
                onClick={() => askDelete(u)}
              >
                Delete
              </Button>
            )}
          </div>
        ),
    },
  ];

  return (
    <div className="userTable">
      <div className="userTable__filters">
        <Input.Search
          className="userTable__search"
          placeholder="Search by username, name, email or id"
          aria-label="Search the users"
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="userTable__count">
          {formatNumber(filtered.length)} / {formatNumber(listed.length)}{" "}
          accounts
        </span>
      </div>
      <Table<AdminUserRow>
        rowKey="id"
        rowClassName={(u) => (u.archived ? "userTable__row--archived" : "")}
        size="small"
        columns={columns}
        dataSource={filtered}
        pagination={{
          pageSize: 20,
          showSizeChanger: true,
          hideOnSinglePage: true,
        }}
        scroll={{ x: 1300 }}
        expandable={{
          expandedRowRender: (u) => (
            <UserFavorites ids={u.favoriteIds} onOpen={onOpenPicture} />
          ),
          rowExpandable: (u) => u.favorites > 0,
        }}
      />
      {archivedCount > 0 && (
        <button
          type="button"
          className="dashboard__discreetToggle"
          onClick={() => setShowArchived((show) => !show)}
          aria-pressed={showArchived}
        >
          {showArchived ? "hide archived" : `+ ${archivedCount} archived`}
        </button>
      )}
      {contextHolder}
    </div>
  );
};
