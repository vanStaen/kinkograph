import { isLoopbackRequest } from "../helpers/isLoopbackRequest.js";

// Redirects www.kinkograph.com to kinkograph.com, and http to https.
//
// Local requests (the server running on this machine, reached over the
// loopback interface) are left alone, so that http://localhost works. This is
// decided from the TCP peer address, not from the client-controlled Host
// header: on Heroku the peer is always the router, so a "Host: localhost"
// request can no longer skip the redirects in production.
export default function redirectTraffic(req, res, next) {
  const host = req.headers.host;
  if (!host || isLoopbackRequest(req)) {
    return next();
  }
  if (host.startsWith("www.")) {
    return res.redirect(301, "https://" + host.slice(4) + req.originalUrl);
  }
  if (req.protocol === "http") {
    return res.redirect(301, "https://" + host + req.originalUrl);
  }
  next();
}
