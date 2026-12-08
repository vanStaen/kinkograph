/**
 * @jest-environment node
 */
import { isLoopbackRequest } from "./isLoopbackRequest.js";

const from = (remoteAddress) => ({ socket: { remoteAddress } });

describe("isLoopbackRequest", () => {
  it.each(["127.0.0.1", "127.0.1.1", "::1", "::ffff:127.0.0.1"])(
    "accepts %s",
    (address) => expect(isLoopbackRequest(from(address))).toBe(true),
  );

  it.each(["10.1.2.3", "192.168.1.20", "::ffff:10.0.0.1", "1270.0.0.1", ""])(
    "rejects %s",
    (address) => expect(isLoopbackRequest(from(address))).toBe(false),
  );

  it("rejects a request without a socket", () => {
    expect(isLoopbackRequest({})).toBe(false);
  });
});
