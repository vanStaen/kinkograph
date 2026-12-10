import React, {
  useRef,
  useEffect,
  useCallback,
  Fragment,
  useState,
} from "react";
import { LoadingOutlined } from "@ant-design/icons";
import { FloatButton } from "antd";
import { observer } from "mobx-react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { pictureStore } from "../../store/pictureStore";
import { settingsStore } from "../../store/settingsStore";
import { pageStore } from "../../store/pageStore";
import { PictureThumb } from "../../component/PictureThumb/PictureThumb";
import { GalleryOverlay } from "../../component/GalleryOverlay/GalleryOverlay";
import { GalleryHeader } from "./GalleryHeader/GalleryHeader";
import { GalleryFooter } from "./GalleryFooter/GalleryFooter";
import { FavoritesDrawer } from "../../component/FavoritesDrawer/FavoritesDrawer";
import { CollectionsDrawer } from "../../component/CollectionsDrawer/CollectionsDrawer";
import { capitalizeFirstLetter } from "../../helpers/capitalizeFirstLetter";
import { authStore } from "../../store/authStore";
import { getGiveGuestAccess } from "../../store/calls/getGiveGuestAccess";
import { getCollectionByUuid } from "../../store/calls/getCollectionByUuid";
import { getPicturesFromId } from "../../store/calls/getPicturesFromId";
import { ErrorState } from "../../component/ErrorState/ErrorState";
import { NotFound } from "../NotFound/NotFound";
import { getErrorKind } from "../../helpers/errors";
import { getTotalPictures } from "../../store/calls/getPictures";

import "./Gallery.less";

export const Gallery = observer(() => {
  const throttling = useRef(false);
  const { tagInUrl, collectionUuId } = useParams();
  const [picturesCollection, setPictureCollection] = useState([]);
  const [collectionName, setCollectionName] = useState(null);
  const [collectionError, setCollectionError] = useState<unknown>(null);
  // The tag of the url, when no picture has it
  const [missingTag, setMissingTag] = useState<string | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    if (pictureStore.galleryNeedsRefresh && !collectionUuId) {
      pictureStore.fetchPictures();
      pictureStore.setGalleryNeedsRefresh(false);
    }
  }, [pictureStore.galleryNeedsRefresh]);

  useEffect(() => {
    document.addEventListener("keydown", keyDownHandler);
    document.addEventListener("scroll", scrollHandler);
    window.addEventListener("resize", resizeHandler);
    return () => {
      document.removeEventListener("keydown", keyDownHandler);
      document.removeEventListener("scroll", scrollHandler);
      window.removeEventListener("resize", resizeHandler);
    };
  }, []);

  const scrollHandler = () => {
    if (
      window.innerHeight + window.scrollY >=
      document.body.scrollHeight * 0.9
    ) {
      setTimeout(() => {
        pictureStore.nextPageLazyLoader();
      }, 500);
    }
  };

  const resizeHandler = () => {
    const galleryHeight = document?.getElementById("gallery-main");
    if (galleryHeight) {
      if (galleryHeight.offsetHeight < window.innerHeight) {
        pictureStore.nextPageLazyLoader();
      }
    }
  };

  const scroll = useCallback((direction) => {
    const eightyPerCentOfHeight = window.innerHeight * 0.8;
    const scrollPositionY = window.scrollY;
    let scrollToPositionY;
    if (direction === "down") {
      scrollToPositionY = scrollPositionY + eightyPerCentOfHeight;
    } else if (direction === "up") {
      scrollToPositionY = Math.max(scrollPositionY - eightyPerCentOfHeight, 0);
    }
    window.scroll({
      top: scrollToPositionY,
      left: 0,
      behavior: "smooth",
    });
  }, []);

  const keyDownHandler = useCallback(
    (event) => {
      const keyPressed = event.key.toLowerCase();
      if (
        keyPressed === "arrowright" ||
        keyPressed === "arrowleft" ||
        keyPressed === "arrowdown" ||
        keyPressed === "arrowup"
      ) {
        // The search field uses the arrows itself (caret, suggestions)
        if (pictureStore.isTagInputActive) return;
        event.preventDefault();
        if (!pictureStore.showOverlay) {
          if (throttling.current === false) {
            throttling.current = true;
            if (keyPressed === "arrowdown") {
              scroll("down");
            } else if (keyPressed === "arrowup") {
              scroll("up");
            }
            setTimeout(() => {
              throttling.current = false;
            }, 100);
          }
        }
      }
    },
    [scroll],
  );

  useEffect(() => {
    resizeHandler();
  });

  const giveGuestAccess = async () => {
    await getGiveGuestAccess();
    authStore.setIsGuest(true);
    authStore.setHasAccess(true);
  };

  const fetchCollectionByUuid = async (uuid) => {
    pictureStore.setIsGalleryLoading(true);
    try {
      const collection = await getCollectionByUuid(uuid);
      const fetchedPictures = await getPicturesFromId(collection.pictures);
      setPictureCollection(fetchedPictures);
      setCollectionName(collection.title);
      pictureStore.setAllPictures(fetchedPictures);
      setCollectionError(null);
    } catch (err) {
      console.error(err);
      setCollectionError(err);
    }
    pictureStore.setIsGalleryLoading(false);
  };

  // What went wrong when loading the pictures of the page, if anything
  const loadError = collectionUuId ? collectionError : pictureStore.loadError;
  const retryLoad = () =>
    collectionUuId
      ? fetchCollectionByUuid(collectionUuId)
      : pictureStore.retryFetchPictures();

  // A tag no picture has is a page that doesn't exist
  useEffect(() => {
    setMissingTag(null);
    if (!tagInUrl) return;
    const tag = capitalizeFirstLetter(tagInUrl);
    let cancelled = false;
    getTotalPictures([tag])
      .then((total) => {
        if (!cancelled && total === 0) setMissingTag(tag);
      })
      // The gallery shows what went wrong, if the pictures fail to load too
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [tagInUrl]);

  useEffect(() => {
    if (tagInUrl) {
      pictureStore.setFilter([capitalizeFirstLetter(tagInUrl)]);
    } else if (collectionUuId) {
      fetchCollectionByUuid(collectionUuId);
    }
    if (tagInUrl || collectionUuId) {
      if (!authStore.hasAccess && !authStore.loading) {
        console.log("authStore.hasAccess", authStore.hasAccess);
        giveGuestAccess();
      }
    }
  }, [tagInUrl, collectionUuId, authStore.loading]);

  // The thumbnail size chosen in the settings
  const galleryClassName = `gallery__main gallery__main--${settingsStore.value<string>("density")}`;

  if (missingTag) {
    return <NotFound message={t("notFound.tag", { tag: missingTag })} />;
  }
  if (collectionUuId && getErrorKind(collectionError) === "notFound") {
    return <NotFound message={t("notFound.collection")} />;
  }

  return (
    <div className="gallery" id="gallery">
      <GalleryHeader
        tagInUrl={tagInUrl}
        subTitle={collectionName}
        hideFilter={!!collectionName}
      />
      {pageStore.showFavorite && <FavoritesDrawer />}
      {pageStore.showCollections && <CollectionsDrawer />}
      {pictureStore.isGalleryLoading ? (
        <div className="App__flex">
          <LoadingOutlined className="Gallery__spinner" />
          <div className="gallery__spinnerText">loading</div>
        </div>
      ) : loadError ? (
        <ErrorState error={loadError} onRetry={retryLoad} />
      ) : (
        <Fragment>
          {pictureStore.showOverlay && <GalleryOverlay />}
          {picturesCollection.length ? (
            <div className={galleryClassName} id="gallery-main">
              {picturesCollection.map((picture, index) => {
                return (
                  <div className="gallery__picture" key={index}>
                    <PictureThumb picture={picture} key={picture.id} />
                  </div>
                );
              })}
            </div>
          ) : (
            <div>
              <div className={galleryClassName} id="gallery-main">
                {pictureStore.allPictures.map((picture, index) => {
                  return (
                    <div className="gallery__picture" key={index}>
                      <PictureThumb picture={picture} key={picture.id} />
                    </div>
                  );
                })}
              </div>
              <GalleryFooter />
            </div>
          )}

          <FloatButton.BackTop />
        </Fragment>
      )}
    </div>
  );
});
