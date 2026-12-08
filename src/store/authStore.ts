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

  login = async (email, username, password, remind) => {
    remind = remind === true;
    // Call login endpoint
    let resultLogIn;
    try {
      resultLogIn = await postLogin(email, username, password, remind);
    } catch (err) {
      console.error(err);
      return "Error: Login failed, please try again.";
    }
    if (resultLogIn?.result?.access) {
      this.setHasAccess(true);
      this.setIsGuest(false);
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
      this.setHasAccess(resultCheckAccess.access);
    } catch (err) {
      console.error(err);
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
