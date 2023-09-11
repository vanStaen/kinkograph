import { action, makeObservable, observable } from "mobx";

export class PageStore {
 
  showMenu = false;

  constructor() {
    makeObservable(this, {
      showMenu: observable,
      setShowMenu: action,
    });
  }

  setShowMenu = async (showMenu) => {
    this.showMenu = showMenu;
  };  
  
}

export const pageStore = new PageStore();
