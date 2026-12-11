import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Button,
  ConfigProvider,
  Empty,
  Input,
  Segmented,
  Spin,
} from "antd";
import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  MailOutlined,
  SendOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { Link } from "react-router-dom";

import { Confirm } from "../../../component/Confirm/Confirm";
import {
  AdminContact,
  ContactThread,
  ContactThreadMessage,
  deleteContactMessage,
  editContactMessage,
  fetchAdminContact,
  markContactThreadRead,
  replyToContact,
  setContactThreadResolved,
} from "./contactAdminApi";
import { formatDate } from "../Dashboard/helpers/format";
import { GOLD_THEME } from "../../../style/goldTheme";
import { toast } from "../../../helpers/toast";

import "./ContactTab.less";

const MESSAGE_MAX_LENGTH = 2000;

const threadName = (thread: ContactThread): string =>
  thread.user
    ? thread.user.username
      ? `@${thread.user.username}`
      : `Deleted account (#${thread.user.id})`
    : (thread.visitor?.name ?? "Visitor");

/** The letters shown in place of a picture: the username's, or the visitor's */
const threadInitials = (thread: ContactThread): string => {
  const name = thread.user
    ? thread.user.username
    : thread.visitor?.name?.trim();
  return (name?.slice(0, 2) || "?").toUpperCase();
};

const formatTime = (iso: string) =>
  `${formatDate(iso)}, ${new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })}`;

/** The conversations listed: still to handle, or resolved */
type ThreadFilter = "open" | "resolved";

interface ContactTabProps {
  /** Called with the number of unread messages, once loaded */
  onUnreadCount?: (count: number) => void;
}

/**
 * Messages written to the team from the footer's "contact" link: members
 * are answered here (it shows on their inbox page), visitors by email.
 */
export const ContactTab: React.FC<ContactTabProps> = ({ onUnreadCount }) => {
  const [data, setData] = useState<AdminContact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [filter, setFilter] = useState<ThreadFilter>("open");
  const [resolving, setResolving] = useState(false);
  // The answer being edited, and its new text
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const contact = await fetchAdminContact();
      setData(contact);
      onUnreadCount?.(contact.unreadCount);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [onUnreadCount]);

  useEffect(() => {
    load();
  }, [load]);

  const cancelEdit = () => {
    setEditingId(null);
    setEditText("");
  };

  const select = async (thread: ContactThread) => {
    setSelectedKey(thread.key);
    setReply("");
    cancelEdit();
    if (thread.unreadCount > 0) {
      try {
        await markContactThreadRead(thread.key);
        await load();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const selected = data?.threads.find((t) => t.key === selectedKey) ?? null;
  const openThreads = data?.threads.filter((t) => !t.resolved) ?? [];
  const resolvedThreads = data?.threads.filter((t) => t.resolved) ?? [];
  const threads = filter === "open" ? openThreads : resolvedThreads;

  const changeFilter = (next: ThreadFilter) => {
    setFilter(next);
    setSelectedKey(null);
    setReply("");
    cancelEdit();
  };

  const startEdit = (m: ContactThreadMessage) => {
    setEditingId(m.id);
    setEditText(m.text);
  };

  const saveEdit = async () => {
    const text = editText.trim();
    if (editingId === null || !text) return;
    setSavingEdit(true);
    try {
      await editContactMessage(editingId, text);
      cancelEdit();
      await load();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "The answer could not be edited",
      );
    } finally {
      setSavingEdit(false);
    }
  };

  // Deleting the last message of a thread takes the thread away
  const removeMessage = async (id: number) => {
    try {
      await deleteContactMessage(id);
      if (editingId === id) cancelEdit();
      await load();
      toast.success("Answer deleted");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "The answer could not be deleted",
      );
    }
  };

  // Resolving takes the conversation off the open list; reopening brings
  // it back there, still open on the right
  const toggleResolved = async () => {
    if (!selected) return;
    const resolved = !selected.resolved;
    setResolving(true);
    try {
      await setContactThreadResolved(selected.key, resolved);
      if (resolved) {
        setSelectedKey(null);
        toast.success(`${threadName(selected)}: marked as resolved`);
      } else {
        setFilter("open");
      }
      await load();
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : "The conversation could not be changed",
      );
    } finally {
      setResolving(false);
    }
  };

  const send = async () => {
    const text = reply.trim();
    if (!selected?.user || !text) return;
    setSending(true);
    try {
      await replyToContact(selected.user.id, text);
      setReply("");
      await load();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "The answer could not be sent",
      );
    } finally {
      setSending(false);
    }
  };

  const body = error ? (
    <Alert
      type="error"
      showIcon
      title="The contact messages could not be loaded"
      description={error}
      action={
        <Button size="small" onClick={load}>
          Retry
        </Button>
      }
    />
  ) : !data ? (
    <div className="contactTab__loading">
      <Spin />
    </div>
  ) : data.threads.length === 0 ? (
    <Empty description="No contact message yet" />
  ) : (
    <div className="contactTab__layout">
      <div className="contactTab__side">
        <Segmented<ThreadFilter>
          className="contactTab__filter"
          block
          value={filter}
          onChange={changeFilter}
          options={[
            { value: "open", label: `Open (${openThreads.length})` },
            {
              value: "resolved",
              label: `Resolved (${resolvedThreads.length})`,
            },
          ]}
        />
        {threads.length === 0 ? (
          <p className="contactTab__none">
            {filter === "open"
              ? "No open conversation: all resolved."
              : "No resolved conversation yet."}
          </p>
        ) : (
          <ul className="contactTab__threads" aria-label="Contact threads">
            {threads.map((thread) => {
              const last = thread.messages[thread.messages.length - 1];
              return (
                <li key={thread.key}>
                  <button
                    type="button"
                    className={[
                      "contactTab__thread",
                      thread.key === selectedKey &&
                        "contactTab__thread--selected",
                      thread.unreadCount > 0 && "contactTab__thread--unread",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-current={
                      thread.key === selectedKey ? "true" : undefined
                    }
                    onClick={() => select(thread)}
                  >
                    <Avatar
                      className="contactTab__avatar"
                      size={36}
                      src={thread.user?.avatarUrl ?? undefined}
                      alt={threadName(thread)}
                    >
                      {threadInitials(thread)}
                    </Avatar>
                    <span className="contactTab__threadBody">
                      <span className="contactTab__threadTop">
                        <span className="contactTab__threadName">
                          {threadName(thread)}
                        </span>
                        {thread.unreadCount > 0 && (
                          <span className="contactTab__count">
                            {thread.unreadCount}
                          </span>
                        )}
                      </span>
                      <span className="contactTab__threadMeta">
                        {thread.visitor
                          ? `Visitor · ${thread.visitor.email}`
                          : "Member"}
                        {" · "}
                        {formatDate(last.createdAt)}
                      </span>
                      <span className="contactTab__preview">
                        {last.fromAdmin && "You: "}
                        {last.text}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <section className="contactTab__view">
        {!selected ? (
          <p className="contactTab__placeholder">Select a thread to read it.</p>
        ) : (
          <>
            <header className="contactTab__viewHeader">
              <h3 className="contactTab__viewTitle">
                {selected.user?.username ? (
                  <Link to={`/profile/${selected.user.username}`}>
                    {threadName(selected)}
                  </Link>
                ) : (
                  threadName(selected)
                )}
              </h3>
              {selected.visitor && (
                <span className="contactTab__email">
                  {selected.visitor.email}
                </span>
              )}
              <Button
                className="contactTab__resolve"
                icon={
                  selected.resolved ? <UndoOutlined /> : <CheckCircleOutlined />
                }
                onClick={toggleResolved}
                loading={resolving}
              >
                {selected.resolved ? "Reopen" : "Mark as resolved"}
              </Button>
            </header>

            <ul className="contactTab__messages">
              {selected.messages.map((m) => (
                <li
                  key={m.id}
                  className={`contactTab__message${
                    m.fromAdmin ? " contactTab__message--mine" : ""
                  }`}
                >
                  {editingId === m.id ? (
                    <div className="contactTab__edit">
                      <Input.TextArea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") cancelEdit();
                        }}
                        aria-label="Edit the message"
                        autoSize={{ minRows: 2, maxRows: 8 }}
                        maxLength={MESSAGE_MAX_LENGTH}
                        disabled={savingEdit}
                        autoFocus
                      />
                      <div className="contactTab__editActions">
                        <Button
                          size="small"
                          onClick={cancelEdit}
                          disabled={savingEdit}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="small"
                          type="primary"
                          onClick={saveEdit}
                          loading={savingEdit}
                          disabled={
                            !editText.trim() || editText.trim() === m.text
                          }
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="contactTab__row">
                      {m.fromAdmin && (
                        <div
                          className="contactTab__actions"
                          role="group"
                          aria-label="Message actions"
                        >
                          <Button
                            type="text"
                            size="small"
                            shape="circle"
                            icon={<EditOutlined />}
                            aria-label="Edit message"
                            title="Edit"
                            onClick={() => startEdit(m)}
                          />
                          <Confirm
                            icon={<DeleteOutlined />}
                            title="Delete this answer?"
                            description="It is also taken out of the member's inbox. This can't be undone."
                            okText="Delete"
                            cancelText="Cancel"
                            onConfirm={() => removeMessage(m.id)}
                          >
                            <Button
                              type="text"
                              size="small"
                              shape="circle"
                              danger
                              icon={<DeleteOutlined />}
                              aria-label="Delete message"
                              title="Delete"
                            />
                          </Confirm>
                        </div>
                      )}
                      <div className="contactTab__bubble">{m.text}</div>
                    </div>
                  )}
                  <time className="contactTab__date" dateTime={m.createdAt}>
                    {formatTime(m.createdAt)}
                  </time>
                </li>
              ))}
            </ul>

            {selected.user ? (
              <div className="contactTab__reply">
                <Input.TextArea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder={`Answer as kinkograph (shown in ${threadName(
                    selected,
                  )}'s inbox)`}
                  aria-label="Answer"
                  autoSize={{ minRows: 2, maxRows: 8 }}
                  maxLength={MESSAGE_MAX_LENGTH}
                  disabled={sending || !selected.user.username}
                />
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  onClick={send}
                  loading={sending}
                  disabled={!reply.trim() || !selected.user.username}
                >
                  Send
                </Button>
              </div>
            ) : (
              selected.visitor && (
                <div className="contactTab__reply">
                  <Button
                    icon={<MailOutlined />}
                    href={`mailto:${selected.visitor.email}?subject=${encodeURIComponent(
                      "Re: your message to kinkograph",
                    )}`}
                  >
                    Answer by email
                  </Button>
                </div>
              )
            )}
          </>
        )}
      </section>
    </div>
  );

  // Gold, like the rest of the app, not antd's blue
  return (
    <ConfigProvider theme={GOLD_THEME}>
      <div className="contactTab">
        <header className="contactTab__header">
          <h2 className="contactTab__title">Contact</h2>
          <p className="contactTab__intro">
            Messages written from the &quot;contact&quot; link of the footer.
            Members are answered here, visitors by email.
          </p>
        </header>
        {body}
      </div>
    </ConfigProvider>
  );
};
