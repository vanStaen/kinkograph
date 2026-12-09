/**
 * @jest-environment node
 */
import {
  buildMaintenance,
  MAINTENANCE_MESSAGE_MAX_LENGTH,
  MAINTENANCE_OFF,
  parseMaintenance,
} from "./maintenance.js";

const NOW = new Date("2026-12-09T10:00:00Z");

describe("parseMaintenance", () => {
  it("reads the stored state", () => {
    expect(
      parseMaintenance(
        JSON.stringify({ enabled: true, message: "Soon", since: "x" }),
      ),
    ).toEqual({ enabled: true, message: "Soon", since: "x" });
  });

  it.each([null, "", "{not json", "42", JSON.stringify({ enabled: "yes" })])(
    "is off for %p",
    (raw) => {
      expect(parseMaintenance(raw)).toEqual({ ...MAINTENANCE_OFF });
    },
  );

  it("has no start date while off", () => {
    expect(parseMaintenance({ enabled: false, since: "x" }).since).toBeNull();
  });
});

describe("buildMaintenance", () => {
  const OFF = { ...MAINTENANCE_OFF };

  it("turns the mode on, from now, with the trimmed message", () => {
    expect(
      buildMaintenance({ enabled: true, message: "  Back at 2pm " }, OFF, NOW),
    ).toEqual({
      enabled: true,
      message: "Back at 2pm",
      since: NOW.toISOString(),
    });
  });

  it("keeps the start date when the message changes", () => {
    const current = { enabled: true, message: "a", since: "2026-12-01" };
    expect(
      buildMaintenance({ enabled: true, message: "b" }, current, NOW).since,
    ).toBe("2026-12-01");
  });

  it("keeps the message when none is sent, and clears the date when off", () => {
    const current = { enabled: true, message: "a", since: "2026-12-01" };
    expect(buildMaintenance({ enabled: false }, current, NOW)).toEqual({
      enabled: false,
      message: "a",
      since: null,
    });
  });

  it.each([
    [{}, "'enabled'"],
    [{ enabled: "true" }, "'enabled'"],
    [{ enabled: true, message: 3 }, "'message'"],
    [
      {
        enabled: true,
        message: "x".repeat(MAINTENANCE_MESSAGE_MAX_LENGTH + 1),
      },
      "too long",
    ],
  ])("refuses %p", (input, error) => {
    expect(() => buildMaintenance(input, OFF, NOW)).toThrow(error);
    try {
      buildMaintenance(input, OFF, NOW);
    } catch (err) {
      expect(err.status).toBe(400);
    }
  });
});
