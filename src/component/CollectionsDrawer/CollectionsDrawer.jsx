import React, { useEffect } from "react";
import { observer } from "mobx-react";
import { Drawer } from "antd";

import { pageStore } from "../../store/pageStore";
import { collectionStore } from "../../store/collectionStore";

import "./CollectionsDrawer.css";

export const CollectionsDrawer = observer(() => {
  useEffect(() => {
    collectionStore.fetchCollections();
  }, []);

  return (
    <Drawer
      title={
        <span className="CollectionsDrawer__Title">
          Your {collectionStore.collections.length} collection
          {collectionStore.collections.length > 1 && "s"}
        </span>
      }
      placement="left"
      closable={true}
      onClose={() => pageStore.setShowCollections(false)}
      visible={pageStore.showCollections}
      width="100%"
    >
      {collectionStore.loading ? (
        <div> Loading... </div>
      ) : (
        collectionStore.collections.map((collection) =>
          <div className={'CollectionsDrawer__collectionContainer'}>
            <div className={'CollectionsDrawer__collectionTitle'}>
              <div className={'CollectionsDrawer__collectionTitleLeft'}>{collection.title}</div>
              <div className={'CollectionsDrawer__collectionTitleRight'}>delete</div>
            </div>
          </div>
        )
      )}
    </Drawer>
  );
});
