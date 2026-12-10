import React from "react";
import { act, render } from "@testing-library/react";

import {
  BLUR_ALL_CLASS,
  BlurAllPictures,
} from "../../component/BlurAllPictures/BlurAllPictures";
import { settingsStore } from "../../store/settingsStore";

beforeEach(() => {
  localStorage.clear();
  settingsStore.loadBrowserValues();
  document.documentElement.classList.remove(BLUR_ALL_CLASS);
});

describe("BlurAllPictures", () => {
  it("blurs the pictures when asked, in this browser", async () => {
    render(<BlurAllPictures />);
    expect(document.documentElement).not.toHaveClass(BLUR_ALL_CLASS);
    await act(() => settingsStore.set("blurUntilHover", true));
    expect(document.documentElement).toHaveClass(BLUR_ALL_CLASS);
    expect(localStorage.getItem("kg.setting.blurUntilHover")).toBe("true");
    await act(() => settingsStore.set("blurUntilHover", false));
    expect(document.documentElement).not.toHaveClass(BLUR_ALL_CLASS);
  });
});
