import React, { useState, useEffect, useCallback, Fragment } from "react";
import { LoadingOutlined } from "@ant-design/icons";

import { getUsers } from "./getUsers";
import { UserInfos } from "./UserInfos/UserInfos";
import { GalleryOverlaySimple } from "../../../component/GalleryOverlay/GalleryOverlaySimple";

import "./UserAdmin.less";

export const UserAdmin = () => {
  const [isLoading, setisLoading] = useState(true);
  const [allUsers, setAllUsers] = useState([]);
  const [showSingleGallery, setShowSingleGallery] = useState(false);
  const [singlePicKey, setSinglePicKey] = useState(null);

  const fetchAllUser = useCallback(async () => {
    const allUsers = await getUsers();
    setAllUsers(allUsers);
    setisLoading(false);
  }, []);

  useEffect(() => {
    fetchAllUser();
  }, [fetchAllUser]);

  return (
    <Fragment>
      {showSingleGallery && (
        <GalleryOverlaySimple
          picKey={singlePicKey}
          setShowSingleGallery={setShowSingleGallery}
        />
      )}
      {isLoading ? (
        <div className="App__flex">
          <LoadingOutlined className="Gallery__spinner" />
          <div className="gallery__spinnerText">loading</div>
        </div>
      ) : (
        <div className="userAdmin__main">
          <div className="admin__sectionHeader">
            <h2 className="admin__sectionTitle">Users</h2>
            <span className="admin__sectionSubtitle">
              {allUsers.length} users &middot; click a user to see their
              favorites
            </span>
          </div>
          <div className="userAdmin__list">
            {allUsers.map((user) => {
              return (
                <UserInfos
                  user={user}
                  key={user.id}
                  setSinglePicKey={setSinglePicKey}
                  setShowSingleGallery={setShowSingleGallery}
                />
              );
            })}
          </div>
        </div>
      )}
    </Fragment>
  );
};
