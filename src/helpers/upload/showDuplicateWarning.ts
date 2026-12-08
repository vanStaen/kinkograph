import { notification } from "antd";

export const showDuplicateWarning = (filename) => {
  notification.warning({
    title: "Duplicate file detected",
    description: `There is already a file named '${filename}'`,
  });
};
