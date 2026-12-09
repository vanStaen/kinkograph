import { notification } from "antd";

export const showUploadNotification = (status, filename) => {
  notification[status]({
    title: `Upload ${status}`,
    description: `File: ${filename}`,
  });
};
