import React, { useState, useEffect, useCallback } from "react";
import { Modal, Select, Switch } from "antd";
import {
  SaveOutlined,
  DeleteOutlined,
  CloseOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { capitalizeFirstLetter } from "../../../../helpers/capitalizeFirstLetter";
import { getTags } from "../../../../store/calls/getTags";
import { postTag } from "../../../../store/calls/postTag";
import { patchPicture } from "../../../../store/calls/patchPicture";
import { deletePicture } from "../../../../store/calls/deletePicture";
import { patchPictureAdult } from "../../../../store/calls/patchPictureAdult";
import { postSimilarFingerprint } from "../../../../store/calls/postSimilarFingerprint";
import { postDuplicateFingerprint } from "../../../../store/calls/postDuplicateFingerprint";
import { getPictureUrl } from "../../../../helpers/picture/getPictureUrl";
import { preloadImage } from "../../../../helpers/picture/preloadImage";
import { confirmDialog } from "../../../../helpers/confirmAction";
import { notifyError } from "../../../../helpers/notifyError";
import { SimilarPicThumb } from "./SimilarPicThumb";

import "./EditPage.less";

const { Option } = Select;

export const EditPage = (props) => {
  const [s3SignedUrl, setS3SignedUrl] = useState(null);
  const [tags, setTags] = useState([]);
  const [isAdult, setIsAdult] = useState(props.picture.adult_content);
  const [allTags, setAllTags] = useState([]);
  const { t } = useTranslation();
  const [modal, contextHolder] = Modal.useModal();
  const [similarFingerprints, setSimilarFingerPrints] = useState([]);
  const [duplicateFingerprints, setDuplicateFingerprints] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const loadImage = async () => {
    setIsLoading(true);
    // TODO: use createdBy as folder
    const url = await getPictureUrl(`1/${props.picture.key}`, "photos");
    try {
      await preloadImage(url);
    } catch (e) {
      setIsError(true);
      console.log(e);
    }
    setS3SignedUrl(url);
    setIsLoading(false);
  };

  const fetchAllTags = useCallback(async () => {
    try {
      const fetchedTags = await getTags();
      setAllTags(fetchedTags);
    } catch (err) {
      console.log(err);
    }
  }, []);

  const closePage = useCallback(
    (needReload) => {
      props.setShowEditPage(false);
      if (needReload) {
        props.reload && props.reload();
      }
    },
    [props],
  );

  useEffect(() => {
    (async () => {
      const [similar, duplicate] = await Promise.all([
        postSimilarFingerprint(props.picture.id, 95, props.picture.fingerprint),
        postDuplicateFingerprint(props.picture.id, props.picture.fingerprint),
      ]);
      setSimilarFingerPrints(similar);
      setDuplicateFingerprints(duplicate);
    })();
  }, []);

  useEffect(() => {
    fetchAllTags();
    if (JSON.parse(props.picture.tags) !== null) {
      setTags(JSON.parse(props.picture.tags));
    }
  }, [fetchAllTags, props.picture.tags]);

  const handleTagChange = useCallback(async (value) => {
    const valueCleaned = value.map((oldTag) => {
      return capitalizeFirstLetter(oldTag);
    });
    setTags(valueCleaned);
  }, []);

  const handleSwitchIsAdult = async () => {
    try {
      await patchPictureAdult(!isAdult, props.picture.id);
      setIsAdult(!isAdult);
    } catch (err) {
      notifyError(err, t("errors.actions.adultFlag"));
    }
  };

  const submitHandler = useCallback(async () => {
    if (tags.length > 0) {
      // Add new Tags to db
      await tags.map(async (newTag) => {
        const index = allTags.findIndex(
          (tag) => tag === capitalizeFirstLetter(newTag),
        );
        if (index < 0) {
          // New Tag not found in db
          const result = await postTag(newTag);
          if (result.value === "success") {
            console.log(`${newTag} was added to the lists of tags.`);
          }
        }
        return undefined;
      });
      // Path picture
      try {
        await patchPicture(tags, props.picture.id);
      } catch (err) {
        notifyError(err, t("errors.actions.saveTags"));
        return;
      }
      closePage(true);
    }
  }, [tags, allTags, closePage, props.picture.id, t]);

  const deleteHandler = useCallback(
    (key) => {
      confirmDialog(modal.confirm, {
        icon: <DeleteOutlined />,
        title: t("confirm.deletePicture"),
        content: t("confirm.deletePictureText"),
        okText: t("confirm.delete"),
        cancelText: t("confirm.cancel"),
        onOk: async () => {
          try {
            await deletePicture(key);
          } catch (err) {
            notifyError(err, t("errors.actions.deletePicture"));
            return;
          }
          closePage(true);
        },
      });
    },
    [modal, t, closePage],
  );

  useEffect(() => {
    loadImage();
  }, []);

  return (
    <div className="editPage__container">
      {contextHolder}
      <div
        className="editPage__closeButton"
        id="closeButton"
        onClick={() => {
          closePage(false);
        }}
      >
        <CloseOutlined />
      </div>
      {isLoading ? (
        <div className="editPage__picture">
          <div className="editPage__loadingOrErrorBig">
            <LoadingOutlined style={{ fontSize: 24 }} spin />
          </div>
        </div>
      ) : isError ? (
        <div className="editPage__picture">
          <div className="editPage__loadingOrErrorBig">
            <CloseOutlined style={{ fontSize: 24 }} />
          </div>
        </div>
      ) : (
        <div className="editPage__picture">
          <img
            src={s3SignedUrl}
            alt={props.picture.id}
            key={props.picture.id}
            style={{ maxWidth: "100%", maxHeight: window.innerHeight / 2.5 }}
          />
        </div>
      )}
      <br />
      <Select
        mode="tags"
        allowClear={false}
        style={{ width: "75vw" }}
        placeholder="Add some tags"
        onChange={handleTagChange}
        defaultValue={
          props.picture.tags !== null
            ? JSON.parse(props.picture.tags)
            : undefined
        }
      >
        {allTags.map((tag) => {
          return (
            <Option key={capitalizeFirstLetter(tag.tag)}>
              {capitalizeFirstLetter(tag.tag)}
            </Option>
          );
        })}
      </Select>
      <br />
      <br />
      <div className="editPage__adultContentFlag">
        <Switch defaultChecked={isAdult} onChange={handleSwitchIsAdult} />
        &nbsp; This is{!isAdult && " not"} adult content.
      </div>
      <br />
      {similarFingerprints.length > 0 && (
        <>
          <div>
            Similar picture
            {similarFingerprints.length > 0 && "s"}
          </div>
          {similarFingerprints.map((picture) => {
            return <SimilarPicThumb key={picture.id} picture={picture} />;
          })}
        </>
      )}
      {duplicateFingerprints.length > 0 && (
        <>
          <div>
            Duplicate picture
            {duplicateFingerprints.length > 0 && "s"}
          </div>
          {duplicateFingerprints.map((picture) => {
            return <SimilarPicThumb key={picture.id} picture={picture} />;
          })}
        </>
      )}
      <div className="editPage__buttonContainer">
        <div
          className={
            tags.length < 1 ? "editPage__buttonDisabled" : "editPage__button"
          }
          onClick={submitHandler}
        >
          <SaveOutlined /> &nbsp; Save
        </div>
        <div
          className="editPage__button"
          onClick={() => deleteHandler(props.picture.key)}
        >
          <DeleteOutlined />
          &nbsp; Delete
        </div>
      </div>
    </div>
  );
};
