// Pages of the app with more than one segment in their path. Any other path
// of one segment is a picture (/:key), checked by the app itself.
const PAGES_WITH_A_PARAMETER = [
  "recoverpwd",
  "emailverify",
  "tag",
  "profile",
  "email-preferences",
];

/**
 * HTTP status to serve the single page app with, for the given path: 404 for
 * paths the app answers with its 404 page, so crawlers know it too.
 */
export const getSpaStatus = (path) => {
  const segments = path.split("/").filter(Boolean);
  if (segments.length <= 1) {
    return 200;
  }
  if (segments.length === 2 && PAGES_WITH_A_PARAMETER.includes(segments[0])) {
    return 200;
  }
  return 404;
};

// Paths that are both a page of the app and an endpoint of the API (on the
// same domain in production): the collections of the user, at /collections.
export const PAGES_SHARING_AN_API_PATH = ["/collections"];

/**
 * Whether the request opens a page of the app at a path the API answers
 * too: a browser loading the page asks for HTML, while the app's own calls
 * to the API ask for JSON (or anything, which the API answers).
 */
export const wantsAppPage = (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  const pagePath = req.path.replace(/\/+$/, "") || "/";
  if (!PAGES_SHARING_AN_API_PATH.includes(pagePath)) return false;
  return req.accepts(["json", "html"]) === "html";
};
