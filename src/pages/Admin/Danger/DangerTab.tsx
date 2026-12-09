import React from "react";

import { MaintenanceCard } from "./MaintenanceCard";
import { DeleteArchivedCard } from "./DeleteArchivedCard";
import { DatabaseBackupCard } from "./DatabaseBackupCard";

import "./Danger.less";

interface DangerTabProps {
  /** Called once accounts were deleted (the users list is then stale) */
  onUsersDeleted?: () => void;
}

/**
 * The actions that affect every user of the app, in cards that turn red
 * once one is clicked (or while its action is on): put the app offline for
 * maintenance; delete the accounts archived for a long time; back up,
 * restore and delete backups of the database.
 */
export const DangerTab: React.FC<DangerTabProps> = ({ onUsersDeleted }) => (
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
      <DeleteArchivedCard onDeleted={onUsersDeleted} />
      <DatabaseBackupCard />
    </div>
  </div>
);
