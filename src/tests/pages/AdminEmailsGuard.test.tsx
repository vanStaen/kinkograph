import React, { useEffect as mockUseEffect } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("../../pages/Admin/Dashboard/useAdminStats", () => ({
  useAdminStats: () => ({ stats: null, loading: true, error: null }),
}));
jest.mock("../../pages/Admin/Dashboard/Dashboard", () => ({
  DASHBOARD_VIEWS: ["overview", "stats", "user"],
  Dashboard: () => <div>dashboard tab</div>,
}));
jest.mock("../../pages/Admin/Uploader/Uploader", () => ({
  Uploader: () => <div>uploader tab</div>,
}));
// An Emails tab with unsaved changes
jest.mock("../../pages/Admin/Emails/EmailsTab", () => ({
  EmailsTab: ({ onDirtyChange }: { onDirtyChange: (d: boolean) => void }) => {
    mockUseEffect(() => onDirtyChange(true), [onDirtyChange]);
    return <div>emails tab</div>;
  },
}));

import { Admin } from "../../pages/Admin/Admin";
import { userStore } from "../../store/userStore";

beforeAll(() => {
  // jsdom has no ResizeObserver: antd's auto-sized text area needs one
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia =
    window.matchMedia ||
    ((query: string) =>
      ({
        matches: false,
        media: query,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
        onchange: null,
      }) as MediaQueryList);
});

const openTab = (label: string) =>
  fireEvent.click(screen.getByRole("tab", { name: label }));

it("asks before leaving the Emails tab with unsaved changes", async () => {
  userStore.setIsAdmin(true);
  render(
    <MemoryRouter>
      <Admin />
    </MemoryRouter>,
  );
  openTab("Emails");
  expect(screen.getByText("emails tab")).toBeInTheDocument();

  openTab("Upload");
  expect(screen.getByText("emails tab")).toBeInTheDocument();
  const discard = Array.from(
    document.querySelectorAll<HTMLButtonElement>(".kgConfirm button"),
  ).find((b) => b.textContent === "adminEmails.discard")!;
  fireEvent.click(discard);
  await waitFor(() =>
    expect(screen.getByText("uploader tab")).toBeInTheDocument(),
  );
});
