jest.mock("../../store/calls/maintenance", () => ({
  getMaintenance: jest.fn(),
}));

import { MaintenanceStore } from "../../store/maintenanceStore";
import { getMaintenance } from "../../store/calls/maintenance";

const mockGet = getMaintenance as jest.Mock;

describe("maintenanceStore", () => {
  beforeEach(() => mockGet.mockReset());

  it("is online and unchecked at first", () => {
    const store = new MaintenanceStore();
    expect(store.isChecked).toBe(false);
    expect(store.isOffline).toBe(false);
  });

  it("is offline for everybody who can't bypass it", async () => {
    mockGet.mockResolvedValue({
      enabled: true,
      message: "Soon",
      since: "2026-12-09T10:00:00.000Z",
      canBypass: false,
    });
    const store = new MaintenanceStore();
    await store.check();
    expect(store.isChecked).toBe(true);
    expect(store.isOffline).toBe(true);
    expect(store.message).toBe("Soon");
  });

  it("is not offline for an admin", async () => {
    mockGet.mockResolvedValue({
      enabled: true,
      message: "",
      since: null,
      canBypass: true,
    });
    const store = new MaintenanceStore();
    await store.check();
    expect(store.enabled).toBe(true);
    expect(store.isOffline).toBe(false);
  });

  it("keeps the last known state when the server can't answer", async () => {
    const store = new MaintenanceStore();
    mockGet.mockResolvedValueOnce({
      enabled: true,
      message: "",
      since: null,
      canBypass: false,
    });
    await store.check();
    mockGet.mockRejectedValueOnce(new Error("Failed to fetch"));
    await store.check();
    expect(store.isOffline).toBe(true);
    expect(store.isChecked).toBe(true);
  });
});
