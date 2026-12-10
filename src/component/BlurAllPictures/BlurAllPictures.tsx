import { useEffect } from "react";
import { observer } from "mobx-react";

import { settingsStore } from "../../store/settingsStore";

import "./BlurAllPictures.less";

export const BLUR_ALL_CLASS = "kg-blurAll";

/**
 * "Blur all pictures" (a gallery setting kept in this browser): the
 * pictures are sharp only under the mouse, or once tapped.
 */
export const BlurAllPictures = observer(() => {
  const blurAll = settingsStore.value<boolean>("blurUntilHover");

  useEffect(() => {
    document.documentElement.classList.toggle(BLUR_ALL_CLASS, blurAll);
  }, [blurAll]);

  return null;
});
