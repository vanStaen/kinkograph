import React, { useState } from "react";
import { observer } from "mobx-react";
import { Popover, Input, Button, message } from "antd";
import {
  PushpinOutlined,
  PushpinFilled,
  CheckOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { Link } from "react-router-dom";

import { authStore } from "../../store/authStore";
import { collectionStore } from "../../store/collectionStore";

import "./SaveToMoodboard.less";

// Lets a visitor save a look they discovered into one of their own moodboards
// (collections), or into a new one created on the fly.
export const SaveToMoodboard = observer(
  ({ pictureId }) => {
    const [open, setOpen] = useState(false);
    const [newTitle, setNewTitle] = useState("");
    const [isCreating, setIsCreating] = useState(false);

    const ownCollections = collectionStore.collections || [];
    const savedIn = ownCollections.filter((collection) =>
      collection.pictures.includes(pictureId),
    );
    const isSaved = savedIn.length > 0;

    const toggleHandler = async (collection) => {
      const wasSaved = collection.pictures.includes(pictureId);
      try {
        if (wasSaved) {
          await collectionStore.deleteFromCollection(collection.id, pictureId);
          message.info(`Removed from "${collection.title}"`);
        } else {
          await collectionStore.addToCollection(collection.id, pictureId);
          message.success(`Saved to "${collection.title}"`);
        }
      } catch (err) {
        console.error(err);
        message.error("Something went wrong, please try again.");
      }
    };

    const createHandler = async () => {
      if (!newTitle.trim() || isCreating) {
        return;
      }
      setIsCreating(true);
      try {
        const created = await collectionStore.saveToNewCollection(
          newTitle,
          pictureId,
        );
        message.success(`Saved to new moodboard "${created.title}"`);
        setNewTitle("");
      } catch (err) {
        console.error(err);
        message.error("Could not create the moodboard, please try again.");
      }
      setIsCreating(false);
    };

    const stopPropagation = (e) => e.stopPropagation();

    const content = authStore.isGuest ? (
      <div className="saveToMoodboard__content" onClick={stopPropagation}>
        <Link to="/signup" className="saveToMoodboard__signup">
          Create an account
        </Link>{" "}
        to save looks into your own moodboards.
      </div>
    ) : (
      <div
        className="saveToMoodboard__content"
        onClick={stopPropagation}
        onDoubleClick={stopPropagation}
        onKeyDown={stopPropagation}
      >
        {ownCollections.length === 0 ? (
          <div className="saveToMoodboard__empty">
            You don't have any moodboard yet.
          </div>
        ) : (
          <ul className="saveToMoodboard__list">
            {ownCollections.map((collection) => {
              const inCollection = collection.pictures.includes(pictureId);
              return (
                <li
                  key={collection.id}
                  className={`saveToMoodboard__item ${
                    inCollection ? "saveToMoodboard__item--saved" : ""
                  }`}
                  onClick={() => toggleHandler(collection)}
                  role="menuitemcheckbox"
                  aria-checked={inCollection}
                >
                  <span className="saveToMoodboard__itemTitle">
                    {collection.title}
                  </span>
                  {inCollection ? <CheckOutlined /> : <PlusOutlined />}
                </li>
              );
            })}
          </ul>
        )}
        <div className="saveToMoodboard__new">
          <Input
            size="small"
            placeholder="New moodboard"
            value={newTitle}
            maxLength={100}
            onChange={(e) => setNewTitle(e.target.value)}
            onPressEnter={createHandler}
            aria-label="New moodboard title"
          />
          <Button
            size="small"
            type="primary"
            onClick={createHandler}
            loading={isCreating}
            disabled={!newTitle.trim()}
          >
            Save
          </Button>
        </div>
      </div>
    );

    return (
      <Popover
        content={content}
        title={authStore.isGuest ? null : "Save to my moodboard"}
        trigger="click"
        open={open}
        onOpenChange={setOpen}
        placement="bottomRight"
      >
        <span
          className={`saveToMoodboard__button ${
            isSaved ? "saveToMoodboard__button--saved" : ""
          }`}
          onClick={stopPropagation}
          onDoubleClick={stopPropagation}
          role="button"
          aria-label="Save to my moodboard"
        >
          {isSaved ? <PushpinFilled /> : <PushpinOutlined />}{" "}
          {isSaved
            ? `Saved${savedIn.length > 1 ? ` (${savedIn.length})` : ""}`
            : "Save"}
        </span>
      </Popover>
    );
  },
);
