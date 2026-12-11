import React from "react";
import { notification } from "antd";
import { CheckCircleOutlined, CloseCircleOutlined } from "@ant-design/icons";

/**
 * Where every notification and toast of the app is shown: at the bottom
 * right (centered on small screens, see App.less).
 */
export const NOTIFICATION_PLACEMENT = "bottomRight" as const;

// Above the footer of the pages, with the usual antd margin
const NOTIFICATION_BOTTOM = 24 + 36;

/** Sets the defaults of every notification; called once by the app */
export const configureNotifications = (): void => {
  notification.config({
    placement: NOTIFICATION_PLACEMENT,
    bottom: NOTIFICATION_BOTTOM,
  });
};

type ToastKind = "success" | "error";

interface ToastOptions {
  icon?: React.ReactNode;
  duration?: number;
}

const DEFAULT_ICONS: Record<ToastKind, React.ReactNode> = {
  success: <CheckCircleOutlined />,
  error: <CloseCircleOutlined />,
};

const show = (
  kind: ToastKind,
  content: React.ReactNode,
  { icon, duration = 3 }: ToastOptions = {},
): void => {
  notification.open({
    title: content,
    icon: (
      <span className={`app__toastIcon app__toastIcon--${kind}`}>
        {icon ?? DEFAULT_ICONS[kind]}
      </span>
    ),
    className: `app__toast app__toast--${kind}`,
    placement: NOTIFICATION_PLACEMENT,
    closable: false,
    duration,
    role: kind === "error" ? "alert" : "status",
  });
};

/**
 * A short message confirming (or refusing) what the user just did: one
 * line, in the colours of the app, shown with the notifications.
 */
export const toast = {
  success: (content: React.ReactNode, options?: ToastOptions) =>
    show("success", content, options),
  error: (content: React.ReactNode, options?: ToastOptions) =>
    show("error", content, options),
};
