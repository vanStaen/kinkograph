import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { PlusOutlined } from "@ant-design/icons";

import { collectionStore } from "../../store/collectionStore";
import { LoaderRing } from "../Loader/Loader";

// The server stores the title in a VARCHAR(255)
export const TITLE_MAX_LENGTH = 80;

interface NewCollectionProps {
  /** Called with the id of the collection once created */
  onCreated?: (collectionId: number) => void;
}

/** The tile to create a collection: a "+" that turns into a name field */
export const NewCollection = ({ onCreated }: NewCollectionProps) => {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const cancel = () => {
    setEditing(false);
    setTitle("");
  };

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    const created = await collectionStore.createCollection(trimmed);
    setSaving(false);
    if (created) {
      cancel();
      onCreated?.(created.id);
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        className="collectionCard collectionCard--new"
        onClick={() => setEditing(true)}
      >
        <div className="collectionCard__cover collectionCard__cover--new">
          <PlusOutlined />
        </div>
        <div className="collectionCard__info">
          <div className="collectionCard__title">{t("collections.new")}</div>
          <div className="collectionCard__meta">{t("collections.newHint")}</div>
        </div>
      </button>
    );
  }

  return (
    <form
      className="collectionCard collectionCard--new collectionCard--editing"
      onSubmit={submit}
    >
      <div className="collectionCard__cover collectionCard__cover--new">
        {saving ? <LoaderRing /> : <PlusOutlined />}
      </div>
      <div className="collectionCard__info">
        <input
          ref={inputRef}
          className="collectionsDrawer__input"
          value={title}
          maxLength={TITLE_MAX_LENGTH}
          placeholder={t("collections.namePlaceholder")}
          aria-label={t("collections.namePlaceholder")}
          disabled={saving}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              // Leave the drawer open
              e.stopPropagation();
              cancel();
            }
          }}
        />
        <div className="collectionCard__formActions">
          <button
            type="button"
            className="collectionsDrawer__textButton"
            onClick={cancel}
            disabled={saving}
          >
            {t("collections.cancel")}
          </button>
          <button
            type="submit"
            className="collectionsDrawer__textButton collectionsDrawer__textButton--gold"
            disabled={!title.trim() || saving}
          >
            {t("collections.create")}
          </button>
        </div>
      </div>
    </form>
  );
};
