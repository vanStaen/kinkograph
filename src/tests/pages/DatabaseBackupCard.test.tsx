import "../mocks/matchMedia";
import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Modal } from "antd";

jest.mock("../../pages/Admin/Danger/backups", () => ({
  ...jest.requireActual("../../pages/Admin/Danger/backups"),
  fetchBackups: jest.fn(),
  createBackup: jest.fn(),
  restoreBackup: jest.fn(),
  deleteBackup: jest.fn(),
}));
jest.mock("../../store/maintenanceStore", () => ({
  maintenanceStore: { check: jest.fn() },
}));

import {
  DatabaseBackupCard,
  backupLabel,
  formatSize,
} from "../../pages/Admin/Danger/DatabaseBackupCard";
import {
  createBackup,
  deleteBackup,
  fetchBackups,
  restoreBackup,
} from "../../pages/Admin/Danger/backups";
import { maintenanceStore } from "../../store/maintenanceStore";
import { ApiError } from "../../helpers/errors";

const mockFetch = fetchBackups as jest.Mock;
const mockCreate = createBackup as jest.Mock;
const mockRestore = restoreBackup as jest.Mock;
const mockDelete = deleteBackup as jest.Mock;

const NEW = {
  key: "kinkograph/2026-12-09T10-00-00Z.json",
  size: 3 * 1024 * 1024,
  lastModified: "2026-12-09T10:00:00.000Z",
};
const OLD = {
  key: "kinkograph/2026-12-01T10-00-00Z_before-restore.json",
  size: 2048,
  lastModified: "2026-12-01T10:00:00.000Z",
};

const dialogButton = (name: string) =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>(".kgConfirm button"),
  ).find((button) => button.textContent === name)!;

const button = (name: RegExp) => screen.getByRole("button", { name });

const renderCard = async (backups = [NEW, OLD]) => {
  mockFetch.mockResolvedValue(backups);
  render(<DatabaseBackupCard />);
  await screen.findByText(
    `Backup to restore or delete (${backups.length} saved)`,
  );
};

// Picks a backup in the list (antd's Select)
const choose = async (backup: typeof NEW) => {
  fireEvent.mouseDown(screen.getByRole("combobox"));
  const option = await screen.findByTitle(backupLabel(backup));
  fireEvent.click(option);
};

describe("Danger tab: database backups", () => {
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => Modal.destroyAll());

  it("labels the backups with their date and size", () => {
    expect(formatSize(2048)).toBe("2 KB");
    expect(formatSize(3 * 1024 * 1024)).toBe("3 MB");
    expect(backupLabel(OLD)).toMatch(/2 KB · before a restore$/);
    expect(backupLabel(NEW)).toMatch(/3 MB$/);
  });

  it("saves a backup", async () => {
    mockCreate.mockResolvedValue({
      key: "kinkograph/2026-12-09T11-00-00Z.json",
      createdAt: "2026-12-09T11:00:00.000Z",
      rows: { users: 3, pictures: 10, tags: 4, collections: 1, appsettings: 0 },
    });
    await renderCard();
    fireEvent.click(button(/Back up the database now/));
    expect(await screen.findByText("Backup saved")).toBeInTheDocument();
    expect(
      screen.getByText(
        "18 rows from 5 tables, in kinkograph/2026-12-09T11-00-00Z.json.",
      ),
    ).toBeInTheDocument();
    // The list is loaded again
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("can't restore or delete before a backup is chosen", async () => {
    await renderCard();
    expect(button(/Restore the backup/)).toBeDisabled();
    expect(button(/^delete Delete$/)).toBeDisabled();
  });

  it("says when there is no backup yet", async () => {
    await renderCard([]);
    expect(screen.getByText("No backup saved yet")).toBeInTheDocument();
  });

  it("restores the chosen backup, after a confirmation", async () => {
    mockRestore.mockResolvedValue({
      key: NEW.key,
      restored: { users: 3, pictures: 10 },
      skipped: [],
      safetyBackup: "kinkograph/2026-12-09T12-00-00Z_before-restore.json",
    });
    await renderCard();
    await choose(NEW);
    fireEvent.click(button(/Restore the backup/));
    expect(
      (await screen.findAllByText("Restore this backup?")).length,
    ).toBeGreaterThan(0);
    expect(mockRestore).not.toHaveBeenCalled();

    fireEvent.click(dialogButton("Restore"));
    await waitFor(() => expect(mockRestore).toHaveBeenCalledWith(NEW.key));
    expect(await screen.findByText("Backup restored")).toBeInTheDocument();
    expect(
      screen.getByText(
        /13 rows restored in 2 tables\. The content from before is saved in kinkograph\/2026-12-09T12-00-00Z_before-restore\.json\./,
      ),
    ).toBeInTheDocument();
    expect(maintenanceStore.check).toHaveBeenCalled();
  });

  it("does not restore when the confirmation is cancelled", async () => {
    await renderCard();
    await choose(NEW);
    fireEvent.click(button(/Restore the backup/));
    await screen.findAllByText("Restore this backup?");
    fireEvent.click(dialogButton("Cancel"));
    expect(mockRestore).not.toHaveBeenCalled();
  });

  it("tells why a restore was refused", async () => {
    mockRestore.mockRejectedValue(
      new ApiError(
        "unknown",
        "The backup has no admin user: restoring it would lock you out",
        400,
      ),
    );
    await renderCard();
    await choose(OLD);
    fireEvent.click(button(/Restore the backup/));
    await screen.findAllByText("Restore this backup?");
    fireEvent.click(dialogButton("Restore"));
    expect(
      await screen.findByText(
        "The backup has no admin user: restoring it would lock you out",
      ),
    ).toBeInTheDocument();
  });

  it("deletes the chosen backup, after a confirmation", async () => {
    mockDelete.mockResolvedValue({ key: OLD.key });
    await renderCard();
    await choose(OLD);
    fireEvent.click(button(/^delete Delete$/));
    const dialog = (await screen.findAllByText("Delete this backup?"))[0];
    expect(dialog).toBeInTheDocument();
    expect(mockDelete).not.toHaveBeenCalled();
    fireEvent.click(dialogButton("Delete"));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith(OLD.key));
    const alert = (await screen.findByText("Backup deleted")).closest(
      ".ant-alert",
    ) as HTMLElement;
    expect(within(alert).getByText(/is deleted\.$/)).toBeInTheDocument();
  });

  it("tells why the backups could not be loaded", async () => {
    mockFetch.mockRejectedValue(
      new ApiError("server", "The backup bucket refused: AccessDenied", 502),
    );
    render(<DatabaseBackupCard />);
    expect(
      await screen.findByText(
        "The backups could not be loaded, saved, restored or deleted",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/AccessDenied/)).toBeInTheDocument();
  });
});
