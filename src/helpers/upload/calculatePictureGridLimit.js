import { getSizePictureMissingTag } from "./getSizePictureMissingTag";

const PICTURE_MARGIN_HORIZONTAL = 34;
const PICTURE_MARGIN_VERTICAL = 10;
const CONTENT_HEIGHT_RATIO = 0.25;

export const calculatePictureGridLimit = () => {
  const pictureSize = getSizePictureMissingTag();
  const pageWidth = window.innerWidth;
  const pageHeight = window.innerHeight;
  const availableHeight = Math.floor(pageHeight * (1 - CONTENT_HEIGHT_RATIO));
  
  const columnsPerRow = Math.floor(
    pageWidth / (pictureSize + PICTURE_MARGIN_HORIZONTAL)
  );
  const rowsAvailable = Math.floor(
    availableHeight / (pictureSize + PICTURE_MARGIN_VERTICAL)
  );
  
  const totalCapacity = columnsPerRow * rowsAvailable;
  return Math.max(0, totalCapacity - 1);
};
