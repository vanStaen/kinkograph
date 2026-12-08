import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Modal } from "antd";

import { Confirm } from "../../component/Confirm/Confirm";
import { confirmDialog } from "../../helpers/confirmAction";

const dialogButton = (name: string) =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>(".kgConfirm button"),
  ).find((button) => button.textContent === name)!;

describe("Confirm", () => {
  afterEach(() => Modal.destroyAll());

  it("asks in the dialog of the app before running the action", async () => {
    const onConfirm = jest.fn();
    const onClick = jest.fn();
    render(
      <Confirm
        title="Delete it?"
        description="This can't be undone."
        okText="Delete"
        cancelText="Cancel"
        onConfirm={onConfirm}
      >
        <button type="button" onClick={onClick}>
          Delete
        </button>
      </Confirm>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    // The click of the child still runs
    expect(onClick).toHaveBeenCalled();
    expect((await screen.findAllByText("Delete it?")).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText("This can't be undone.")).toBeInTheDocument();
    expect(document.querySelector(".kgConfirm")).not.toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(dialogButton("Delete"));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
  });

  it("does nothing when cancelled", async () => {
    const onConfirm = jest.fn();
    render(
      <Confirm
        title="Delete it?"
        okText="Delete"
        cancelText="Cancel"
        onConfirm={onConfirm}
      >
        <button type="button">Delete</button>
      </Confirm>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await screen.findAllByText("Delete it?");
    fireEvent.click(dialogButton("Cancel"));
    await waitFor(() =>
      expect(document.querySelector(".kgConfirm")).toBeNull(),
    );
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("uses the neutral variant for actions that can be undone", async () => {
    render(
      <Confirm
        title="Restore it?"
        okText="Restore"
        cancelText="Cancel"
        danger={false}
        onConfirm={jest.fn()}
      >
        <button type="button">Restore</button>
      </Confirm>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    await screen.findAllByText("Restore it?");
    expect(document.querySelector(".kgConfirm--neutral")).not.toBeNull();
  });
});

describe("confirmDialog", () => {
  it("is centred, red, with the focus on Cancel", () => {
    const confirm = jest.fn();
    const onOk = jest.fn();
    confirmDialog(confirm, {
      title: "Delete?",
      okText: "Delete",
      cancelText: "Cancel",
      onOk,
    });
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        className: "kgConfirm",
        title: "Delete?",
        centered: true,
        autoFocusButton: "cancel",
        okButtonProps: { danger: true },
        onOk,
      }),
    );
  });
});
