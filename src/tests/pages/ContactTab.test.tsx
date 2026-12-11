import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import "../mocks/matchMedia";

jest.mock("../../pages/Admin/Contact/contactAdminApi", () => ({
  fetchAdminContact: jest.fn(),
  markContactThreadRead: jest.fn(),
  replyToContact: jest.fn(),
  setContactThreadResolved: jest.fn(),
  editContactMessage: jest.fn(),
  deleteContactMessage: jest.fn(),
}));

import { ContactTab } from "../../pages/Admin/Contact/ContactTab";
import {
  AdminContact,
  deleteContactMessage,
  editContactMessage,
  fetchAdminContact,
  markContactThreadRead,
  replyToContact,
  setContactThreadResolved,
} from "../../pages/Admin/Contact/contactAdminApi";

const mockFetch = fetchAdminContact as jest.Mock;
const mockRead = markContactThreadRead as jest.Mock;
const mockReply = replyToContact as jest.Mock;
const mockResolve = setContactThreadResolved as jest.Mock;
const mockEdit = editContactMessage as jest.Mock;
const mockDelete = deleteContactMessage as jest.Mock;

const DATA: AdminContact = {
  unreadCount: 2,
  threads: [
    {
      key: "user-5",
      user: {
        id: 5,
        username: "jane",
        archived: false,
        avatarUrl: "https://cdn.example.com/jane.jpg",
      },
      visitor: null,
      unreadCount: 2,
      resolved: false,
      messages: [
        {
          id: 1,
          text: "Where are my pictures?",
          fromAdmin: false,
          read: false,
          createdAt: "2026-12-01T10:00:00.000Z",
        },
        {
          id: 3,
          text: "They are in your gallery",
          fromAdmin: true,
          read: false,
          createdAt: "2026-12-01T11:00:00.000Z",
        },
      ],
    },
    {
      key: "visitor-ann@example.com",
      user: null,
      visitor: { name: "Ann", email: "ann@example.com" },
      unreadCount: 0,
      resolved: false,
      messages: [
        {
          id: 2,
          text: "Hello",
          fromAdmin: false,
          read: true,
          createdAt: "2026-11-30T10:00:00.000Z",
        },
      ],
    },
  ],
};

const renderTab = (onUnreadCount = jest.fn()) =>
  render(
    <MemoryRouter>
      <ContactTab onUnreadCount={onUnreadCount} />
    </MemoryRouter>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockFetch.mockResolvedValue(DATA);
  mockRead.mockResolvedValue(undefined);
  mockReply.mockResolvedValue(undefined);
  mockResolve.mockResolvedValue(undefined);
  mockEdit.mockResolvedValue(undefined);
  mockDelete.mockResolvedValue(undefined);
});

describe("ContactTab", () => {
  it("lists the threads and reports the unread count", async () => {
    const onUnreadCount = jest.fn();
    renderTab(onUnreadCount);
    expect(await screen.findByText("@jane")).toBeInTheDocument();
    expect(screen.getByText("Ann")).toBeInTheDocument();
    expect(onUnreadCount).toHaveBeenCalledWith(2);
  });

  it("shows the member's avatar, the visitor's initials", async () => {
    const { container } = renderTab();
    await screen.findByText("@jane");
    expect(container.querySelector(".contactTab__avatar img")).toHaveAttribute(
      "src",
      "https://cdn.example.com/jane.jpg",
    );
    expect(screen.getByText("AN")).toBeInTheDocument();
  });

  it("opens a member's thread, marks it read and answers", async () => {
    renderTab();
    fireEvent.click(await screen.findByText("@jane"));
    await waitFor(() => expect(mockRead).toHaveBeenCalledWith("user-5"));
    fireEvent.change(screen.getByLabelText("Answer"), {
      target: { value: "Thanks!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send/ }));
    await waitFor(() => expect(mockReply).toHaveBeenCalledWith(5, "Thanks!"));
  });

  it("answers a visitor by email", async () => {
    renderTab();
    fireEvent.click(await screen.findByText("Ann"));
    expect(
      screen.getByRole("link", { name: /Answer by email/ }),
    ).toHaveAttribute(
      "href",
      expect.stringContaining("mailto:ann@example.com"),
    );
    expect(mockRead).not.toHaveBeenCalled();
  });

  it("marks a conversation as resolved, which takes it off the open list", async () => {
    renderTab();
    fireEvent.click(await screen.findByText("Ann"));
    mockFetch.mockResolvedValue({
      ...DATA,
      threads: [DATA.threads[0], { ...DATA.threads[1], resolved: true }],
    });
    fireEvent.click(screen.getByRole("button", { name: /Mark as resolved/ }));
    await waitFor(() =>
      expect(mockResolve).toHaveBeenCalledWith("visitor-ann@example.com", true),
    );
    await waitFor(() =>
      expect(screen.queryByText("Ann")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Open (1)")).toBeInTheDocument();
    expect(screen.getByText("Resolved (1)")).toBeInTheDocument();
  });

  it("lists the resolved conversations apart, and reopens one", async () => {
    mockFetch.mockResolvedValue({
      ...DATA,
      threads: [DATA.threads[0], { ...DATA.threads[1], resolved: true }],
    });
    renderTab();
    expect(await screen.findByText("@jane")).toBeInTheDocument();
    expect(screen.queryByText("Ann")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Resolved (1)"));
    fireEvent.click(await screen.findByText("Ann"));
    fireEvent.click(screen.getByRole("button", { name: /Reopen/ }));
    await waitFor(() =>
      expect(mockResolve).toHaveBeenCalledWith(
        "visitor-ann@example.com",
        false,
      ),
    );
  });

  it("says when there is no message", async () => {
    mockFetch.mockResolvedValue({ threads: [], unreadCount: 0 });
    renderTab();
    expect(
      await screen.findByText("No contact message yet"),
    ).toBeInTheDocument();
  });

  it("offers to edit or delete the answers of the team only", async () => {
    renderTab();
    fireEvent.click(await screen.findByText("@jane"));
    expect(
      await screen.findAllByRole("button", { name: "Edit message" }),
    ).toHaveLength(1);
    expect(
      screen.getAllByRole("button", { name: "Delete message" }),
    ).toHaveLength(1);
    const memberMessage = screen
      .getByText("Where are my pictures?", { selector: ".contactTab__bubble" })
      .closest("li");
    expect(memberMessage?.querySelector("button")).toBeNull();
  });

  it("edits an answer of the team", async () => {
    renderTab();
    fireEvent.click(await screen.findByText("@jane"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Edit message" }),
    );
    const field = screen.getByLabelText("Edit the message");
    expect(field).toHaveValue("They are in your gallery");
    fireEvent.change(field, { target: { value: "They are in My pictures" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(mockEdit).toHaveBeenCalledWith(3, "They are in My pictures"),
    );
    await waitFor(() =>
      expect(
        screen.queryByLabelText("Edit the message"),
      ).not.toBeInTheDocument(),
    );
  });

  it("cancels an edit with Escape", async () => {
    renderTab();
    fireEvent.click(await screen.findByText("@jane"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Edit message" }),
    );
    fireEvent.keyDown(screen.getByLabelText("Edit the message"), {
      key: "Escape",
    });
    expect(screen.queryByLabelText("Edit the message")).not.toBeInTheDocument();
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it("deletes an answer of the team once confirmed", async () => {
    renderTab();
    fireEvent.click(await screen.findByText("@jane"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete message" }),
    );
    expect(
      (await screen.findAllByText("Delete this answer?"))[0],
    ).toBeInTheDocument();
    expect(mockDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith(3));
  });
});
