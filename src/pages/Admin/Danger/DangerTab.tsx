import React from "react";

import { MaintenanceCard } from "./MaintenanceCard";

import "./Danger.less";

/**
 * The actions that affect every user of the app, in cards that turn red
 * once one is clicked (or while its action is on): put the app offline for
 * maintenance.
 */
export const DangerTab: React.FC = () => (
  <div className="danger">
    <header className="danger__intro">
      <h1 className="danger__pageTitle">Danger zone</h1>
      <p className="danger__tagline">
        Actions that affect every user of Kinkograph. Each one asks for a
        confirmation first.
      </p>
    </header>
    <div className="danger__cards">
      <MaintenanceCard />
    </div>
  </div>
);
