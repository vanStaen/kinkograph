import React from "react";
import { observer } from "mobx-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AppstoreOutlined,
  CloseOutlined,
  HeartOutlined,
  SettingOutlined,
  UserOutlined,
} from "@ant-design/icons";

import { pageStore } from "../../store/pageStore";
import type { PersonalSection } from "../../store/pageStore";

import "./PersonalSpace.less";

export type PersonalPageSection = PersonalSection | "profile" | "settings";

interface PersonalHeaderProps {
  /** The section shown, highlighted in the switcher (none: someone else's profile) */
  section: PersonalPageSection | null;
  /** The wordmark in the middle */
  title: string;
  /** Under the wordmark, in gold: a count, a handle */
  subtitle?: React.ReactNode;
  /** Leaves to the gallery */
  onClose: () => void;
  /** The switcher between profile, favorites, collections and settings (not for guests) */
  showNav?: boolean;
}

const SECTIONS: {
  key: PersonalPageSection;
  icon: React.ReactNode;
  label: string;
}[] = [
  { key: "profile", icon: <UserOutlined />, label: "personal.profile" },
  { key: "favorites", icon: <HeartOutlined />, label: "personal.favorites" },
  {
    key: "collections",
    icon: <AppstoreOutlined />,
    label: "personal.collections",
  },
  { key: "settings", icon: <SettingOutlined />, label: "personal.settings" },
];

/**
 * The header shared by the profile, the favorites, the collections and the
 * settings: a switcher between them, the name of the section and a close
 * button.
 */
export const PersonalHeader = observer(
  ({
    section,
    title,
    subtitle,
    onClose,
    showNav = true,
  }: PersonalHeaderProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { pathname } = useLocation();

    const goTo = (target: PersonalPageSection) => {
      if (target === section) return;
      if (target === "profile" || target === "settings") {
        pageStore.openPersonal(null);
        navigate(`/${target}`);
        return;
      }
      // Favorites and collections open over the gallery
      pageStore.openPersonal(target);
      if (pathname.startsWith("/profile") || pathname.startsWith("/settings")) {
        navigate("/");
      }
    };

    return (
      <header className="personalHeader">
        <div className="personalHeader__side">
          {showNav && (
            <nav
              className="personalHeader__nav"
              aria-label={t("personal.navigation")}
            >
              {SECTIONS.map(({ key, icon, label }) => {
                const active = key === section;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`personalHeader__navItem ${
                      active ? "personalHeader__navItem--active" : ""
                    }`}
                    aria-current={active ? "page" : undefined}
                    aria-label={t(label)}
                    title={t(label)}
                    onClick={() => goTo(key)}
                  >
                    {icon}
                    <span className="personalHeader__navLabel">{t(label)}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>
        <div className="personalHeader__heading">
          <div className="personalHeader__wordmark">{title}</div>
          {subtitle && (
            <div className="personalHeader__subtitle">{subtitle}</div>
          )}
        </div>
        <div className="personalHeader__side personalHeader__side--end">
          <button
            type="button"
            className="personal__iconButton"
            onClick={onClose}
            aria-label={t("personal.close")}
            title={t("personal.close")}
          >
            <CloseOutlined />
          </button>
        </div>
      </header>
    );
  },
);
