import "../mocks/matchMedia";
import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Modal } from "antd";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("../../store/calls/maintenance", () => ({
  getMaintenance: jest.fn(),
  postMaintenance: jest.fn(),
}));
jest.mock("../../pages/Admin/Danger/archivedUsers", () => ({
  ARCHIVED_AGES: [30, 60, 120, 365],
  fetchArchivedCounts: jest
    .fn()
    .mockResolvedValue({ total: 0, counts: { 30: 0, 60: 0, 120: 0, 365: 0 } }),
  deleteArchivedUsers: jest.fn(),
}));
jest.mock("../../pages/Admin/Danger/backups", () => ({
  isBeforeRestore: () => false,
  fetchBackups: jest.fn().mockResolvedValue([]),
}));

import { MaintenanceCard } from "../../pages/Admin/Danger/MaintenanceCard";
import { DangerTab } from "../../pages/Admin/Danger/DangerTab";
import { MaintenanceBanner } from "../../component/MaintenanceBanner/MaintenanceBanner";
import { maintenanceStore } from "../../store/maintenanceStore";
import { getMaintenance, postMaintenance } from "../../store/calls/maintenance";
import { ApiError } from "../../helpers/errors";

const mockGet = getMaintenance as jest.Mock;
const mockPost = postMaintenance as jest.Mock;

const ONLINE = { enabled: false, message: "", since: null, canBypass: true };
const OFFLINE = {
  enabled: true,
  message: "Back soon",
  since: "2026-12-09T10:00:00.000Z",
  canBypass: true,
};

const dialogButton = (name: string) =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>(".kgConfirm button"),
  ).find((button) => button.textContent === name)!;

const renderCard = async (status = ONLINE) => {
  mockGet.mockResolvedValue(status);
  const view = render(<MaintenanceCard />);
  await screen.findByRole("status");
  return view;
};

describe("Danger tab", () => {
  it("has the maintenance, archived accounts and backups cards, grey at first", async () => {
    mockGet.mockResolvedValue(ONLINE);
    const { container } = render(<DangerTab />);
    expect(
      screen.getByRole("heading", { name: "Danger zone" }),
    ).toBeInTheDocument();
    for (const title of [
      "Offline for maintenance",
      "Delete archived accounts",
      "Database backups",
    ]) {
      expect(screen.getByRole("region", { name: title })).toBeInTheDocument();
    }
    await screen.findByText("Backup to restore or delete (0 saved)");
    await screen.findByText("The app is online");
    expect(container.querySelectorAll(".danger__card")).toHaveLength(3);
    expect(container.querySelector(".danger__card--active")).toBeNull();
    // No time range on this tab
    expect(screen.queryByText("12 months")).toBeNull();
  });
});

describe("Danger tab: offline for maintenance", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    maintenanceStore.setState({ enabled: false, message: "", since: null });
    maintenanceStore.setCanBypass(false);
  });
  afterEach(() => Modal.destroyAll());

  it("says the app is online, in a grey card", async () => {
    const { container } = await renderCard();
    expect(screen.getByRole("status")).toHaveTextContent("The app is online");
    expect(container.querySelector(".danger__card--active")).toBeNull();
  });

  it("puts the app offline with the message, after a confirmation", async () => {
    mockPost.mockResolvedValue({
      enabled: true,
      message: "Moving servers",
      since: "2026-12-09T10:00:00.000Z",
    });
    const { container } = await renderCard();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Moving servers" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Put offline for maintenance/ }),
    );
    expect(
      (await screen.findAllByText("Put the app offline?")).length,
    ).toBeGreaterThan(0);
    expect(mockPost).not.toHaveBeenCalled();

    fireEvent.click(dialogButton("Go offline"));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(true, "Moving servers"),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "The app is offline",
      ),
    );
    // Red while offline
    expect(container.querySelector(".danger__card--active")).not.toBeNull();
    expect(maintenanceStore.enabled).toBe(true);
  });

  it("does nothing when the confirmation is cancelled", async () => {
    await renderCard();
    fireEvent.click(
      screen.getByRole("button", { name: /Put offline for maintenance/ }),
    );
    await screen.findAllByText("Put the app offline?");
    fireEvent.click(dialogButton("Cancel"));
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("brings the app back online, and updates the message", async () => {
    await renderCard(OFFLINE);
    expect(screen.getByRole("status")).toHaveTextContent("The app is offline");
    expect(screen.getByRole("textbox")).toHaveValue("Back soon");
    // Unchanged message: nothing to update
    expect(
      screen.getByRole("button", { name: "Update the message" }),
    ).toBeDisabled();

    mockPost.mockResolvedValue({ ...OFFLINE, message: "Later" });
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Later" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update the message" }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith(true, "Later"));

    mockPost.mockResolvedValue({
      enabled: false,
      message: "Later",
      since: null,
    });
    fireEvent.click(
      await screen.findByRole("button", { name: /Bring the app back online/ }),
    );
    await waitFor(() =>
      expect(mockPost).toHaveBeenLastCalledWith(false, "Later"),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("The app is online"),
    );
  });

  it("tells why the mode could not be changed", async () => {
    await renderCard(OFFLINE);
    mockPost.mockRejectedValue(
      new ApiError("unknown", "The message is too long", 400),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Bring the app back online/ }),
    );
    expect(
      await screen.findByText("The maintenance mode could not be changed"),
    ).toBeInTheDocument();
    expect(screen.getByText("The message is too long")).toBeInTheDocument();
  });
});

describe("Maintenance banner", () => {
  const renderBanner = () =>
    render(
      <MemoryRouter>
        <MaintenanceBanner />
      </MemoryRouter>,
    );

  it("reminds an admin that the app is offline, with a link to the Danger tab", () => {
    act(() => {
      maintenanceStore.setState({ enabled: true, message: "", since: null });
      maintenanceStore.setCanBypass(true);
    });
    renderBanner();
    expect(screen.getByText("maintenance.adminBanner")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "maintenance.adminBannerLink" }),
    ).toHaveAttribute("href", "/admin?page=danger");
  });

  it("is hidden while the app is online", () => {
    act(() => {
      maintenanceStore.setState({ enabled: false, message: "", since: null });
      maintenanceStore.setCanBypass(true);
    });
    const { container } = renderBanner();
    expect(container).toBeEmptyDOMElement();
  });
});
