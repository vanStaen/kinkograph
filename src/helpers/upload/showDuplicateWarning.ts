import { notification } from "antd";

import { NOTIFICATION_PLACEMENT } from "../notifyError";

export const showDuplicateWarning = (filename) => {
  notification.warning({
    title: "Duplicate file detected",
    description: `There is already a file named '${filename}'`,
    placement: NOTIFICATION_PLACEMENT,
  });
};
