// 127.0.0.0/8 (also as an IPv4-mapped IPv6 address) and ::1
const LOOPBACK = /^(::ffff:)?127(\.\d{1,3}){3}$|^::1$/i;

/**
 * Whether the request comes from this machine. Uses the TCP peer address,
 * which the client cannot spoof (unlike the Host header, or req.ip which
 * follows X-Forwarded-For since "trust proxy" is on). Behind Heroku's router
 * the peer is the router, never a loopback address.
 */
export const isLoopbackRequest = (req) =>
  LOOPBACK.test(req.socket?.remoteAddress ?? "");
