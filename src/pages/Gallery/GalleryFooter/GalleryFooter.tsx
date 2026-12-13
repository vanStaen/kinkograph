import React from "react";
import { ConfigProvider, Pagination } from "antd";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { pictureStore } from "../../../store/pictureStore";
import { GOLD_THEME } from "../../../style/goldTheme";
import { LoaderRing } from "../../../component/Loader/Loader";

import "./GalleryFooter.less";

const scrollToTop = () =>
  window.scroll({
    top: 0,
    left: 0,
    behavior: "smooth",
  });

/** Page by page (see the setting "galleryMode"): the pages of the gallery */
const GalleryPagination = observer(() => {
  const { t } = useTranslation();
  if (pictureStore.totalPictures <= pictureStore.PAGE_SIZE) {
    return <div className="galleryFooter__nextContainer"></div>;
  }
  return (
    <nav
      className="galleryFooter__nextContainer galleryFooter__pagination"
      aria-label={t("gallery.pagination")}
    >
      <ConfigProvider theme={GOLD_THEME}>
        <Pagination
          current={pictureStore.pageNumber}
          pageSize={pictureStore.PAGE_SIZE}
          total={pictureStore.totalPictures}
          showSizeChanger={false}
          onChange={(page) => {
            scrollToTop();
            pictureStore.goToPageHandler(page);
          }}
        />
      </ConfigProvider>
    </nav>
  );
});

export const GalleryFooter = observer(() => {
  if (pictureStore.isPagedMode) {
    return <GalleryPagination />;
  }
  const pageSize = pictureStore.PAGE_SIZE;
  return pictureStore.lastPageReached ? (
    pictureStore.filter.length > 0 ? (
      <div className="galleryFooter__nextContainer"></div>
    ) : (
      <div className="galleryFooter__nextContainer">
        <span className="galleryFooter__thin">
          You reached the end of the internet.{" "}
        </span>
        <span className="link" onClick={scrollToTop}>
          Scroll back to the top
        </span>
      </div>
    )
  ) : (
    <div className="galleryFooter__next">
      <div className="galleryFooter__nextContainer">
        <LoaderRing className="galleryFooter__spinner" />
        <br />
        <span className="galleryFooter__thin">Loading images</span>{" "}
        {pictureStore.totalPictures &&
          `${pictureStore.pageNumber * pageSize} - ${(pictureStore.pageNumber + 1) * pageSize} of ${pictureStore.totalPictures}`}
      </div>
    </div>
  );
});
