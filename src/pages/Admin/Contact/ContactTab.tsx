import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  ConfigProvider,
  Empty,
  Input,
  Spin,
  message,
} from "antd";
import { MailOutlined, SendOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";

import {
  AdminContact,
  ContactThread,
  fetchAdminContact,
  markContactThreadRead,
  replyToContact,
} from "./contactAdminApi";
import { formatDate } from "../Dashboard/helpers/format";
import { GOLD_THEME } from "../../../style/goldTheme";

import "./ContactTab.less";

const MESSAGE_MAX_LENGTH = 2000;

const threadName = (thread: ContactThread): string =>
  thread.user
    ? thread.user.username
      ? `@${thread.user.username}`
      : `Deleted account (#${thread.user.id})`
    : (thread.visitor?.name ?? "Visitor");

const formatTime = (iso: string) =>
  `${formatDate(iso)}, ${new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })}`;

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

  const select = async (thread: ContactThread) => {
    setSelectedKey(thread.key);
    setReply("");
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

  const send = async () => {
    const text = reply.trim();
    if (!selected?.user || !text) return;
    setSending(true);
    try {
      await replyToContact(selected.user.id, text);
      setReply("");
      await load();
    } catch (e) {
      message.error(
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
      <ul className="contactTab__threads" aria-label="Contact threads">
        {data.threads.map((thread) => {
          const last = thread.messages[thread.messages.length - 1];
          return (
            <li key={thread.key}>
              <button
                type="button"
                className={[
                  "contactTab__thread",
                  thread.key === selectedKey && "contactTab__thread--selected",
                  thread.unreadCount > 0 && "contactTab__thread--unread",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-current={thread.key === selectedKey ? "true" : undefined}
                onClick={() => select(thread)}
              >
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
              </button>
            </li>
          );
        })}
      </ul>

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
            </header>

            <ul className="contactTab__messages">
              {selected.messages.map((m) => (
                <li
                  key={m.id}
                  className={`contactTab__message${
                    m.fromAdmin ? " contactTab__message--mine" : ""
                  }`}
                >
                  <div className="contactTab__bubble">{m.text}</div>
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
