import React, { useState } from "react";
import { Dropdown } from "antd";
import type { MenuProps } from "antd";
import { DownOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import "./LanguageDropDown.less";

const LANGUAGES = [
  { code: "en", locale: "en-US", label: "EN" },
  { code: "de", locale: "de-DE", label: "DE" },
  { code: "fr", locale: "fr-FR", label: "FR" },
];

export const LanguageDropDown = () => {
  const { i18n } = useTranslation();
  const initLanguage = i18n.language.slice(-2);
  const [language, setLanguage] = useState(
    initLanguage === "US" ? "EN" : initLanguage,
  );

  const items: MenuProps["items"] = LANGUAGES.map(
    ({ code, locale, label }) => ({
      key: code,
      label: <div className="languageDropdown__item">{label}</div>,
      onClick: () => {
        i18n.changeLanguage(locale);
        setLanguage(label);
      },
    }),
  );

  return (
    <div className="languageDropdown">
      <Dropdown menu={{ items }} trigger={["click"]}>
        <a
          className="ant-dropdown-link"
          onClick={(e) => {
            e.preventDefault();
          }}
        >
          {language}
          <DownOutlined />
        </a>
      </Dropdown>
    </div>
  );
};
