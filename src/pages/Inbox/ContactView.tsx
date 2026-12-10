import React, {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Input, Spin } from "antd";
import { InfoCircleOutlined, SendOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { ErrorState } from "../../component/ErrorState/ErrorState";
import { notifyError } from "../../helpers/notifyError";
import { validateEmail } from "../../helpers/validateEmail";
import {
  CONTACT_MESSAGE_MAX_LENGTH,
  CONTACT_NAME,
  ContactMessage,
  getContactThread,
  postContactMessage,
  postContactRead,
  postVisitorContactMessage,
} from "./contactApi";

import "./Inbox.less";

/** How often the conversation of a member looks for an answer */
export const REFRESH_CONTACT_IN_MS = 30 * 1000;

const formatTime = (iso: string, locale: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString(locale, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
};

interface ContactViewProps {
  /** A visitor gives a name and an email, and is answered by email */
  isVisitor?: boolean;
}

/**
 * The conversation with "kinkograph": the team. Members see the whole
 * thread and the answers of the team; visitors only see the messages they
 * sent from this page, and are answered by email.
 */
export const ContactView: React.FC<ContactViewProps> = ({
  isVisitor = false,
}) => {
  const { t, i18n } = useTranslation();
  const [messages, setMessages] = useState<ContactMessage[] | null>(
    isVisitor ? [] : null,
  );
  const [error, setError] = useState<unknown>(null);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const messagesRef = useRef<HTMLDivElement>(null);
  const loadedRef = useRef(false);

  const load = useCallback(async () => {
    if (isVisitor) return;
    try {
      const data = await getContactThread();
      setMessages(data);
      setError(null);
      loadedRef.current = true;
      if (data.some((m) => m.fromAdmin && !m.read)) {
        await postContactRead();
      }
    } catch (e) {
      // Once shown, the thread stays: a failed refresh is only logged
      if (loadedRef.current) console.error(e);
      else setError(e);
    }
  }, [isVisitor]);

  useEffect(() => {
    if (isVisitor) return;
    load();
    const interval = setInterval(load, REFRESH_CONTACT_IN_MS);
    return () => clearInterval(interval);
  }, [isVisitor, load]);

  // Keep the last message in sight
  const messageCount = messages?.length ?? 0;
  useLayoutEffect(() => {
    const container = messagesRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messageCount]);

  if (error) {
    return (
      <div className="inboxThread inboxThread--centered">
        <ErrorState error={error} onRetry={load} fullPage={false} />
      </div>
    );
  }

  if (!messages) {
    return (
      <div className="inboxThread inboxThread--centered">
        <Spin />
      </div>
    );
  }

  const visitorReady =
    !isVisitor || (name.trim() !== "" && !!validateEmail(email.trim()));

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const content = text.trim();
    if (!content || busy || !visitorReady) return;
    setBusy(true);
    try {
      if (isVisitor) {
        const message = await postVisitorContactMessage({
          name: name.trim(),
          email: email.trim(),
          text: content,
          honeypot,
        });
        setMessages((current) => [...(current ?? []), message]);
      } else {
        await postContactMessage(content);
        await load();
      }
      setText("");
    } catch (err) {
      notifyError(err, t("inbox.sendError"));
    } finally {
      setBusy(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, Shift+Enter goes to a new line
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const sentByVisitor = isVisitor && messages.length > 0;

  return (
    <div className="inboxThread">
      <header className="inboxThread__header">
        <span className="inboxThread__avatar" aria-hidden="true">
          k
        </span>
        <span className="inboxThread__names">
          <span className="inboxThread__name">{CONTACT_NAME}</span>
          <span className="inboxThread__subtitle">{t("inbox.team")}</span>
        </span>
      </header>

      <div className="inboxThread__messages" ref={messagesRef}>
        {messages.length === 0 ? (
          <p className="inboxThread__noMessage">{t("inbox.intro")}</p>
        ) : (
          <ul className="inboxThread__list">
            {messages.map((message) => (
              <li
                key={message.id}
                className={`inboxMessage ${
                  message.fromAdmin
                    ? "inboxMessage--theirs"
                    : "inboxMessage--mine"
                }`}
              >
                <div className="inboxMessage__bubble">{message.text}</div>
                <time
                  className="inboxMessage__date"
                  dateTime={String(message.createdAt)}
                >
                  {formatTime(message.createdAt, i18n.language)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="inboxThread__notice">
        <InfoCircleOutlined />
        <span>
          {sentByVisitor
            ? t("inbox.sentByEmail")
            : isVisitor
              ? t("inbox.visitorNotice")
              : t("inbox.notice")}
        </span>
      </p>

      <form className="inboxThread__form" onSubmit={send}>
        {isVisitor && (
          <div className="inboxThread__fields">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("inbox.name")}
              aria-label={t("inbox.name")}
              autoComplete="name"
              maxLength={100}
              disabled={busy}
            />
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("inbox.email")}
              aria-label={t("inbox.email")}
              autoComplete="email"
              maxLength={254}
              disabled={busy}
            />
            {/* Invisible to humans: only bots fill it */}
            <input
              className="inboxThread__honeypot"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>
        )}
        <div className="inboxThread__composer">
          <Input.TextArea
            className="inboxThread__input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("inbox.placeholder")}
            aria-label={t("inbox.placeholder")}
            autoSize={{ minRows: 1, maxRows: 6 }}
            maxLength={CONTACT_MESSAGE_MAX_LENGTH}
            disabled={busy}
          />
          <button
            type="submit"
            className="inboxThread__send"
            disabled={!text.trim() || !visitorReady || busy}
            aria-label={t("inbox.send")}
            title={t("inbox.send")}
          >
            <SendOutlined />
          </button>
        </div>
      </form>
    </div>
  );
};
