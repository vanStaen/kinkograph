// Ambient declarations for non-TS imports handled by webpack.
declare module "*.less";
declare module "*.css";
declare module "*.png" {
  const src: string;
  export default src;
}
declare module "*.jpg" {
  const src: string;
  export default src;
}
declare module "*.svg" {
  const src: string;
  export default src;
}

// Values injected at build time by webpack's DefinePlugin.
declare namespace NodeJS {
  interface ProcessEnv {
    API_URL: string;
    API_URL_UPLOAD: string;
    PROD: boolean | string;
  }
}
