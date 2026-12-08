/**
 * @jest-environment node
 */
import redirectTraffic from "./redirectTraffic.js";

const run = ({ host, protocol = "https", remoteAddress = "10.1.2.3" }) => {
  const req = {
    headers: { host },
    protocol,
    originalUrl: "/gallery?tag=x",
    socket: { remoteAddress },
  };
  const res = { redirect: jest.fn() };
  const next = jest.fn();
  redirectTraffic(req, res, next);
  return { res, next };
};

describe("redirectTraffic", () => {
  it("redirects www to the bare domain", () => {
    const { res, next } = run({ host: "www.kinkograph.com" });
    expect(res.redirect).toHaveBeenCalledWith(
      301,
      "https://kinkograph.com/gallery?tag=x",
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("redirects http to https", () => {
    const { res } = run({ host: "kinkograph.com", protocol: "http" });
    expect(res.redirect).toHaveBeenCalledWith(
      301,
      "https://kinkograph.com/gallery?tag=x",
    );
  });

  it("lets https requests through", () => {
    const { res, next } = run({ host: "kinkograph.com" });
    expect(res.redirect).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });

  it("does not trust a 'localhost' Host header from a remote peer", () => {
    const { res } = run({ host: "localhost:5009", protocol: "http" });
    expect(res.redirect).toHaveBeenCalledWith(
      301,
      "https://localhost:5009/gallery?tag=x",
    );
  });

  it("leaves local requests alone", () => {
    const { res, next } = run({
      host: "localhost:5009",
      protocol: "http",
      remoteAddress: "::1",
    });
    expect(res.redirect).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });

  it("does not crash without a Host header", () => {
    const { next } = run({ host: undefined, protocol: "http" });
    expect(next).toHaveBeenCalled();
  });
});
