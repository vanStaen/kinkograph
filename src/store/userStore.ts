import { action, makeObservable, observable } from "mobx";

import { getUserInfo } from "./calls/getUserInfo";
import { favoriteStore } from "./favoriteStore";
import { collectionStore } from "./collectionStore";

export class UserStore {
  isLoading = true;
  email = null;
  firstname = null;
  lastname = null;
  username = null;
  isAdmin = false;
  avatar = null;
  language = null;
  lastLogin = null; // last_login
  numberOfPicAtLastLogin = null; // nb_picture_at_last_login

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
      userStore.setLastLogin(userData.last_login);
      userStore.setAvatar(userData.avatar);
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
