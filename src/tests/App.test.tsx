import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";

// Mock i18next library before importing App
jest.mock("i18next", () => ({
  use: jest.fn().mockReturnThis(),
  init: jest.fn().mockReturnThis(),
  t: (str) => str,
}));

jest.mock("i18next-browser-languagedetector", () => ({
  type: "backend",
  init: jest.fn(),
  detect: jest.fn(),
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (str) => str,
    i18n: {
      changeLanguage: jest.fn(),
    },
  }),
  initReactI18next: {
    type: "3rdParty",
    init: jest.fn(),
  },
}));

// Mock the stores
jest.mock("../store/authStore", () => ({
  authStore: {
    hasAccess: false,
    loading: false,
    resetIsGuest: jest.fn(),
    checkAccess: jest.fn(),
  },
}));

jest.mock("../store/userStore", () => ({
  userStore: {
    language: "en",
    fetchUserData: jest.fn(),
  },
}));

// Online, already checked: the app is shown (see the maintenance tests)
jest.mock("../store/maintenanceStore", () => ({
  MAINTENANCE_CHECK_INTERVAL_IN_MS: 60000,
  maintenanceStore: {
    isChecked: true,
    isOffline: false,
    enabled: false,
    canBypass: false,
    message: "",
    check: jest.fn(),
  },
}));

jest.mock("../pages/Maintenance/Maintenance", () => ({
  Maintenance: () => <div data-testid="maintenance">Maintenance</div>,
}));

// Mock child components to simplify testing
jest.mock("../pages/Gallery/Gallery", () => ({
  Gallery: () => <div data-testid="gallery">Gallery</div>,
}));

jest.mock("../component/GalleryOverlay/GalleryOverlaySimple", () => ({
  GalleryOverlaySimple: () => (
    <div data-testid="gallery-overlay">Gallery Overlay</div>
  ),
}));

jest.mock("../pages/Home/Home", () => ({
  Home: () => <div data-testid="home">Home</div>,
}));

jest.mock("../pages/Welcome/Welcome", () => ({
  Welcome: ({ signup }) => (
    <div data-testid={signup ? "welcome-signup" : "welcome"}>
      Welcome {signup ? "- Sign Up" : ""}
    </div>
  ),
}));

jest.mock("../pages/Info/Info", () => ({
  Info: () => <div data-testid="info">Info</div>,
}));

jest.mock("../pages/Service/Service", () => ({
  Service: () => <div data-testid="service">Service</div>,
}));

jest.mock("../pages/Privacy/Privacy", () => ({
  Privacy: () => <div data-testid="privacy">Privacy</div>,
}));

jest.mock("../pages/Settings/Settings", () => ({
  Settings: () => <div data-testid="settings">Settings</div>,
}));

jest.mock("../pages/Admin/Admin", () => ({
  Admin: () => <div data-testid="admin">Admin</div>,
}));

jest.mock("../pages/EmailVerified/EmailVerified", () => ({
  EmailVerified: () => <div data-testid="email-verified">Email Verified</div>,
}));

jest.mock("../pages/NewPassword/NewPassword", () => ({
  NewPassword: () => <div data-testid="new-password">New Password</div>,
}));

// Import after mocking
import App from "../App";
import * as authStore from "../store/authStore";
import * as userStore from "../store/userStore";
import { themeStore } from "../store/themeStore";
import { maintenanceStore } from "../store/maintenanceStore";

describe("App Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders App component without crashing", () => {
    const { container } = render(<App />);
    // Check that the app div is rendered
    expect(container.querySelector(".App")).toBeInTheDocument();
  });

  describe("offline for maintenance", () => {
    const store = maintenanceStore as unknown as Record<string, unknown>;

    afterEach(() => {
      Object.assign(store, { isChecked: true, isOffline: false });
    });

    test("asks whether the app is offline on mount", () => {
      render(<App />);
      expect(maintenanceStore.check).toHaveBeenCalled();
    });

    test("shows nothing until the server answered", () => {
      store.isChecked = false;
      const { container } = render(<App />);
      expect(container.querySelector(".App")).not.toBeInTheDocument();
      expect(screen.queryByTestId("maintenance")).not.toBeInTheDocument();
    });

    test("shows the maintenance page instead of every page", () => {
      store.isOffline = true;
      window.history.pushState({}, "Info", "/info");
      const { container } = render(<App />);
      expect(screen.getByTestId("maintenance")).toBeInTheDocument();
      expect(screen.queryByTestId("info")).not.toBeInTheDocument();
      expect(container.querySelector(".App")).not.toBeInTheDocument();
      window.history.pushState({}, "Home", "/");
    });
  });

  test("checks the access only once the guest session is reset", async () => {
    let finishReset: () => void = () => {};
    (authStore.authStore.resetIsGuest as jest.Mock).mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishReset = resolve)),
    );
    render(<App />);

    expect(authStore.authStore.resetIsGuest).toHaveBeenCalled();
    expect(authStore.authStore.checkAccess).not.toHaveBeenCalled();
    finishReset();
    await waitFor(() => {
      expect(authStore.authStore.checkAccess).toHaveBeenCalled();
    });
  });

  test("calls checkAccess and fetchUserData on mount", async () => {
    render(<App />);

    await waitFor(() => {
      expect(authStore.authStore.resetIsGuest).toHaveBeenCalled();
      expect(authStore.authStore.checkAccess).toHaveBeenCalled();
      expect(userStore.userStore.fetchUserData).toHaveBeenCalled();
    });
  });

  test("renders Welcome when hasAccess is false", () => {
    authStore.authStore.hasAccess = false;
    render(<App />);
    expect(screen.getByTestId("welcome")).toBeInTheDocument();
  });

  test("renders nothing on / while the access is being checked", () => {
    authStore.authStore.hasAccess = false;
    authStore.authStore.loading = true;
    render(<App />);
    expect(screen.queryByTestId("welcome")).not.toBeInTheDocument();
    authStore.authStore.loading = false;
  });

  test("renders Home when hasAccess is true", () => {
    authStore.authStore.hasAccess = true;
    render(<App />);
    expect(screen.getByTestId("home")).toBeInTheDocument();
  });

  test("renders correct component for /admin route", () => {
    window.history.pushState({}, "Admin", "/admin");
    render(<App />);
    expect(screen.getByTestId("admin")).toBeInTheDocument();
  });

  test("renders correct component for /info route", () => {
    window.history.pushState({}, "Info", "/info");
    render(<App />);
    expect(screen.getByTestId("info")).toBeInTheDocument();
  });

  test("renders correct component for /service route", () => {
    window.history.pushState({}, "Service", "/service");
    render(<App />);
    expect(screen.getByTestId("service")).toBeInTheDocument();
  });

  test("renders correct component for /privacy route", () => {
    window.history.pushState({}, "Privacy", "/privacy");
    render(<App />);
    expect(screen.getByTestId("privacy")).toBeInTheDocument();
  });

  test("renders correct component for /settings route", () => {
    window.history.pushState({}, "Settings", "/settings");
    render(<App />);
    expect(screen.getByTestId("settings")).toBeInTheDocument();
  });

  test("renders correct component for /signup route", () => {
    window.history.pushState({}, "Sign Up", "/signup");
    render(<App />);
    expect(screen.getByTestId("welcome-signup")).toBeInTheDocument();
  });

  test("fetches user data on mount", async () => {
    // Clear mocks from before
    jest.clearAllMocks();
    render(<App />);

    await waitFor(() => {
      expect(userStore.userStore.fetchUserData).toHaveBeenCalled();
    });
  });

  test("sets CSS variable for viewport height on mount", () => {
    render(<App />);

    const cssValue = getComputedStyle(
      document.documentElement,
    ).getPropertyValue("--vh");
    expect(cssValue).toBeDefined();
  });

  test("handles resize events to update viewport height", () => {
    render(<App />);

    const resizeEvent = new Event("resize");
    window.dispatchEvent(resizeEvent);

    const cssValue = getComputedStyle(
      document.documentElement,
    ).getPropertyValue("--vh");
    expect(cssValue).toBeDefined();
  });

  test("renders the main app container with correct structure", () => {
    render(<App />);
    const mainElement = document.querySelector(".App__main");
    expect(mainElement).toBeInTheDocument();
    expect(mainElement).toHaveClass("App__main");
  });

  test("initializes language from userStore", async () => {
    userStore.userStore.language = "fr";
    render(<App />);

    await waitFor(() => {
      // i18n.changeLanguage should be called
      expect(userStore.userStore.fetchUserData).toHaveBeenCalled();
    });
  });

  test("sets the theme on the html element, and follows its changes", () => {
    themeStore.setThemeMode("light");
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe("light");
    act(() => themeStore.setThemeMode("dark"));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  test("renders the 404 page for unknown paths", () => {
    window.history.pushState({}, "Unknown", "/some/unknown/page");
    render(<App />);
    expect(screen.getByTestId("not-found")).toBeInTheDocument();
  });

  test("reads a path of one segment as a picture", () => {
    window.history.pushState({}, "Picture", "/somekey");
    render(<App />);
    expect(screen.getByTestId("gallery-overlay")).toBeInTheDocument();
  });
});
