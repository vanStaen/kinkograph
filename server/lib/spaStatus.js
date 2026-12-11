// Pages of the app with more than one segment in their path. Any other path
// of one segment is a picture (/:key), checked by the app itself.
const PAGES_WITH_A_PARAMETER = [
  "recoverpwd",
  "emailverify",
  "tag",
  "collection",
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
