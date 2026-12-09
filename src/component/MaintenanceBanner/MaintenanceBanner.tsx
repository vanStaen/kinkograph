import React from "react";
import { observer } from "mobx-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { WarningOutlined } from "@ant-design/icons";

import { maintenanceStore } from "../../store/maintenanceStore";

import "./MaintenanceBanner.less";

/**
 * Reminds an admin, on every page, that the app is offline for everybody
 * else, with a link to the Danger tab of the admin page.
 */
export const MaintenanceBanner: React.FC = observer(() => {
  const { t } = useTranslation();
  if (!maintenanceStore.enabled || !maintenanceStore.canBypass) return null;
  return (
    <div className="maintenanceBanner" role="status">
      <WarningOutlined className="maintenanceBanner__icon" />
      <span>{t("maintenance.adminBanner")}</span>
      <Link to="/admin?page=danger" className="maintenanceBanner__link">
        {t("maintenance.adminBannerLink")}
      </Link>
    </div>
  );
});
