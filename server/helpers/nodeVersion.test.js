/**
 * @jest-environment node
 */
import { isNodeVersionSupported, minimumNodeMajor } from "./nodeVersion.js";

describe("nodeVersion", () => {
  it("reads the minimum major version from engines.node", () => {
    expect(minimumNodeMajor(">=22")).toBe(22);
    expect(minimumNodeMajor(">= 20.5.0")).toBe(20);
    expect(minimumNodeMajor(undefined)).toBeNull();
  });

  it("rejects an older Node.js", () => {
    expect(isNodeVersionSupported("v20.19.5", ">=22")).toBe(false);
  });

  it("accepts the required version and newer ones", () => {
    expect(isNodeVersionSupported("v22.0.0", ">=22")).toBe(true);
    expect(isNodeVersionSupported("v24.1.0", ">=22")).toBe(true);
  });

  it("accepts anything when there is no minimum", () => {
    expect(isNodeVersionSupported("v18.0.0", undefined)).toBe(true);
  });
});
