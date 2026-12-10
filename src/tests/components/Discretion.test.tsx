import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import {
  BLUR_ALL_CLASS,
  Discretion,
  NEUTRAL_PAGE_URL,
  navigation,
} from "../../component/Discretion/Discretion";
import { settingsStore } from "../../store/settingsStore";
import { discretionStore, hashPin } from "../../store/discretionStore";

const replace = jest
  .spyOn(navigation, "replace")
  .mockImplementation(() => undefined);

beforeEach(() => {
  replace.mockClear();
  localStorage.clear();
  settingsStore.loadBrowserValues();
  discretionStore.setPinSaved(false);
  discretionStore.setUnlocked();
  document.documentElement.classList.remove(BLUR_ALL_CLASS);
});

describe("Discretion", () => {
  it("blurs the pictures when asked", async () => {
    render(<Discretion />);
    expect(document.documentElement).not.toHaveClass(BLUR_ALL_CLASS);
    await act(() => settingsStore.set("blurUntilHover", true));
    expect(document.documentElement).toHaveClass(BLUR_ALL_CLASS);
  });

  it("leaves for a neutral page when Esc is pressed twice", async () => {
    render(<Discretion />);
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.keyDown(document, { key: "Escape" });
    // Off by default
    expect(replace).not.toHaveBeenCalled();
    await act(() => settingsStore.set("panicKey", true));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(replace).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(replace).toHaveBeenCalledWith(NEUTRAL_PAGE_URL);
  });

  it("locks after the time chosen without activity, until the PIN", async () => {
    await discretionStore.setPin("123456");
    await act(() => settingsStore.set("autoLock", "5min"));
    // The last activity was an hour ago (the tab was closed)
    discretionStore.recordActivity(Date.now() - 60 * 60 * 1000);
    render(<Discretion />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(localStorage.getItem("kg.locked")).toBe("true");
    await expect(discretionStore.unlock("000000")).resolves.toBe(false);
    await act(async () => {
      await expect(discretionStore.unlock("123456")).resolves.toBe(true);
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not lock without a PIN", () => {
    settingsStore.setBrowserValue("autoLock", "5min");
    discretionStore.recordActivity(Date.now() - 60 * 60 * 1000);
    render(<Discretion />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("never keeps the PIN in clear", async () => {
    await discretionStore.setPin("123456");
    expect(localStorage.getItem("kg.pinHash")).toBe(await hashPin("123456"));
    expect(localStorage.getItem("kg.pinHash")).not.toContain("123456");
  });
});
