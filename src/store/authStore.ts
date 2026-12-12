import { action, makeObservable, observable } from "mobx";

import { deleteLogout } from "./calls/deleteLogout";
import { deleteGuestAccess } from "./calls/deleteGuestAccess";
import { postLogin } from "./calls/postLogin";
import { getHasAccess } from "./calls/getHasAccess";
import { userStore } from "./userStore";

export class AuthStore {
  isGuest = false;
  hasAccess = false;
  loading = true;
  // The last login reactivated the account the user had archived
  reactivated = false;

  constructor() {
    makeObservable(this, {
      login: action,
      logout: action,
      isGuest: observable,
      setIsGuest: action,
      hasAccess: observable,
      setHasAccess: action,
      loading: observable,
      setLoading: action,
    });
  }

  /**
   * Logs in with an email or a username. Resolves with nothing when it
   * worked, or with the error of the server when the login was refused
   * ("Error: Password is incorrect!", ...). Throws an ApiError when the
   * server could not answer (offline, server error), so the form can say why.
   * `remind` is the "Remember me" checkbox: a 30-day session when true, a
   * browser session otherwise.
   */
  login = async (
    email: string | null,
    username: string | null,
    password: string,
    remind: boolean,
  ): Promise<string | undefined> => {
    remind = remind === true;
    const resultLogIn = await postLogin(email, username, password, remind);
    if (resultLogIn?.result?.access) {
      this.setHasAccess(true);
      this.setIsGuest(false);
      this.reactivated = resultLogIn.result.reactivated === true;
      userStore.setNumberOfPicAtLastLogin(
        resultLogIn.result.nb_picture_at_last_login,
      );
    } else {
      return (
        resultLogIn?.result?.error || "Error: Login failed, please try again."
      );
    }
  };

  logout = async () => {
    // Call logout endpoint
    await deleteLogout();
  };

  checkAccess = async () => {
    try {
      const resultCheckAccess = await getHasAccess();
      // The server says whether the session is a guest's: a guest session
      // still open (e.g. its reset failed) must never pass for a member's
      this.setIsGuest(resultCheckAccess.guest);
      this.setHasAccess(resultCheckAccess.access);
    } catch (err) {
      console.error(err);
      this.setIsGuest(false);
      this.setHasAccess(false);
    }
    this.setLoading(false);
  };

  resetIsGuest = async () => {
    try {
      await deleteGuestAccess();
    } catch (err) {
      console.error(err);
    }
    this.setIsGuest(false);
  };

  setIsGuest = (isGuest) => {
    this.isGuest = isGuest;
  };

  setHasAccess = (hasAccess) => {
    this.hasAccess = hasAccess;
  };

  setLoading = (loading) => {
    this.loading = loading;
  };
}

export const authStore = new AuthStore();
