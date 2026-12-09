import { action, makeObservable, observable } from "mobx";

import { fetchDevStatus } from "../pages/Admin/Dev/devApi";

const LOCAL_HOSTNAMES = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Whether the app is a development build (process.env.PROD is set by webpack)
 * opened on this machine. In a production build this is `false` at build
 * time, so the dev mode code is never run there.
 */
export const isLocalDevBuild = (): boolean =>
  !process.env.PROD &&
  typeof window !== "undefined" &&
  LOCAL_HOSTNAMES.includes(window.location.hostname);

/**
 * Development mode: a local development build, talking to a backend that runs
 * the dev login shortcut (`npm run dev:backend`). The backend tells: its
 * GET /dev/status only exists then (404 anywhere else). Enables the "Dev" tab
 * of the admin page, to choose the user to be.
 */
export class DevStore {
  isDevMode = false;

  constructor() {
    makeObservable(this, {
      isDevMode: observable,
      setIsDevMode: action,
    });
  }

  setIsDevMode = (isDevMode: boolean) => {
    this.isDevMode = isDevMode;
  };

  checkDevMode = async () => {
    if (!isLocalDevBuild()) {
      this.setIsDevMode(false);
      return;
    }
    try {
      const status = await fetchDevStatus();
      this.setIsDevMode(status?.devMode === true);
    } catch {
      this.setIsDevMode(false);
    }
  };
}

export const devStore = new DevStore();
