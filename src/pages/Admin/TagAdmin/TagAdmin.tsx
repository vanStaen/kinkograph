import React, {
  useState,
  useEffect,
  useCallback,
  Fragment,
  useRef,
} from "react";
import {
  SaveOutlined,
  DeleteOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { Drawer, Select, Input, Modal } from "antd";
import { useTranslation } from "react-i18next";

import { getFilteredTags } from "../../../store/calls/getTags";
import { capitalizeFirstLetter } from "../../../helpers/capitalizeFirstLetter";
import { patchEditTag } from "../../../store/calls/patchEditTag";
import { deleteTag } from "../../../store/calls/deleteTag";
import { confirmDialog } from "../../../helpers/confirmAction";
import { notifyError } from "../../../helpers/notifyError";
import { ErrorState } from "../../../component/ErrorState/ErrorState";

import "./TagAdmin.less";

const { Option } = Select;

export const TagAdmin = () => {
  const [allTags, setAllTags] = useState([]);
  const selected = useRef(0);
  const [showDrawer, setShowDrawer] = useState(false);
  const [isLoading, setisLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const { t } = useTranslation();
  const [modal, contextHolder] = Modal.useModal();
  const [renameValue, setRenameValue] = useState(null);
  const [replaceValue, setReplaceValue] = useState(null);

  const fetchAllTags = useCallback(async () => {
    try {
      const fetchedTags = await getFilteredTags([]);
      setAllTags(fetchedTags);
      setLoadError(null);
    } catch (err) {
      console.error(err);
      setLoadError(err);
    }
    setisLoading(false);
  }, []);

  const tagClickHandler = (index) => {
    setShowDrawer(true);
    selected.current = index;
    setRenameValue(allTags[index].tag);
    setReplaceValue(allTags[index].tag);
  };

  const deleteHandler = useCallback(
    (tag) => {
      confirmDialog(modal.confirm, {
        icon: <DeleteOutlined />,
        title: t("confirm.deleteTag", { tag }),
        content: t("confirm.deleteTagText"),
        okText: t("confirm.delete"),
        cancelText: t("confirm.cancel"),
        onOk: async () => {
          try {
            await deleteTag(tag);
          } catch (err) {
            notifyError(err, t("errors.actions.deleteTag"));
            return;
          }
          await fetchAllTags();
          setShowDrawer(false);
        },
      });
    },
    [modal, t, setShowDrawer, fetchAllTags],
  );

  const selectChangeHandler = (value) => {
    setReplaceValue(value);
  };

  const editTag = async (oldTag: string, newTag: string) => {
    if (newTag === oldTag) {
      return;
    }
    try {
      await patchEditTag(oldTag, newTag);
    } catch (err) {
      notifyError(err, t("errors.actions.editTag"));
    }
  };

  const submitReplaceHandler = async () => {
    await editTag(allTags[selected.current].tag, replaceValue);
    await fetchAllTags();
    setShowDrawer(false);
  };

  const submitRenameHandler = async () => {
    await editTag(allTags[selected.current].tag, renameValue);
    await fetchAllTags();
    setShowDrawer(false);
  };

  useEffect(() => {
    fetchAllTags();
  }, [fetchAllTags]);

  return (
    <Fragment>
      {contextHolder}
      {isLoading ? (
        <div className="App__flex">
          <LoadingOutlined className="Gallery__spinner" />
          <div className="gallery__spinnerText">loading</div>
        </div>
      ) : loadError !== null ? (
        <ErrorState error={loadError} onRetry={fetchAllTags} />
      ) : (
        <Drawer
          className="tagAdmin__drawer"
          title={
            <span className="tagAdmin__Title">
              Edit {allTags[selected.current].tag}
            </span>
          }
          placement="left"
          closable={true}
          onClose={() => setShowDrawer(false)}
          open={showDrawer}
          key={`drawer${allTags[selected.current].tag}`}
          width="42.5%"
        >
          <Select
            allowClear={false}
            style={{ width: "100%" }}
            defaultValue={allTags[selected.current].tag}
            onChange={(value) => {
              selectChangeHandler(value);
            }}
          >
            {allTags.map((tag) => {
              return (
                <Option key={capitalizeFirstLetter(tag.tag)}>
                  {capitalizeFirstLetter(tag.tag)} ({tag.occur})
                </Option>
              );
            })}
          </Select>
          <div
            className={
              replaceValue === allTags[selected.current].tag
                ? "Drawer__buttonDisabled"
                : "Drawer__button"
            }
            onClick={submitReplaceHandler}
          >
            <SaveOutlined /> &nbsp; REPLACE THIS TAG
          </div>
          <br />
          <br />
          <Input
            defaultValue={allTags[selected.current].tag}
            onChange={(event) => {
              setRenameValue(event.target.value);
            }}
            placeholder="Basic usage"
          />
          <div
            className={
              renameValue === allTags[selected.current].tag
                ? "Drawer__buttonDisabled"
                : "Drawer__button"
            }
            onClick={submitRenameHandler}
          >
            <SaveOutlined /> &nbsp; RENAME THIS TAG
          </div>
          <br />
          <br />

          <div className="Drawer__buttonContainer">
            <div
              className="Drawer__button"
              onClick={() => deleteHandler(allTags[selected.current].tag)}
            >
              <DeleteOutlined />
              &nbsp; DELETE THIS TAG
            </div>
          </div>
        </Drawer>
      )}
      <div className="tagAdmin__main" hidden={loadError !== null}>
        {allTags.map((e, index) => {
          return (
            <div
              className={`tagAdmin__tag ${e.occur < 5 && `red`}`}
              onClick={() => tagClickHandler(index)}
              key={`tag_index_${index}`}
            >
              {e.tag ? e.tag : <i>null</i>}
              <span className="tagAdmin__occur"> ({e.occur})</span>
            </div>
          );
        })}
      </div>
    </Fragment>
  );
};
