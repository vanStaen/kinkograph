/**
 * @jest-environment node
 */
import { allowedOrigins, corsOptions } from "./corsOptions.js";

describe("corsOptions", () => {
  it("only allows the production origins in production", () => {
    const origins = allowedOrigins({ NODE_ENV: "production" });
    expect(origins).toEqual([
      "https://www.kinkograph.com",
      "https://kinkograph.com",
      "https://kinkograph.herokuapp.com",
    ]);
    expect(origins).not.toContain("http://localhost:9000");
  });

  it("also allows the webpack dev server outside production", () => {
    expect(allowedOrigins({ NODE_ENV: "development" })).toContain(
      "http://localhost:9000",
    );
  });

  it("is a fixed list: never reflects the request's origin", () => {
    const options = corsOptions({ NODE_ENV: "production" });
    expect(Array.isArray(options.origin)).toBe(true);
    expect(options.origin).not.toContain("*");
    expect(options.credentials).toBe(true);
  });
});
