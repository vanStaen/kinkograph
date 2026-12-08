import React, { useLayoutEffect, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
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
    authStore.resetIsGuest();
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
          <Routes>
            <Route path="/recoverpwd/:key" element={<NewPassword />} />
            <Route
              path="/emailverify/:verifyCode"
              element={<EmailVerified />}
            />
            <Route path="/admin" element={<Admin />} />
            <Route path="/info" element={<Info />} />
            <Route path="/service" element={<Service />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/signup" element={<Welcome signup={true} />} />
            <Route path="/tag/:tagInUrl" element={<Gallery />} />
            <Route path="/collection/:collectionUuId" element={<Gallery />} />
            <Route path="/:key" element={<GalleryOverlaySimple />} />
            <Route
              path="/"
              element={
                <div className="App__flex">
                  {/* Wait for the access check (and its retries) before
                      showing the login screen to a logged-in user */}
                  {authStore.hasAccess ? (
                    <Home />
                  ) : authStore.loading ? null : (
                    <Welcome />
                  )}
                </div>
              }
            />
          </Routes>
        </div>
      </div>
    </Router>
  );
});

export default App;
