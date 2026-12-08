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
   * Destructive action (default): red badge and red confirm button.
   * Otherwise a neutral badge, for actions that can be undone
   */
  danger?: boolean;
  onOk: () => unknown;
}

/**
 * The confirmation dialog of the app, styled by .kgConfirm in
 * style/confirm.less: centred, a round icon badge, a short title and its
 * explanation, two full-width buttons, the focus on Cancel. Every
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
    width: 400,
    onOk,
  });
};
