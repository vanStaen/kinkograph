import { message } from "antd";
import i18n from "i18next";

/** The share link of a collection */
export const collectionLink = (uuid: string) =>
  `${window.location.origin}/collection/${uuid}`;

/** Copies the share link of a collection, and says whether it worked */
export const copyCollectionLink = async (uuid: string | null) => {
  if (!uuid) return;
  try {
    await navigator.clipboard.writeText(collectionLink(uuid));
    message.success(i18n.t("collections.linkCopied"));
  } catch (err) {
    console.error(err);
    message.error(i18n.t("collections.linkCopyFailed"));
  }
};
