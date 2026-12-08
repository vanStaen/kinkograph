const LOOPBACK_ADDRESSES = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

/**
 * Whether the request comes from this machine. Uses the TCP peer address,
 * which the client cannot spoof (unlike the Host header, or req.ip which
 * follows X-Forwarded-For since "trust proxy" is on). Behind Heroku's router
 * the peer is the router, never a loopback address.
 */
export const isLoopbackRequest = (req) =>
  LOOPBACK_ADDRESSES.includes(req.socket?.remoteAddress);
