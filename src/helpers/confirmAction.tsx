import React from "react";
import type { ModalFuncProps } from "antd";
import { ExclamationCircleOutlined } from "@ant-design/icons";

import "../style/confirm.less";

export interface ConfirmDialogOptions {
  title: React.ReactNode;
  /** Explanation under the title */
  content?: React.ReactNode;
  /** In the round badge above the title (a warning sign by default) */
  icon?: React.ReactNode;
  okText: React.ReactNode;
  cancelText: React.ReactNode;
  /**
   * Destructive action (default): the action button is filled with gold.
   * Otherwise it is outlined only, for actions that can be undone
   */
  danger?: boolean;
  onOk: () => unknown;
  /** When the dialog is closed without the action */
  onCancel?: () => unknown;
}

/**
 * The confirmation dialog of the app, styled by .kgConfirm in
 * style/confirm.less: black and gold whatever the theme, a gold rule on top,
 * a small gold icon, a short title and its explanation, Cancel and the
 * action side by side on the right, the focus on Cancel. Every
 * confirmation goes through it, directly or with the <Confirm> component.
 * Pass the `confirm` function of `Modal.useModal()` (so the dialog follows
 * the theme of the app).
 */
export const confirmDialog = (
  confirm: (config: ModalFuncProps) => unknown,
  {
    title,
    content,
    icon = <ExclamationCircleOutlined />,
    okText,
    cancelText,
    danger = true,
    onOk,
    onCancel,
  }: ConfirmDialogOptions,
): void => {
  confirm({
    className: danger ? "kgConfirm" : "kgConfirm kgConfirm--neutral",
    icon,
    title,
    content,
    okText,
    cancelText,
    okButtonProps: { danger },
    autoFocusButton: "cancel",
    centered: true,
    width: 440,
    onOk,
    onCancel,
  });
};
