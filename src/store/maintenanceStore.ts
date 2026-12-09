import { action, computed, makeObservable, observable } from "mobx";

import { getMaintenance, MaintenanceState } from "./calls/maintenance";

// How often the app asks whether it went offline (or back online)
export const MAINTENANCE_CHECK_INTERVAL_IN_MS = 60000;

export class MaintenanceStore {
  enabled = false;
  message = "";
  since: string | null = null;
  canBypass = false;
  // False until the first answer (or failure): the app waits for it, so it
  // never shows itself for a moment before the maintenance page
  isChecked = false;

  constructor() {
    makeObservable(this, {
      enabled: observable,
      message: observable,
      since: observable,
      canBypass: observable,
      isChecked: observable,
      isOffline: computed,
      setState: action,
      setCanBypass: action,
      setIsChecked: action,
    });
  }

  /** Offline for the current user: the maintenance page is shown */
  get isOffline(): boolean {
    return this.enabled && !this.canBypass;
  }

  setState = (state: MaintenanceState) => {
    this.enabled = state.enabled;
    this.message = state.message;
    this.since = state.since;
  };

  setCanBypass = (canBypass: boolean) => {
    this.canBypass = canBypass;
  };

  setIsChecked = (isChecked: boolean) => {
    this.isChecked = isChecked;
  };

  check = async () => {
    try {
      const status = await getMaintenance();
      this.setState(status);
      this.setCanBypass(status.canBypass === true);
    } catch {
      // Unknown: keep the last known state (online at first)
    } finally {
      this.setIsChecked(true);
    }
  };
}

export const maintenanceStore = new MaintenanceStore();
