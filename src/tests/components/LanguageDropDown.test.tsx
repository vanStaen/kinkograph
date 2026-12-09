import "../mocks/matchMedia";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useTranslation } from "react-i18next";

import i18n from "../../lib/i18n";
import { LanguageDropDown } from "../../component/LanguageDropDown/LanguageDropDown";

// A text of the page, translated with the language picked
const Title = () => {
  const { t } = useTranslation();
  return <h1>{t("login.welcomeBack")}</h1>;
};

describe("LanguageDropDown", () => {
  beforeEach(async () => {
    await act(async () => {
      await i18n.changeLanguage("en-US");
    });
  });

  it("changes the language of the page", async () => {
    render(
      <>
        <LanguageDropDown />
        <Title />
      </>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Welcome back");
    fireEvent.click(screen.getByText("EN"));
    await act(async () => {
      fireEvent.click(await screen.findByText("DE"));
    });
    expect(i18n.language).toBe("de-DE");
    expect(screen.getByRole("heading")).toHaveTextContent("Willkommen zurück");
  });

  it("shows the language set elsewhere, in capitals", async () => {
    render(<LanguageDropDown />);
    await act(async () => {
      await i18n.changeLanguage("fr");
    });
    expect(screen.getByText("FR")).toBeInTheDocument();
  });
});
