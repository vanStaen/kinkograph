import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Input,
  Modal,
  Spin,
  Tooltip,
  message,
  notification,
} from "antd";
import type { InputRef } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import {
  MailOutlined,
  SaveOutlined,
  SendOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { ErrorState } from "../../../component/ErrorState/ErrorState";
import { confirmDialog } from "../../../helpers/confirmAction";
import {
  NOTIFICATION_PLACEMENT,
  notifyError,
} from "../../../helpers/notifyError";
import { ApiError } from "../../../helpers/errors";
import {
  EmailDraft,
  EmailTemplate,
  fetchEmailTemplates,
  previewEmailTemplate,
  resetEmailTemplate,
  saveEmailTemplate,
  sendTestEmail,
} from "./emailsApi";

import "./EmailsTab.less";

const PREVIEW_DELAY_MS = 400;

type Field = "subject" | "html";

interface EmailsTabProps {
  /** Told whether there are unsaved changes (to warn before leaving the tab) */
  onDirtyChange?: (dirty: boolean) => void;
}

const draftOf = (template: EmailTemplate): EmailDraft => ({
  subject: template.subject,
  html: template.html,
});

const sameDraft = (a: EmailDraft, b: EmailDraft) =>
  a.subject === b.subject && a.html === b.html;

/** The Emails tab of the admin page: edit the emails Kinkograph sends. */
export const EmailsTab: React.FC<EmailsTabProps> = ({ onDirtyChange }) => {
  const { t } = useTranslation();
  const [modal, modalHolder] = Modal.useModal();
  const [messageApi, messageHolder] = message.useMessage();

  const [templates, setTemplates] = useState<EmailTemplate[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<EmailDraft>({ subject: "", html: "" });
  const [preview, setPreview] = useState<EmailDraft | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "reset" | "test" | null>(null);

  const subjectRef = useRef<InputRef>(null);
  const htmlRef = useRef<TextAreaRef>(null);
  // Where a variable chip inserts its variable
  const lastField = useRef<Field>("html");

  const selected = templates?.find((tpl) => tpl.key === selectedKey) ?? null;
  const dirty = Boolean(selected) && !sameDraft(draft, draftOf(selected!));
  const atDefault =
    Boolean(selected) &&
    !selected!.customized &&
    draft.subject === selected!.defaultSubject &&
    draft.html === selected!.defaultHtml;

  const nameOf = (template: EmailTemplate) =>
    t(`adminEmails.templates.${template.key}.name`, {
      defaultValue: template.name,
    });
  const descriptionOf = (template: EmailTemplate) =>
    t(`adminEmails.templates.${template.key}.description`, {
      defaultValue: template.description,
    });

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const list = await fetchEmailTemplates();
      setTemplates(list);
      if (list.length > 0) {
        setSelectedKey(list[0].key);
        setDraft(draftOf(list[0]));
      }
    } catch (error) {
      setLoadError(error);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // Leaving the tab with unsaved changes is told by the Admin page; closing
  // or reloading the page by the browser
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  // Live preview, rendered by the server with the sample values
  useEffect(() => {
    if (!selectedKey) return;
    if (!draft.subject.trim() || !draft.html.trim()) {
      setPreviewError(t("adminEmails.previewEmpty"));
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const rendered = await previewEmailTemplate(selectedKey, draft);
        if (cancelled) return;
        setPreview(rendered);
        setPreviewError(null);
      } catch {
        if (!cancelled) setPreviewError(t("adminEmails.previewFailed"));
      }
    }, PREVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedKey, draft, t]);

  const replaceTemplate = (saved: EmailTemplate) => {
    setTemplates((list) =>
      list ? list.map((tpl) => (tpl.key === saved.key ? saved : tpl)) : list,
    );
    setDraft(draftOf(saved));
  };

  const select = (template: EmailTemplate) => {
    if (template.key === selectedKey) return;
    const open = () => {
      setSelectedKey(template.key);
      setDraft(draftOf(template));
      setPreview(null);
    };
    if (!dirty) {
      open();
      return;
    }
    confirmDialog(modal.confirm, {
      title: t("adminEmails.discardTitle"),
      content: t("adminEmails.discardText"),
      okText: t("adminEmails.discard"),
      cancelText: t("confirm.cancel"),
      onOk: open,
    });
  };

  const insertVariable = (name: string) => {
    const token = `{{${name}}}`;
    const field = lastField.current;
    const element =
      field === "subject"
        ? subjectRef.current?.input
        : htmlRef.current?.resizableTextArea?.textArea;
    const value = draft[field];
    const start = element?.selectionStart ?? value.length;
    const end = element?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + token + value.slice(end);
    setDraft((current) => ({ ...current, [field]: next }));
    requestAnimationFrame(() => {
      if (!element) return;
      element.focus();
      const caret = start + token.length;
      element.setSelectionRange(caret, caret);
    });
  };

  const save = async () => {
    if (!selected) return;
    setBusy("save");
    try {
      replaceTemplate(await saveEmailTemplate(selected.key, draft));
      messageApi.success(t("adminEmails.saved"));
    } catch (error) {
      notifyError(error, t("adminEmails.saveFailed"));
    } finally {
      setBusy(null);
    }
  };

  const reset = () => {
    if (!selected) return;
    confirmDialog(modal.confirm, {
      title: t("adminEmails.resetTitle", { name: nameOf(selected) }),
      content: t("adminEmails.resetText"),
      okText: t("adminEmails.reset"),
      cancelText: t("confirm.cancel"),
      onOk: async () => {
        setBusy("reset");
        try {
          replaceTemplate(await resetEmailTemplate(selected.key));
          messageApi.success(t("adminEmails.resetDone"));
        } catch (error) {
          notifyError(error, t("adminEmails.resetFailed"));
        } finally {
          setBusy(null);
        }
      },
    });
  };

  const sendTest = async () => {
    if (!selected) return;
    setBusy("test");
    try {
      const { to } = await sendTestEmail(selected.key, draft);
      messageApi.success(t("adminEmails.testSent", { email: to }));
    } catch (error) {
      // 502 / 503: the server says why the mail service refused the email
      if (
        error instanceof ApiError &&
        (error.status === 502 || error.status === 503)
      ) {
        console.error(error);
        notification.error({
          title: t("adminEmails.testFailed"),
          description: error.message,
          placement: NOTIFICATION_PLACEMENT,
          duration: 0,
        });
      } else {
        notifyError(error, t("adminEmails.testFailed"));
      }
    } finally {
      setBusy(null);
    }
  };

  if (loadError) {
    return <ErrorState error={loadError} onRetry={load} />;
  }
  if (!templates) {
    return (
      <div className="emailsTab__loading">
        <Spin />
      </div>
    );
  }

  return (
    <div className="emailsTab">
      {modalHolder}
      {messageHolder}
      <header className="emailsTab__header">
        <h1 className="emailsTab__title">{t("adminEmails.title")}</h1>
        <p className="emailsTab__intro">{t("adminEmails.intro")}</p>
      </header>

      <div className="emailsTab__layout">
        <nav className="emailsTab__list" aria-label={t("adminEmails.title")}>
          {templates.map((template) => (
            <button
              type="button"
              key={template.key}
              className={`emailsTab__item${
                template.key === selectedKey ? " emailsTab__item--selected" : ""
              }`}
              aria-current={template.key === selectedKey ? "true" : undefined}
              onClick={() => select(template)}
            >
              <span className="emailsTab__itemName">
                <MailOutlined /> {nameOf(template)}
              </span>
              <span className="emailsTab__itemDescription">
                {descriptionOf(template)}
              </span>
              <span
                className={`emailsTab__badge${
                  template.customized ? " emailsTab__badge--edited" : ""
                }`}
              >
                {template.customized
                  ? t("adminEmails.edited")
                  : t("adminEmails.default")}
              </span>
            </button>
          ))}
        </nav>

        {selected && (
          <section className="emailsTab__editor">
            <div className="emailsTab__form">
              <div className="emailsTab__editorHeader">
                <h2 className="emailsTab__editorTitle">{nameOf(selected)}</h2>
                {dirty && (
                  <span className="emailsTab__unsaved" role="status">
                    {t("adminEmails.unsaved")}
                  </span>
                )}
              </div>

              <label className="emailsTab__label" htmlFor="emailsTab-subject">
                {t("adminEmails.subject")}
              </label>
              <Input
                id="emailsTab-subject"
                ref={subjectRef}
                value={draft.subject}
                maxLength={300}
                onFocus={() => (lastField.current = "subject")}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    subject: event.target.value,
                  }))
                }
              />

              <div className="emailsTab__label">
                {t("adminEmails.variables")}
              </div>
              <div className="emailsTab__chips">
                {selected.variables.map((variable) => (
                  <Tooltip
                    key={variable.name}
                    title={`${variable.description} — ${t(
                      "adminEmails.sample",
                    )}: ${variable.sample}`}
                  >
                    <button
                      type="button"
                      className="emailsTab__chip"
                      // Keep the focus (and the caret) in the field
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => insertVariable(variable.name)}
                    >
                      {`{{${variable.name}}}`}
                    </button>
                  </Tooltip>
                ))}
              </div>
              <p className="emailsTab__hint">
                {t("adminEmails.variablesHint")}
              </p>

              <label className="emailsTab__label" htmlFor="emailsTab-html">
                {t("adminEmails.body")}
              </label>
              <Input.TextArea
                id="emailsTab-html"
                ref={htmlRef}
                className="emailsTab__code"
                value={draft.html}
                spellCheck={false}
                autoSize={{ minRows: 12, maxRows: 28 }}
                onFocus={() => (lastField.current = "html")}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    html: event.target.value,
                  }))
                }
              />
              <p className="emailsTab__hint">{t("adminEmails.layoutHint")}</p>

              <div className="emailsTab__actions">
                <Button
                  icon={<SendOutlined />}
                  loading={busy === "test"}
                  disabled={busy !== null}
                  onClick={sendTest}
                >
                  {t("adminEmails.sendTest")}
                </Button>
                <Button
                  icon={<UndoOutlined />}
                  loading={busy === "reset"}
                  disabled={busy !== null || atDefault}
                  onClick={reset}
                >
                  {t("adminEmails.reset")}
                </Button>
                <Button
                  type="primary"
                  className="emailsTab__save"
                  icon={<SaveOutlined />}
                  loading={busy === "save"}
                  disabled={busy !== null || !dirty}
                  onClick={save}
                >
                  {t("adminEmails.save")}
                </Button>
              </div>
            </div>

            <div className="emailsTab__preview">
              <div className="emailsTab__label">{t("adminEmails.preview")}</div>
              <div className="emailsTab__previewSubject">
                <span>{t("adminEmails.subject")}:</span>{" "}
                {preview?.subject ?? ""}
              </div>
              {previewError && (
                <div className="emailsTab__previewError" role="alert">
                  {previewError}
                </div>
              )}
              <iframe
                className="emailsTab__frame"
                title={t("adminEmails.preview")}
                // No script, no form, no navigation: only the rendered HTML
                sandbox=""
                srcDoc={preview?.html ?? ""}
              />
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
