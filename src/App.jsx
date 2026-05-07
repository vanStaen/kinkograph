import React, { useLayoutEffect, useEffect } from "react";
import { BrowserRouter as Router, Switch, Route } from "react-router-dom";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { Gallery } from "./pages/Gallery/Gallery";
import { GalleryOverlaySimple } from "./component/GalleryOverlay/GalleryOverlaySimple";
import { Home } from "./pages/Home/Home";
import { Info } from "./pages/Info/Info";
import { Service } from "./pages/Service/Service";
import { Privacy } from "./pages/Privacy/Privacy";
import { Settings } from "./pages/Settings/Settings";
import { Admin } from "./pages/Admin/Admin";
import { authStore } from "./store/authStore";
import { userStore } from "./store/userStore";
import { Welcome } from "./pages/Welcome/Welcome";
import { EmailVerified } from "./pages/EmailVerified/EmailVerified";
import { NewPassword } from "./pages/NewPassword/NewPassword";

import "../src/lib/i18n";
import "./App.less";

const defineVariableHeight = () => {
  const vh = window.innerHeight * 0.01;
  document.documentElement.style.setProperty("--vh", `${vh}px`);
};

window.addEventListener("resize", defineVariableHeight);

const App = observer(() => {
  const { i18n } = useTranslation();

  useEffect(() => {
    authStore.resetIsGuest(false);
    authStore.checkAccess();
    userStore.fetchUserData();
  }, []);

  useEffect(() => {
    userStore.fetchUserData();
  }, [authStore.hasAccess]);

  useEffect(() => {
    if (userStore.language === "fr") {
      i18n.changeLanguage("fr-FR");
    } else if (userStore.language === "de") {
      i18n.changeLanguage("de-DE");
    } else {
      i18n.changeLanguage("en-US");
    }
  }, [userStore.language, i18n]);

  useLayoutEffect(() => {
    // Define variable height
    defineVariableHeight();
  }, []);

  return (
    <Router>
      <div className="App">
        <div className="App__main">
          <Switch>
            <Route path="/recoverpwd/:key">
              <NewPassword />
            </Route>
            <Route path="/emailverify/:verifyCode">
              <EmailVerified />
            </Route>
            <Route path="/admin">
              <Admin />
            </Route>
            <Route path="/info">
              <Info />
            </Route>
            <Route path="/service">
              <Service />
            </Route>
            <Route path="/privacy">
              <Privacy />
            </Route>
            <Route path="/settings">
              <Settings />
            </Route>
            <Route path="/signup">
              <Welcome signup={true} />
            </Route>
            <Route path="/tag/:tagInUrl">
              <Gallery />
            </Route>
            <Route path="/collection/:collectionUuId">
              <Gallery />
            </Route>
            <Route path="/:key">
              <GalleryOverlaySimple />
            </Route>
            <Route path="/">
              <div className="App__flex">
                {authStore.hasAccess ? <Home /> : <Welcome />}
              </div>
            </Route>
          </Switch>
        </div>
      </div>
    </Router>
  );
});

export default App;
