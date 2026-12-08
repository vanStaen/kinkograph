import React from "react";
import { Modal } from "antd";

import {
  ConfirmDialogOptions,
  confirmDialog,
} from "../../helpers/confirmAction";

interface ConfirmProps extends Omit<ConfirmDialogOptions, "onOk" | "content"> {
  description?: React.ReactNode;
  onConfirm: () => unknown;
  /** The element that asks for the confirmation when clicked */
  children: React.ReactElement<{ onClick?: React.MouseEventHandler }>;
}

/**
 * Asks for a confirmation, in the dialog of the app (see confirmDialog),
 * before running `onConfirm`, when its child is clicked. Used in place of
 * antd's Popconfirm, so that every confirmation looks the same.
 */
export const Confirm: React.FC<ConfirmProps> = ({
  description,
  onConfirm,
  children,
  ...options
}) => {
  const [modal, contextHolder] = Modal.useModal();
  return (
    <>
      {React.cloneElement(children, {
        onClick: (event: React.MouseEvent) => {
          children.props.onClick?.(event);
          confirmDialog(modal.confirm, {
            ...options,
            content: description,
            onOk: onConfirm,
          });
        },
      })}
      {contextHolder}
    </>
  );
};
