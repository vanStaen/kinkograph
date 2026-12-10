import { action, makeObservable, observable } from "mobx";

import { getUserInfo } from "./calls/getUserInfo";
import { favoriteStore } from "./favoriteStore";
import { collectionStore } from "./collectionStore";
import { themeStore } from "./themeStore";
import { patchUser } from "./calls/patchUser";

/** Settings of the user, saved as JSON in `profilSettings` */
export interface ProfilSettings {
  theme?: string;
  [key: string]: unknown;
}

/** Which emails the user wants, saved as JSON in `emailSettings` */
export type EmailSettings = Record<string, unknown>;

const parseSettings = (value: unknown): Record<string, unknown> => {
  if (value && typeof value === "object") {
    return value as ProfilSettings;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
};

export class UserStore {
  isLoading = true;
  email = null;
  firstname = null;
  lastname = null;
  username = null;
  usernameChanges = 0; // username_changes
  isAdmin = false;
  avatar = null;
  language = null;
  lastLogin = null; // last_login
  numberOfPicAtLastLogin = null; // nb_picture_at_last_login
  profilSettings: ProfilSettings = {};
  emailSettings: EmailSettings = {};

  constructor() {
    makeObservable(this, {
      fetchUserData: action,
      isLoading: observable,
      setIsLoading: action,
      email: observable,
      setEmail: action,
      firstname: observable,
      setFirstname: action,
      lastname: observable,
      setLastname: action,
      username: observable,
      setUsername: action,
      usernameChanges: observable,
      setUsernameChanges: action,
      language: observable,
      setLanguage: action,
      lastLogin: observable,
      setLastLogin: action,
      numberOfPicAtLastLogin: observable,
      setNumberOfPicAtLastLogin: action,
      isAdmin: observable,
      avatar: observable,
      setAvatar: action,
      setIsAdmin: action,
      profilSettings: observable,
      setProfilSettings: action,
      emailSettings: observable,
      setEmailSettings: action,
    });
  }

  setEmail = (email) => {
    this.email = email;
  };

  setFirstname = (firstname) => {
    this.firstname = firstname;
  };

  setLastname = (lastname) => {
    this.lastname = lastname;
  };

  setUsername = (username) => {
    this.username = username;
  };

  setUsernameChanges = (usernameChanges: number) => {
    this.usernameChanges = usernameChanges;
  };

  setLanguage = (language) => {
    this.language = language;
  };

  setAvatar = (avatar) => {
    this.avatar = avatar;
  };

  setIsAdmin = (isAdmin) => {
    this.isAdmin = isAdmin;
  };

  setIsLoading = (isLoading) => {
    this.isLoading = isLoading;
  };

  setLastLogin = (lastLogin) => {
    this.lastLogin = lastLogin;
  };

  setNumberOfPicAtLastLogin = (numberOfPicAtLastLogin) => {
    this.numberOfPicAtLastLogin = numberOfPicAtLastLogin;
  };

  setProfilSettings = (profilSettings: ProfilSettings) => {
    this.profilSettings = profilSettings;
  };

  setEmailSettings = (emailSettings: EmailSettings) => {
    this.emailSettings = emailSettings;
  };

  /**
   * Saves some settings of the user (merged into the ones already saved).
   * Rejects when the server could not save them: the settings are then
   * put back as they were.
   */
  updateProfilSettings = async (settings: ProfilSettings) => {
    const previous = this.profilSettings;
    const profilSettings = { ...previous, ...settings };
    this.setProfilSettings(profilSettings);
    try {
      await patchUser({ profilSettings: JSON.stringify(profilSettings) });
    } catch (err) {
      this.setProfilSettings(previous);
      throw err;
    }
  };

  /** Like updateProfilSettings, for the emails the user wants */
  updateEmailSettings = async (settings: EmailSettings) => {
    const previous = this.emailSettings;
    const emailSettings = { ...previous, ...settings };
    this.setEmailSettings(emailSettings);
    try {
      await patchUser({ emailSettings: JSON.stringify(emailSettings) });
    } catch (err) {
      this.setEmailSettings(previous);
      throw err;
    }
  };

  /** Saves the language of the user (used on every device) */
  updateLanguage = async (language: string) => {
    const previous = this.language;
    this.setLanguage(language);
    try {
      await patchUser({ language });
    } catch (err) {
      this.setLanguage(previous);
      throw err;
    }
  };

  fetchUserData = async () => {
    let userData;
    try {
      userData = await getUserInfo();
    } catch {
      // Not logged in (or as guest): there is no user data to load.
      this.setIsLoading(false);
      return;
    }
    if (userData) {
      // console.log("userData", userData);
      userStore.setEmail(userData.email);
      userStore.setFirstname(userData.firstname);
      userStore.setLastname(userData.lastname);
      userStore.setUsername(userData.username);
      userStore.setUsernameChanges(userData.username_changes ?? 0);
      userStore.setLastLogin(userData.last_login);
      userStore.setLanguage(userData.language ?? null);
      // A URL to show (signed by the server for an uploaded avatar)
      userStore.setAvatar(userData.avatarUrl ?? null);
      const profilSettings: ProfilSettings = parseSettings(
        userData.profilSettings,
      );
      userStore.setProfilSettings(profilSettings);
      userStore.setEmailSettings(parseSettings(userData.emailSettings));
      // The theme follows the user from one device to the other
      themeStore.setThemeMode(profilSettings.theme);
      if (userData.favorites) {
        favoriteStore.setFavoritesId(userData.favorites);
      }
      if (userData.is_admin) {
        userStore.setIsAdmin(userData.is_admin);
      }
      collectionStore.fetchCollections();
      this.setIsLoading(false);
    }
  };
}

export const userStore = new UserStore();
