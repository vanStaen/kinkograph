import { action, makeObservable, observable } from "mobx";

// The lock of the discretion settings: after some time without activity
// (the "Lock after" setting), the app is hidden until the PIN is entered.
// Everything is kept in this browser only: the PIN as a hash, and whether
// the app is locked (so that reloading the page does not unlock it).

const PIN_KEY = "kg.pinHash";
const LOCKED_KEY = "kg.locked";
const LAST_ACTIVITY_KEY = "kg.lastActivity";

export const AUTO_LOCK_DELAYS_MS: Record<string, number> = {
  "5min": 5 * 60 * 1000,
  "15min": 15 * 60 * 1000,
  "1h": 60 * 60 * 1000,
};

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string | null) => {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Storage disabled: lasts for this visit
  }
};

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

/** The PIN as it is kept: never in clear */
export const hashPin = async (pin: string): Promise<string> => {
  const text = `kinkograph:${pin}`;
  const subtle = globalThis.crypto?.subtle;
  if (subtle && typeof TextEncoder !== "undefined") {
    return toHex(
      await subtle.digest("SHA-256", new TextEncoder().encode(text)),
    );
  }
  // Without WebCrypto (old browser, tests): a plain string hash
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  }
  return `djb2:${(hash >>> 0).toString(16)}`;
};

export class DiscretionStore {
  isLocked = read(LOCKED_KEY) === "true";
  hasPin = read(PIN_KEY) !== null;

  constructor() {
    makeObservable(this, {
      isLocked: observable,
      hasPin: observable,
      lock: action,
      setUnlocked: action,
      setPinSaved: action,
    });
  }

  lock = () => {
    if (!this.hasPin) return;
    this.isLocked = true;
    write(LOCKED_KEY, "true");
  };

  setUnlocked = () => {
    this.isLocked = false;
    write(LOCKED_KEY, null);
    this.recordActivity();
  };

  setPinSaved = (hasPin: boolean) => {
    this.hasPin = hasPin;
  };

  /** Unlocks when the PIN is right. Resolves with whether it was */
  unlock = async (pin: string): Promise<boolean> => {
    const saved = read(PIN_KEY);
    if (saved !== null && (await hashPin(pin)) === saved) {
      this.setUnlocked();
      return true;
    }
    return false;
  };

  setPin = async (pin: string) => {
    write(PIN_KEY, await hashPin(pin));
    this.setPinSaved(true);
    this.recordActivity();
  };

  /** No PIN, no lock (when "Lock after" is set back to never) */
  removePin = () => {
    write(PIN_KEY, null);
    this.setPinSaved(false);
    this.setUnlocked();
  };

  /** Now is the last activity (kept, so that a closed tab locks too) */
  recordActivity = (now = Date.now()) => {
    write(LAST_ACTIVITY_KEY, String(now));
  };

  lastActivity = (): number | null => {
    const value = Number(read(LAST_ACTIVITY_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  };

  /** Locks when there was no activity for `delay` (ms) */
  lockIfIdle = (delay: number, now = Date.now()) => {
    const last = this.lastActivity();
    if (this.hasPin && !this.isLocked && last !== null && now - last >= delay) {
      this.lock();
    }
  };
}

export const discretionStore = new DiscretionStore();
