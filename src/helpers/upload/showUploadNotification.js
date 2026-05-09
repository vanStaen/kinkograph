import { notification } from "antd";

export const showUploadNotification = (status, filename) => {
  notification[status]({
    message: `Upload ${status}`,
    description: `File: ${filename}`,
  });
};
