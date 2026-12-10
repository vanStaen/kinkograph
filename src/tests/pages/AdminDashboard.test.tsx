import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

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
jest.mock("../../store/calls/getPicturesFromId", () => ({
  getPicturesFromId: jest.fn().mockResolvedValue([]),
}));
// The other tabs have their own data: only check that they still open
jest.mock("../../pages/Admin/Uploader/Uploader", () => ({
  Uploader: () => <div>uploader tab</div>,
}));
jest.mock("../../pages/Admin/TagAdmin/TagAdmin", () => ({
  TagAdmin: () => <div>tags tab</div>,
}));
jest.mock("../../pages/Admin/PicAdmin/PicAdmin", () => ({
  PicAdmin: () => <div>pictures tab</div>,
}));
jest.mock("../../pages/Admin/Danger/DangerTab", () => ({
  DangerTab: () => <div>danger tab</div>,
}));

import { Admin } from "../../pages/Admin/Admin";
import {
  archiveUser,
  deleteUser,
  fetchAdminStats,
} from "../../pages/Admin/Dashboard/adminApi";
import { userStore } from "../../store/userStore";
import { ApiError } from "../../helpers/errors";
import { buildAdminStats } from "../mocks/adminStatsFixture";

// antd's table is slow to render in jsdom, more so when every suite runs
jest.setTimeout(30000);

const mockFetch = fetchAdminStats as jest.Mock;
const mockArchive = archiveUser as jest.Mock;
const mockDelete = deleteUser as jest.Mock;

beforeAll(() => {
  // jsdom has no ResizeObserver: antd's table needs one
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  // antd's responsive helpers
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
  mockFetch.mockResolvedValue(buildAdminStats());
  mockArchive.mockResolvedValue({});
  mockDelete.mockResolvedValue({});
  userStore.setIsAdmin(true);
});

const renderAdmin = (url = "/admin") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Admin />
    </MemoryRouter>,
  );

const openTab = (label: string) =>
  fireEvent.click(screen.getByRole("tab", { name: label }));

const confirmButton = (text: string) =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>(".kgConfirm button"),
  ).find((button) => button.textContent === text)!;

const rowOf = (username: string) =>
  screen
    .getAllByRole("row")
    .find((row) => within(row).queryByText(username) !== null)!;

describe("Admin dashboard", () => {
  it("opens on the overview, with the users statistics", async () => {
    renderAdmin();
    expect(await screen.findByText("Signups per month")).toBeInTheDocument();
    // 4 users: the archived account is not counted
    expect(screen.getByText("4 users · 4 pictures")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Time range of the monthly charts"),
    ).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("shows the content statistics, without loading them again", async () => {
    renderAdmin();
    await screen.findByText("Signups per month");
    openTab("Content statistics");
    expect(screen.getByText("When pictures are uploaded")).toBeInTheDocument();
    expect(screen.getByText("Most used tags")).toBeInTheDocument();
    expect(document.querySelectorAll(".heatmap__cell")).toHaveLength(7 * 24);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("shows a chart as a table", async () => {
    renderAdmin();
    await screen.findByText("Signups per month");
    const card = screen.getByText("Languages").closest("section")!;
    fireEvent.click(within(card).getByRole("button", { name: /Table/ }));
    expect(within(card).getByRole("table")).toHaveTextContent("German");
  });

  it("keeps the other tabs working", async () => {
    renderAdmin();
    await screen.findByText("Signups per month");
    openTab("Upload");
    expect(screen.getByText("uploader tab")).toBeInTheDocument();
    openTab("Tags");
    expect(screen.getByText("tags tab")).toBeInTheDocument();
    openTab("Pictures");
    expect(screen.getByText("pictures tab")).toBeInTheDocument();
    openTab("Danger");
    expect(screen.getByText("danger tab")).toBeInTheDocument();
    // No time range on the Danger tab
    expect(
      screen.queryByLabelText("Time range of the monthly charts"),
    ).not.toBeInTheDocument();
  });

  it("tells why the statistics could not be loaded", async () => {
    mockFetch.mockRejectedValue(new ApiError("forbidden"));
    renderAdmin();
    expect(await screen.findByTestId("errorState")).toHaveAttribute(
      "data-error-kind",
      "forbidden",
    );
  });
});

describe("Danger tab", () => {
  it("is the last tab, in red", () => {
    renderAdmin();
    const tabs = screen.getAllByRole("tab");
    expect(tabs[tabs.length - 1]).toHaveAccessibleName("Danger");
    expect(tabs[tabs.length - 1]).toHaveClass("adminHeader__element--danger");
  });

  it("opens from a link (/admin?page=danger)", () => {
    renderAdmin("/admin?page=danger");
    expect(screen.getByText("danger tab")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Danger" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    // The statistics are not loaded for it
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe("Tab in the URL", () => {
  const LocationProbe = () => {
    const location = useLocation();
    return <div data-testid="location">{location.search}</div>;
  };
  const renderWithLocation = (url: string) =>
    render(
      <MemoryRouter initialEntries={[url]}>
        <Admin />
        <LocationProbe />
      </MemoryRouter>,
    );

  it("opens the uploads tab from /admin?page=uploads", () => {
    renderAdmin("/admin?page=uploads");
    expect(screen.getByText("uploader tab")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Upload" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("still opens a tab from an older link (/admin?tab=danger)", () => {
    renderAdmin("/admin?tab=danger");
    expect(screen.getByText("danger tab")).toBeInTheDocument();
  });

  it("opens the overview for an unknown page", async () => {
    renderAdmin("/admin?page=nope");
    expect(await screen.findByText("Signups per month")).toBeInTheDocument();
  });

  it("puts the selected tab in the URL", async () => {
    renderWithLocation("/admin");
    await screen.findByText("Signups per month");
    openTab("Upload");
    expect(screen.getByTestId("location")).toHaveTextContent("?page=uploads");
    openTab("Pictures");
    expect(screen.getByTestId("location")).toHaveTextContent("?page=pictures");
    expect(screen.getByText("pictures tab")).toBeInTheDocument();
  });
});

describe("Users tab", () => {
  const openUsers = async () => {
    renderAdmin();
    await screen.findByText("Signups per month");
    openTab("Users");
    await screen.findByText("Accounts");
  };

  it("has no time range", async () => {
    await openUsers();
    expect(
      screen.queryByLabelText("Time range of the monthly charts"),
    ).not.toBeInTheDocument();
  });

  it("hides the archived accounts, unless asked for", async () => {
    await openUsers();
    expect(screen.queryByTestId("avatar-4")).not.toBeInTheDocument();
    expect(screen.queryByText("dora")).not.toBeInTheDocument();

    // One toggle under the wall, one under the table
    const toggles = screen.getAllByRole("button", { name: "+ 1 archived" });
    fireEvent.click(toggles[0]);
    expect(screen.getByTestId("avatar-4")).toHaveClass(
      "avatarWall__user--archived",
    );
    fireEvent.click(screen.getByRole("button", { name: "+ 1 archived" }));
    expect(rowOf("dora")).toHaveClass("userTable__row--archived");
  });

  it("searches the users", async () => {
    await openUsers();
    fireEvent.change(screen.getByLabelText("Search the users"), {
      target: { value: "emil@" },
    });
    expect(screen.getByText("1 / 4 accounts")).toBeInTheDocument();
    expect(rowOf("emil")).toBeDefined();
    expect(screen.queryByText("bea")).not.toBeInTheDocument();
  });

  it("never offers to archive an admin", async () => {
    await openUsers();
    expect(
      within(rowOf("admin")).queryByRole("button", { name: /Archive/ }),
    ).not.toBeInTheDocument();
  });

  it("archives a user after a confirmation, then reloads", async () => {
    await openUsers();
    fireEvent.click(
      within(rowOf("bea")).getByRole("button", { name: /Archive/ }),
    );
    expect((await screen.findAllByText("Archive bea?")).length).toBeGreaterThan(
      0,
    );
    expect(mockArchive).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(confirmButton("Archive"));
    });
    await waitFor(() => expect(mockArchive).toHaveBeenCalledWith(2, true));
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(2));
  });

  it("deletes an archived account after a confirmation", async () => {
    await openUsers();
    fireEvent.click(screen.getAllByRole("button", { name: "+ 1 archived" })[1]);
    // Only archived accounts can be deleted
    expect(
      within(rowOf("bea")).queryByRole("button", { name: /Delete/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      within(rowOf("dora")).getByRole("button", { name: /Delete/ }),
    );
    expect(
      (await screen.findAllByText("Delete dora for good?")).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(confirmButton("Delete for good"));
    });
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith(4));
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(2));
  });

  it("does not delete when the confirmation is cancelled", async () => {
    await openUsers();
    fireEvent.click(screen.getAllByRole("button", { name: "+ 1 archived" })[1]);
    fireEvent.click(
      within(rowOf("dora")).getByRole("button", { name: /Delete/ }),
    );
    await screen.findAllByText("Delete dora for good?");
    await act(async () => {
      fireEvent.click(confirmButton("Cancel"));
    });
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
