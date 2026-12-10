import React from "react";
import { observer } from "mobx-react";
import { Drawer } from "antd";

import { pageStore } from "../../store/pageStore";
import { CollectionsPanel } from "../CollectionsDrawer/CollectionsDrawer";
import { FavoritesPanel } from "../Favorites/FavoritesPanel";

import "./PersonalSpace.less";

/**
 * The favorites and the collections, over the gallery. One drawer for both,
 * so that switching between them doesn't slide a new one in.
 */
export const PersonalDrawer = observer(() => {
  const section = pageStore.personalSection;

  return (
    <Drawer
      placement="left"
      closable={false}
      title={null}
      onClose={() => pageStore.openPersonal(null)}
      open={section !== null}
      width="100%"
      rootClassName="personalDrawer"
    >
      {section === "favorites" && <FavoritesPanel />}
      {section === "collections" && <CollectionsPanel />}
    </Drawer>
  );
});
