const PRODUCTION_ORIGINS = [
  "https://www.kinkograph.com",
  "https://kinkograph.com",
  "https://kinkograph.herokuapp.com",
];

// The webpack dev server (`npm run dev:frontend`).
const DEVELOPMENT_ORIGINS = ["http://localhost:9000"];

/**
 * The origins allowed to call the API with the user's cookies. A fixed list,
 * chosen from the server's environment and never from the request (the Host
 * header used to pick it, and is client-controlled). The dev server's origin
 * is only allowed outside production.
 */
export const allowedOrigins = (env = process.env) =>
  env.NODE_ENV === "production"
    ? PRODUCTION_ORIGINS
    : [...PRODUCTION_ORIGINS, ...DEVELOPMENT_ORIGINS];

export const corsOptions = (env = process.env) => ({
  origin: allowedOrigins(env),
  credentials: true,
  optionsSuccessStatus: 200,
});
