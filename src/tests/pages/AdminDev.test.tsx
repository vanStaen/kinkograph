import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("../../pages/Admin/Contact/contactAdminApi", () => ({
  fetchAdminContact: jest
    .fn()
    .mockResolvedValue({ threads: [], unreadCount: 0 }),
  markContactThreadRead: jest.fn(),
  replyToContact: jest.fn(),
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("../../pages/Admin/Dashboard/adminApi", () => ({
  fetchAdminStats: jest.fn(),
  archiveUser: jest.fn(),
  deleteUser: jest.fn(),
}));
jest.mock("../../pages/Admin/Dev/devApi", () => ({
  fetchDevStatus: jest.fn(),
  fetchDevUsers: jest.fn(),
  setDevUser: jest.fn(),
}));
jest.mock("../../pages/Admin/Uploader/Uploader", () => ({
  Uploader: () => <div>uploader tab</div>,
}));
jest.mock("../../pages/Admin/TagAdmin/TagAdmin", () => ({
  TagAdmin: () => <div>tags tab</div>,
}));
jest.mock("../../pages/Admin/PicAdmin/PicAdmin", () => ({
  PicAdmin: () => <div>pictures tab</div>,
}));

import { Admin } from "../../pages/Admin/Admin";
import { DevTab, devUserLabel } from "../../pages/Admin/Dev/DevTab";
import {
  fetchDevStatus,
  fetchDevUsers,
  setDevUser,
} from "../../pages/Admin/Dev/devApi";
import { fetchAdminStats } from "../../pages/Admin/Dashboard/adminApi";
import { devStore, isLocalDevBuild } from "../../store/devStore";
import { userStore } from "../../store/userStore";
import { ApiError } from "../../helpers/errors";
import { buildAdminStats } from "../mocks/adminStatsFixture";

jest.setTimeout(30000);

const mockStatus = fetchDevStatus as jest.Mock;
const mockUsers = fetchDevUsers as jest.Mock;
const mockSetUser = setDevUser as jest.Mock;
const mockStats = fetchAdminStats as jest.Mock;

const USERS = [
  {
    id: 1,
    username: "admin",
    firstname: "Ad",
    lastname: "Min",
    is_admin: true,
    archived: false,
  },
  {
    id: 2,
    username: "bob",
    firstname: "Bob",
    lastname: null,
    is_admin: false,
    archived: false,
  },
  {
    id: 3,
    username: "gone",
    firstname: null,
    lastname: null,
    is_admin: false,
    archived: true,
  },
];

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia =
    window.matchMedia ||
    ((query: string) =>
      ({
        matches: false,
        media: query,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
        onchange: null,
      }) as MediaQueryList);
});

beforeEach(() => {
  jest.clearAllMocks();
  mockStats.mockResolvedValue(buildAdminStats());
  mockUsers.mockResolvedValue({ userId: 1, users: USERS });
  mockSetUser.mockResolvedValue({ userId: 2 });
  devStore.setIsDevMode(false);
  userStore.setIsAdmin(true);
});

const renderAdmin = () =>
  render(
    <MemoryRouter>
      <Admin />
    </MemoryRouter>,
  );

const tabNames = () =>
  screen.getAllByRole("tab").map((tab) => tab.getAttribute("aria-label"));

// The titles of the options in the drop-down
const optionTitles = () =>
  Array.from(document.querySelectorAll(".ant-select-item-option")).map(
    (option) => option.getAttribute("title"),
  );

const openSelect = () =>
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "User" }));

describe("devUserLabel", () => {
  it("shows the name, the username, the id and the rights", () => {
    expect(devUserLabel(USERS[0])).toBe("Ad Min (@admin) · id 1 · admin");
    expect(devUserLabel(USERS[1])).toBe("Bob (@bob) · id 2");
    expect(devUserLabel(USERS[2])).toBe("(@gone) · id 3 · archived");
  });
});

describe("Dev tab", () => {
  it("shows the current user, and explains it only exists locally", async () => {
    render(<DevTab onUserChanged={jest.fn()} />);
    expect(
      await screen.findByText("Ad Min (@admin) · id 1 · admin"),
    ).toBeInTheDocument();
    expect(screen.getByText(/only exists locally/)).toBeInTheDocument();
  });

  it("lists the users, without the archived ones", async () => {
    render(<DevTab onUserChanged={jest.fn()} />);
    await screen.findByText("Ad Min (@admin) · id 1 · admin");
    openSelect();
    await screen.findByTitle("Bob (@bob) · id 2");
    expect(optionTitles()).toEqual([
      "Ad Min (@admin) · id 1 · admin",
      "Bob (@bob) · id 2",
    ]);
  });

  it("keeps the archived user being used in the list", async () => {
    mockUsers.mockResolvedValue({ userId: 3, users: USERS });
    render(<DevTab onUserChanged={jest.fn()} />);
    expect(
      await screen.findByText("(@gone) · id 3 · archived"),
    ).toBeInTheDocument();
  });

  it("searches the users", async () => {
    render(<DevTab onUserChanged={jest.fn()} />);
    await screen.findByText("Ad Min (@admin) · id 1 · admin");
    openSelect();
    fireEvent.change(screen.getByRole("combobox", { name: "User" }), {
      target: { value: "bob" },
    });
    await waitFor(() => expect(optionTitles()).toEqual(["Bob (@bob) · id 2"]));
  });

  it("becomes the chosen user, then reloads the app", async () => {
    const onUserChanged = jest.fn();
    render(<DevTab onUserChanged={onUserChanged} />);
    await screen.findByText("Ad Min (@admin) · id 1 · admin");
    openSelect();
    fireEvent.click(await screen.findByTitle("Bob (@bob) · id 2"));
    await waitFor(() => expect(onUserChanged).toHaveBeenCalled());
    expect(mockSetUser).toHaveBeenCalledWith(2);
  });

  it("tells when the user cannot be changed", async () => {
    mockSetUser.mockRejectedValue(new ApiError("server", "No user"));
    const onUserChanged = jest.fn();
    render(<DevTab onUserChanged={onUserChanged} />);
    await screen.findByText("Ad Min (@admin) · id 1 · admin");
    openSelect();
    fireEvent.click(await screen.findByTitle("Bob (@bob) · id 2"));
    expect(
      await screen.findByText("The dev user could not be loaded or changed"),
    ).toBeInTheDocument();
    expect(onUserChanged).not.toHaveBeenCalled();
  });

  it("tells when the users cannot be loaded", async () => {
    mockUsers.mockRejectedValue(new ApiError("notFound", "Not found"));
    render(<DevTab onUserChanged={jest.fn()} />);
    expect(
      await screen.findByText("The dev user could not be loaded or changed"),
    ).toBeInTheDocument();
  });
});

describe("Admin page in development", () => {
  it("has no Dev tab outside development", async () => {
    renderAdmin();
    await screen.findByText("Signups per month");
    expect(tabNames()).not.toContain("Dev: be another user");
  });

  it("has the Dev tab first, in green", async () => {
    devStore.setIsDevMode(true);
    renderAdmin();
    await screen.findByText("Signups per month");
    expect(tabNames()[0]).toBe("Dev: be another user");
    expect(tabNames()).toHaveLength(11);
    // Danger stays the last one
    expect(tabNames()[10]).toBe("Danger");
    const devTab = screen.getByRole("tab", { name: "Dev: be another user" });
    expect(devTab).toHaveClass("adminHeader__elementDev");
    fireEvent.click(devTab);
    expect(await screen.findByText("Be another user")).toBeInTheDocument();
    expect(devTab).toHaveAttribute("aria-selected", "true");
  });

  it("shows only the Dev tab to a user who is not an admin", async () => {
    devStore.setIsDevMode(true);
    userStore.setIsAdmin(false);
    renderAdmin();
    expect(await screen.findByText("Be another user")).toBeInTheDocument();
    expect(tabNames()).toEqual(["Dev: be another user"]);
    expect(mockStats).not.toHaveBeenCalled();
  });

  it("still refuses a user who is not an admin outside development", () => {
    userStore.setIsAdmin(false);
    renderAdmin();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(mockUsers).not.toHaveBeenCalled();
  });
});

describe("devStore", () => {
  it("is in dev mode when the local backend says so", async () => {
    expect(isLocalDevBuild()).toBe(true); // jsdom: localhost, no PROD
    mockStatus.mockResolvedValue({ devMode: true, userId: 1 });
    await devStore.checkDevMode();
    expect(devStore.isDevMode).toBe(true);
  });

  it("is not when the backend has no /dev routes (404)", async () => {
    devStore.setIsDevMode(true);
    mockStatus.mockRejectedValue(new ApiError("notFound", "Not found"));
    await devStore.checkDevMode();
    expect(devStore.isDevMode).toBe(false);
  });

  it("never asks the backend in a production build", async () => {
    const prod = process.env.PROD;
    process.env.PROD = "true";
    try {
      expect(isLocalDevBuild()).toBe(false);
      await devStore.checkDevMode();
      expect(mockStatus).not.toHaveBeenCalled();
      expect(devStore.isDevMode).toBe(false);
    } finally {
      process.env.PROD = prod;
    }
  });
});
