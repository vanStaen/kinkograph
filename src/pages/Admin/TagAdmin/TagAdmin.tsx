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
  QuestionOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { Drawer, Select, Input } from "antd";

import { getFilteredTags } from "../../../store/calls/getTags";
import { capitalizeFirstLetter } from "../../../helpers/capitalizeFirstLetter";
import { patchEditTag } from "../../../store/calls/patchEditTag";
import { deleteTag } from "../../../store/calls/deleteTag";

import "./TagAdmin.less";

const { Option } = Select;
const RARE_TAG_THRESHOLD = 5;

export const TagAdmin = () => {
  const [allTags, setAllTags] = useState([]);
  const selected = useRef(0);
  const [showDrawer, setShowDrawer] = useState(false);
  const [isLoading, setisLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [renameValue, setRenameValue] = useState(null);
  const [replaceValue, setReplaceValue] = useState(null);

  const fetchAllTags = useCallback(async () => {
    try {
      const fetchedTags = await getFilteredTags([]);
      setAllTags(fetchedTags);
    } catch (err) {
      console.log(err);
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
    async (tag) => {
      if (confirmDelete === true) {
        await deleteTag(tag);
        await fetchAllTags();
        setShowDrawer(false);
      } else {
        setConfirmDelete(true);
        setTimeout(() => {
          setConfirmDelete(false);
        }, 2000);
      }
    },
    [confirmDelete, setShowDrawer, fetchAllTags],
  );

  const selectChangeHandler = (value) => {
    setReplaceValue(value);
  };

  const submitReplaceHandler = async () => {
    if (replaceValue !== allTags[selected.current].tag) {
      await patchEditTag(allTags[selected.current].tag, replaceValue);
    }
    await fetchAllTags();
    setShowDrawer(false);
  };

  const submitRenameHandler = async () => {
    if (renameValue !== allTags[selected.current].tag) {
      await patchEditTag(allTags[selected.current].tag, renameValue);
    }
    await fetchAllTags();
    setShowDrawer(false);
  };

  useEffect(() => {
    fetchAllTags();
  }, [fetchAllTags]);

  return (
    <Fragment>
      {isLoading ? (
        <div className="App__flex">
          <LoadingOutlined className="Gallery__spinner" />
          <div className="gallery__spinnerText">loading</div>
        </div>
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
          <div className="tagAdmin__drawerSection">
            <div className="tagAdmin__drawerLabel">Merge into another tag</div>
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
          </div>
          <div className="tagAdmin__drawerSection">
            <div className="tagAdmin__drawerLabel">Rename</div>
            <Input
              defaultValue={allTags[selected.current].tag}
              onChange={(event) => {
                setRenameValue(event.target.value);
              }}
              placeholder="New tag name"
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
          </div>

          <div className="Drawer__buttonContainer">
            <div
              className={
                confirmDelete ? "Drawer__buttonConfirmAction" : "Drawer__button"
              }
              onClick={() => deleteHandler(allTags[selected.current].tag)}
            >
              {confirmDelete ? (
                <Fragment>
                  <DeleteOutlined /> ARE YOU SURE
                  <QuestionOutlined />
                </Fragment>
              ) : (
                <Fragment>
                  <DeleteOutlined />
                  &nbsp; DELETE THIS TAG
                </Fragment>
              )}
            </div>
          </div>
        </Drawer>
      )}
      {!isLoading && (
        <div className="tagAdmin__main">
          <div className="admin__sectionHeader">
            <h2 className="admin__sectionTitle">Tags</h2>
            <span className="admin__sectionSubtitle">
              {allTags.length} tags &middot;{" "}
              <span className="tagAdmin__legendRare">
                used fewer than {RARE_TAG_THRESHOLD} times
              </span>
            </span>
          </div>
          <div className="tagAdmin__grid">
            {allTags.map((e, index) => {
              return (
                <button
                  type="button"
                  className={`tagAdmin__tag${
                    e.occur < RARE_TAG_THRESHOLD ? " tagAdmin__tag--rare" : ""
                  }`}
                  onClick={() => tagClickHandler(index)}
                  key={`tag_index_${index}`}
                >
                  <span className="tagAdmin__tagName">
                    {e.tag ? e.tag : <i>null</i>}
                  </span>
                  <span className="tagAdmin__occur">{e.occur}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Fragment>
  );
};
