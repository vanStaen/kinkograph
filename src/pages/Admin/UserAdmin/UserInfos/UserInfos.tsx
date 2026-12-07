import React, { useState, useEffect, useCallback } from "react";
import { Tooltip } from "antd";
import { HistoryOutlined, RightOutlined } from "@ant-design/icons";

import { getPicturesFromId } from "../../../../store/calls/getPicturesFromId";

import "./UserInfos.less";

export const UserInfos = (props) => {
  const [favorites, setFavorites] = useState([]);
  const [showDetail, setShowDetail] = useState(false);

  const fetchFavorites = useCallback(async () => {
    if (props.user.favorites) {
      const allFav = await getPicturesFromId(props.user.favorites);
      setFavorites(allFav);
    }
  }, [props.user.favorites]);

  const clickHandler = () => {
    setShowDetail(!showDetail);
  };

  const pictureClickHandler = (key) => {
    props.setSinglePicKey(key);
    props.setShowSingleGallery(true);
  };

  useEffect(() => {
    fetchFavorites();
  }, [fetchFavorites]);

  const { user } = props;

  return (
    <div
      className={`userInfos__user${showDetail ? " userInfos__user--open" : ""}`}
    >
      <button
        type="button"
        className="userInfos__title"
        onClick={clickHandler}
        aria-expanded={showDetail}
        aria-controls={`userInfos__detail__${user.id}`}
      >
        <RightOutlined className="userInfos__chevron" />
        <span className="userInfos__name">
          {user.firstname.toUpperCase()}
          {user.access_code && (
            <span className="userInfos__accessCode">{user.access_code}</span>
          )}
        </span>
        <span className="userInfos__meta">
          {user.email && <span>{user.email}</span>}
          {user.username && <span>@{user.username}</span>}
        </span>
        <span className="userInfos__favCount">
          {user.favorites ? user.favorites.length : 0} fav
        </span>
        <span className="userInfos__lastOnlineSlot">
          {user.last_login && (
            <Tooltip
              title={`Last login: ${new Date(user.last_login).toLocaleString()}`}
            >
              <HistoryOutlined className="userInfos__lastOnline" />
            </Tooltip>
          )}
        </span>
      </button>
      {showDetail && (
        <div className="userInfos__detail" id={`userInfos__detail__${user.id}`}>
          {favorites.length > 0 ? (
            favorites.map((fav, index) => {
              return (
                <div
                  key={`user${index}`}
                  className="userInfos__pictureContainer"
                >
                  <img
                    className="userInfos__picture"
                    src={fav.url_med}
                    alt={fav.id}
                    key={fav.id}
                    onClick={() => pictureClickHandler(fav.key)}
                  />
                  <div className="userInfos__pictureId">#{fav.id}</div>
                </div>
              );
            })
          ) : (
            <div className="userInfos__empty">No favorites yet</div>
          )}
        </div>
      )}
    </div>
  );
};
