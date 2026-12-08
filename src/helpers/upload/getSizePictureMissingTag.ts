const MOBILE_BREAKPOINT = 400;
const PICTURE_SIZE_DESKTOP = 150;
const PICTURE_SIZE_MOBILE = 100;

export const getSizePictureMissingTag = () =>
  window.innerWidth < MOBILE_BREAKPOINT
    ? PICTURE_SIZE_MOBILE
    : PICTURE_SIZE_DESKTOP;
