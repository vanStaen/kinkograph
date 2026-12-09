/**
 * @jest-environment node
 */
jest.mock("../../models/Appsetting.js", () => ({
  Appsetting: { findOne: jest.fn(), upsert: jest.fn() },
}));

const { Appsetting } = require("../../models/Appsetting.js");
const {
  maintenanceService,
  CACHE_TTL_IN_MS,
} = require("./maintenanceService.js");

const stored = (state) => ({ value: JSON.stringify(state) });

describe("maintenanceService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    maintenanceService.resetCache();
  });

  it("is off when nothing is stored", async () => {
    Appsetting.findOne.mockResolvedValue(null);
    await expect(maintenanceService.get()).resolves.toEqual({
      enabled: false,
      message: "",
      since: null,
    });
    expect(Appsetting.findOne).toHaveBeenCalledWith({
      where: { key: "maintenance" },
    });
  });

  it("keeps the state in memory, and reads it again once it is old", async () => {
    Appsetting.findOne.mockResolvedValue(
      stored({ enabled: true, message: "", since: "x" }),
    );
    let now = 1000000;
    jest.spyOn(Date, "now").mockImplementation(() => now);
    await maintenanceService.get();
    now += CACHE_TTL_IN_MS - 1;
    expect((await maintenanceService.get()).enabled).toBe(true);
    expect(Appsetting.findOne).toHaveBeenCalledTimes(1);

    Appsetting.findOne.mockResolvedValue(stored({ enabled: false }));
    now += 2;
    expect((await maintenanceService.get()).enabled).toBe(false);
    expect(Appsetting.findOne).toHaveBeenCalledTimes(2);
  });

  it("stays online when the database can't be read", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    Appsetting.findOne.mockRejectedValue(new Error("down"));
    expect((await maintenanceService.get()).enabled).toBe(false);
  });

  it("keeps the last known state when the database can't be read", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    let now = 1000000;
    jest.spyOn(Date, "now").mockImplementation(() => now);
    Appsetting.findOne.mockResolvedValue(stored({ enabled: true, since: "x" }));
    await maintenanceService.get();
    Appsetting.findOne.mockRejectedValue(new Error("down"));
    now += CACHE_TTL_IN_MS + 1;
    expect((await maintenanceService.get()).enabled).toBe(true);
  });

  it("stores the new state, and serves it at once", async () => {
    Appsetting.findOne.mockResolvedValue(null);
    const state = await maintenanceService.set({
      enabled: true,
      message: "Back soon",
    });
    expect(state).toEqual(
      expect.objectContaining({ enabled: true, message: "Back soon" }),
    );
    expect(Appsetting.upsert).toHaveBeenCalledWith({
      key: "maintenance",
      value: JSON.stringify(state),
    });
    await expect(maintenanceService.get()).resolves.toBe(state);
  });

  it("refuses an invalid change without storing it", async () => {
    Appsetting.findOne.mockResolvedValue(null);
    await expect(
      maintenanceService.set({ enabled: "yes" }),
    ).rejects.toMatchObject({ status: 400 });
    expect(Appsetting.upsert).not.toHaveBeenCalled();
  });
});
