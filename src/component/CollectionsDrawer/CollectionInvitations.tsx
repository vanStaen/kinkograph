import React, { useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { Button } from "antd";
import { MailOutlined } from "@ant-design/icons";

import { collectionStore } from "../../store/collectionStore";
import type { CollectionData } from "../../store/collectionStore";
import { displayName } from "../../pages/Profile/profileApi";
import { CollectionThumb } from "./CollectionThumb";
import type { CollectionPicture } from "./useCollectionPictures";

interface CollectionInvitationsProps {
  pictures: Map<number, CollectionPicture>;
  /** Opens a collection once the invitation to it is accepted */
  onAccepted: (collectionId: number) => void;
}

const Invitation = observer(
  ({
    collection,
    pictures,
    onAccepted,
  }: {
    collection: CollectionData;
    pictures: Map<number, CollectionPicture>;
    onAccepted: (collectionId: number) => void;
  }) => {
    const { t } = useTranslation();
    const [answering, setAnswering] = useState<"accept" | "decline" | null>(
      null,
    );
    const cover = collection.pictures[0];
    const from = collection.owner ? displayName(collection.owner) : "";

    const accept = async () => {
      setAnswering("accept");
      if (await collectionStore.acceptInvitation(collection.id)) {
        onAccepted(collection.id);
      } else {
        setAnswering(null);
      }
    };

    const decline = async () => {
      setAnswering("decline");
      if (!(await collectionStore.declineInvitation(collection.id))) {
        setAnswering(null);
      }
    };

    return (
      <li className="collectionInvitation">
        <div className="collectionInvitation__cover">
          {cover === undefined ? (
            <MailOutlined />
          ) : (
            <CollectionThumb picture={pictures.get(cover)} />
          )}
        </div>
        <div className="collectionInvitation__text">
          <div className="collectionInvitation__title">{collection.title}</div>
          <div className="collectionInvitation__from">
            {t("collections.invitedBy", { name: from })}
          </div>
        </div>
        <div className="collectionInvitation__actions">
          <Button
            size="small"
            onClick={decline}
            loading={answering === "decline"}
            disabled={answering !== null}
          >
            {t("collections.decline")}
          </Button>
          <Button
            size="small"
            type="primary"
            onClick={accept}
            loading={answering === "accept"}
            disabled={answering !== null}
          >
            {t("collections.accept")}
          </Button>
        </div>
      </li>
    );
  },
);

/**
 * The collections the user is invited to, above their collections: they
 * accept an invitation (the collection joins the others) or decline it.
 */
export const CollectionInvitations = observer(
  ({ pictures, onAccepted }: CollectionInvitationsProps) => {
    const { t } = useTranslation();
    const { invitations } = collectionStore;
    if (invitations.length === 0) return null;
    return (
      <section
        className="collectionInvitations"
        aria-label={t("collections.invitations")}
      >
        <div className="collectionInvitations__title">
          {t("collections.invitations")}
        </div>
        <ul className="collectionInvitations__list">
          {invitations.map((collection) => (
            <Invitation
              key={collection.id}
              collection={collection}
              pictures={pictures}
              onAccepted={onAccepted}
            />
          ))}
        </ul>
      </section>
    );
  },
);
