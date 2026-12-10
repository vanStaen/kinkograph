/**
 * @jest-environment node
 */
jest.mock("../service/contactService.js", () => {
  class ContactError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }
  return { contactService: {}, ContactError };
});

const {
  allowVisitorMessage,
  resetVisitorLimit,
} = require("./contactController.js");

beforeEach(() => resetVisitorLimit());

describe("allowVisitorMessage", () => {
  it("allows 5 messages an hour from one address", () => {
    const now = Date.now();
    for (let i = 0; i < 5; i++) {
      expect(allowVisitorMessage("1.2.3.4", now + i)).toBe(true);
    }
    expect(allowVisitorMessage("1.2.3.4", now + 10)).toBe(false);
    // Another address is not affected
    expect(allowVisitorMessage("5.6.7.8", now + 10)).toBe(true);
    // An hour later, again
    expect(allowVisitorMessage("1.2.3.4", now + 60 * 60 * 1000 + 10)).toBe(
      true,
    );
  });
});
