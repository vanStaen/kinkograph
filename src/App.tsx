import React, { useLayoutEffect, useEffect } from "react";
import {
  BrowserRouter as Router,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { ConfigProvider, theme } from "antd";

import { Gallery } from "./pages/Gallery/Gallery";
import { GalleryOverlaySimple } from "./component/GalleryOverlay/GalleryOverlaySimple";
import { Home } from "./pages/Home/Home";
import { Info } from "./pages/Info/Info";
import { Service } from "./pages/Service/Service";
import { Privacy } from "./pages/Privacy/Privacy";
import { Settings } from "./pages/Settings/Settings";
import { PersonalPage } from "./component/PersonalSpace/PersonalPage";
import { FavoritesPanel } from "./component/Favorites/FavoritesPanel";
import { CollectionsPanel } from "./component/CollectionsDrawer/CollectionsDrawer";
import { Admin } from "./pages/Admin/Admin";
import { PendingPage } from "./pages/Profile/PendingPage";
import { Profile } from "./pages/Profile/Profile";
import { Inbox } from "./pages/Inbox/Inbox";
import { Contact } from "./pages/Contact/Contact";
import { authStore } from "./store/authStore";
import { userStore } from "./store/userStore";
import { themeStore } from "./store/themeStore";
import { devStore } from "./store/devStore";
import { Welcome } from "./pages/Welcome/Welcome";
import { EmailVerified } from "./pages/EmailVerified/EmailVerified";
import { EmailPreferences } from "./pages/EmailPreferences/EmailPreferences";
import { NewPassword } from "./pages/NewPassword/NewPassword";
import { NotFound } from "./pages/NotFound/NotFound";
import { Maintenance } from "./pages/Maintenance/Maintenance";
import { MaintenanceBanner } from "./component/MaintenanceBanner/MaintenanceBanner";
import { Footer } from "./component/Footer/Footer";
import { BlurAllPictures } from "./component/BlurAllPictures/BlurAllPictures";
import { Loader, LoaderRing } from "./component/Loader/Loader";
import { configureNotifications } from "./helpers/toast";
import {
  MAINTENANCE_CHECK_INTERVAL_IN_MS,
  maintenanceStore,
} from "./store/maintenanceStore";

import "../src/lib/i18n";
import "./style/theme.less";
import "./App.less";

// Every notification and toast at the bottom right, above the footer
configureNotifications();

const defineVariableHeight = () => {
  const vh = window.innerHeight * 0.01;
  document.documentElement.style.setProperty("--vh", `${vh}px`);
};

window.addEventListener("resize", defineVariableHeight);

// The languages a user can save in the settings, and their locale
const SAVED_LANGUAGE_LOCALES: Record<string, string> = {
  en: "en-US",
  de: "de-DE",
  fr: "fr-FR",
};

// antd follows the theme: its dark algorithm on the black of the app
const DARK_ANTD_THEME = {
  algorithm: theme.darkAlgorithm,
  token: { colorBgBase: "#000" },
};

const App = observer(() => {
  const { i18n } = useTranslation();
  const isDark = themeStore.isDark;

  // Before paint, so the page never flashes in the other theme
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
  }, [isDark]);

  useEffect(() => {
    // One after the other: every request of a logged in session renews its
    // cookie, so a request sent alongside the guest reset could bring the
    // guest session back once the reset has cleared it.
    const init = async () => {
      await authStore.resetIsGuest();
      await authStore.checkAccess();
      // Development only: whether the backend runs the dev login shortcut
      devStore.checkDevMode();
    };
    init();
  }, []);

  // Once the access is known (not alongside the guest reset, see above)
  const isAuthLoading = authStore.loading;
  useEffect(() => {
    if (isAuthLoading) return;
    userStore.fetchUserData();
  }, [authStore.hasAccess, isAuthLoading]);

  // Offline for maintenance? Asked again once logged in or out (an admin
  // can use the app anyway), and every minute
  const hasAccess = authStore.hasAccess;
  useEffect(() => {
    if (isAuthLoading) return;
    maintenanceStore.check();
    const interval = setInterval(
      maintenanceStore.check,
      MAINTENANCE_CHECK_INTERVAL_IN_MS,
    );
    return () => clearInterval(interval);
  }, [hasAccess, isAuthLoading]);

  // The language saved in the settings of a logged in user. Visitors keep
  // the one of their browser, or the one they picked on the welcome page.
  // Only when the saved language changes: react-i18next hands out a new
  // `i18n` each time the language changes, so depending on it would undo
  // every pick of the language dropdown.
  const savedLanguage = userStore.language;
  useEffect(() => {
    const locale = SAVED_LANGUAGE_LOCALES[savedLanguage];
    if (locale) {
      i18n.changeLanguage(locale);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedLanguage]);

  useLayoutEffect(() => {
    // Define variable height
    defineVariableHeight();
  }, []);

  return (
    <ConfigProvider
      theme={isDark ? DARK_ANTD_THEME : undefined}
      spin={{ indicator: <LoaderRing /> }}
    >
      <BlurAllPictures />
      <Router>
        {/* Nothing until the server told whether the app is offline, so
          the app never shows for a moment before the maintenance page */}
        {!maintenanceStore.isChecked ? (
          <Loader fullscreen />
        ) : maintenanceStore.isOffline ? (
          <Maintenance />
        ) : (
          <div className="App">
            <MaintenanceBanner />
            <div className="App__main">
              <Routes>
                <Route path="/recoverpwd/:key" element={<NewPassword />} />
                <Route
                  path="/emailverify/:verifyCode"
                  element={<EmailVerified />}
                />
                {/* The unsubscribe link of the emails (no login needed) */}
                <Route
                  path="/email-preferences/:token"
                  element={<EmailPreferences />}
                />
                <Route path="/admin" element={<Admin />} />
                <Route path="/info" element={<Info />} />
                <Route path="/service" element={<Service />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/inbox" element={<Inbox />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/settings" element={<Settings />} />
                <Route
                  path="/favorites"
                  element={
                    <PersonalPage>
                      <FavoritesPanel />
                    </PersonalPage>
                  }
                />
                <Route
                  path="/collections"
                  element={
                    <PersonalPage>
                      <CollectionsPanel />
                    </PersonalPage>
                  }
                />
                {/* The previous address of the collections */}
                <Route
                  path="/my-collections"
                  element={<Navigate to="/collections" replace />}
                />
                <Route path="/pending" element={<PendingPage />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/profile/:username" element={<Profile />} />
                <Route path="/signup" element={<Welcome signup={true} />} />
                <Route path="/tag/:tagInUrl" element={<Gallery />} />
                {/* A picture: shows the 404 page when there is none */}
                <Route path="/:key" element={<GalleryOverlaySimple />} />
                <Route
                  path="/"
                  element={
                    <div className="App__flex">
                      {/* Wait for the access check (and its retries) before
                        showing the login screen to a logged-in user */}
                      {authStore.hasAccess ? (
                        <Home />
                      ) : authStore.loading ? (
                        <Loader fullscreen />
                      ) : (
                        <Welcome />
                      )}
                    </div>
                  }
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </div>
            <Footer />
          </div>
        )}
      </Router>
    </ConfigProvider>
  );
});

export default App;
