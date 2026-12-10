import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Empty,
  Input,
  Pagination,
  Segmented,
  Select,
  Spin,
} from "antd";
import { MinusOutlined, PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import { getFilteredTags, getTags } from "../../../store/calls/getTags";
import {
  AdultFilter,
  BulkPictureChanges,
  ManagedPicture,
  getManagedPictures,
  patchPicturesBulk,
} from "../../../store/calls/getManagedPictures";
import { patchPictureAdult } from "../../../store/calls/patchPictureAdult";
import { capitalizeFirstLetter } from "../../../helpers/capitalizeFirstLetter";
import { notifyError } from "../../../helpers/notifyError";
import {
  createMissingTags,
  normalizeTags,
  savePictureTags,
} from "../../../helpers/upload/saveTags";
import { ErrorState } from "../../../component/ErrorState/ErrorState";
import { FullscreenPicture } from "../Uploader/ModerationQueue/FullscreenPicture";
import { TagInput } from "../Uploader/ModerationQueue/TagInput";
import { ParticipantsPicker } from "../../../component/ParticipantsPicker/ParticipantsPicker";
import { PARTICIPANT_TAGS } from "../../../helpers/participants";
import { PicAdminCard } from "./PicAdminCard";

import "../Uploader/ModerationQueue/ModerationQueue.less";
import "./PicAdmin.less";

/** Pictures shown (and fetched) per page */
export const DEFAULT_PAGE_SIZE = 48;
const PAGE_SIZES = [24, 48, 96];

export type ClickMode = "select" | "adult";

interface TagOption {
  tag: string;
  occur: number;
}

export const PicAdmin = () => {
  const { t } = useTranslation();

  // Filters
  const [tag, setTag] = useState<string | null>(null);
  const [adult, setAdult] = useState<AdultFilter>("all");
  const [idInput, setIdInput] = useState("");
  const [id, setId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  // Data
  const [pictures, setPictures] = useState<ManagedPicture[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [usedTags, setUsedTags] = useState<TagOption[]>([]);
  const [tagOptions, setTagOptions] = useState<string[]>([]);
  const knownTagsRef = useRef<Set<string>>(new Set());

  // What a click on a picture does: select it, or switch its 18+ flag
  const [clickMode, setClickMode] = useState<ClickMode>("select");

  // Selection and bulk actions
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkTags, setBulkTags] = useState<string[]>([]);
  const [bulkParticipant, setBulkParticipant] = useState<string | null>(null);
  const [isBulkRunning, setIsBulkRunning] = useState(false);
  const [openedPicture, setOpenedPicture] = useState<ManagedPicture | null>(
    null,
  );

  // Ignores the answer of a request when a newer one was started
  const requestRef = useRef(0);
  const topRef = useRef<HTMLDivElement>(null);

  // Known tags (with their use), for the filter and the tag pickers
  const loadTags = useCallback(async () => {
    try {
      const [allTags, used] = await Promise.all([
        getTags(),
        getFilteredTags([]),
      ]);
      const occurrences: TagOption[] = (used ?? []).map(
        ({ tag: name, occur }) => ({ tag: capitalizeFirstLetter(name), occur }),
      );
      const names = normalizeTags([
        ...(allTags ?? []).map(({ tag: name }) => name),
        ...occurrences.map(({ tag: name }) => name),
      ]);
      knownTagsRef.current = new Set(names.map((name) => name.toLowerCase()));
      const occurOf = new Map(occurrences.map((o) => [o.tag, o.occur]));
      setUsedTags(
        [...occurrences].sort(
          (a, b) => b.occur - a.occur || a.tag.localeCompare(b.tag),
        ),
      );
      setTagOptions(
        [...names].sort(
          (a, b) =>
            (occurOf.get(b) ?? 0) - (occurOf.get(a) ?? 0) || a.localeCompare(b),
        ),
      );
    } catch (err) {
      console.error("Failed to load the tags:", err);
    }
  }, []);

  useEffect(() => {
    loadTags();
  }, [loadTags]);

  const loadPage = useCallback(async () => {
    const request = ++requestRef.current;
    setIsLoading(true);
    try {
      const result = await getManagedPictures(page, pageSize, {
        tag,
        adult,
        id,
      });
      if (request !== requestRef.current) return;
      setPictures(result?.pictures ?? []);
      setTotal(result?.total ?? 0);
      setLoadError(null);
    } catch (err) {
      if (request !== requestRef.current) return;
      console.error("Failed to load the pictures:", err);
      setLoadError(err);
    } finally {
      if (request === requestRef.current) setIsLoading(false);
    }
  }, [page, pageSize, tag, adult, id]);

  useEffect(() => {
    loadPage();
  }, [loadPage]);

  // A new page or new filters: nothing selected any more
  useEffect(() => {
    setSelected(new Set());
  }, [page, pageSize, tag, adult, id]);

  // Any change of filter starts again from the first page
  const changeFilter = <T,>(setter: (value: T) => void) => {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  };

  const changePage = (nextPage: number, nextPageSize: number) => {
    if (nextPageSize !== pageSize) {
      setPageSize(nextPageSize);
      setPage(1);
    } else {
      setPage(nextPage);
    }
    topRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  };

  const updatePictures = (
    updates: Map<number, Partial<ManagedPicture>>,
  ): void => {
    setPictures((current) =>
      current.map((p) =>
        updates.has(p.id) ? { ...p, ...updates.get(p.id) } : p,
      ),
    );
  };

  const handleSaveTags = useCallback(
    async (picture: ManagedPicture, tags: string[]) => {
      try {
        const saved = await savePictureTags(
          picture.id,
          tags,
          knownTagsRef.current,
        );
        updatePictures(
          new Map([[picture.id, { tags: JSON.stringify(saved) }]]),
        );
        setTagOptions((current) => normalizeTags([...current, ...saved]));
        return true;
      } catch (err) {
        notifyError(err, t("errors.actions.saveTags"));
        return false;
      }
    },
    [t],
  );

  const handleAdultChange = useCallback(
    async (picture: ManagedPicture, isAdult: boolean) => {
      try {
        await patchPictureAdult(isAdult, picture.id);
        updatePictures(new Map([[picture.id, { adult_content: isAdult }]]));
      } catch (err) {
        notifyError(err, t("errors.actions.adultFlag"));
      }
    },
    [t],
  );

  const toggleSelect = useCallback((id: number) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const runBulk = async (changes: BulkPictureChanges, errorKey: string) => {
    const ids = pictures.filter((p) => selected.has(p.id)).map((p) => p.id);
    if (ids.length === 0) return;
    setIsBulkRunning(true);
    try {
      if (changes.addTags?.length) {
        await createMissingTags(changes.addTags, knownTagsRef.current);
      }
      const updated = await patchPicturesBulk(ids, changes);
      updatePictures(
        new Map(
          (updated ?? []).map(({ id, tags, adult_content }) => [
            id,
            { tags, adult_content },
          ]),
        ),
      );
      const untagged = (updated ?? []).filter((p) => p.tags_missing);
      if (untagged.length > 0) {
        // Back to the moderation queue: no longer in this list
        const ids = new Set(untagged.map((p) => p.id));
        setPictures((current) => current.filter((p) => !ids.has(p.id)));
        setTotal((current) => Math.max(0, current - ids.size));
      }
      if (changes.addTags?.length || changes.removeTags?.length) {
        setBulkTags([]);
        loadTags();
      }
    } catch (err) {
      notifyError(err, t(errorKey));
    } finally {
      setIsBulkRunning(false);
    }
  };

  const allSelected =
    pictures.length > 0 && pictures.every((p) => selected.has(p.id));

  const pagination = total > pageSize && (
    <Pagination
      className="picAdmin__pagination"
      current={page}
      pageSize={pageSize}
      total={total}
      pageSizeOptions={PAGE_SIZES}
      showSizeChanger
      onChange={changePage}
      size="small"
    />
  );

  return (
    <section className="picAdmin" aria-label="Manage pictures">
      <div ref={topRef} />
      {openedPicture && (
        <FullscreenPicture
          picture={openedPicture}
          onClose={() => setOpenedPicture(null)}
        />
      )}

      <div className="picAdmin__filters" role="search">
        <Select
          className="picAdmin__tagFilter"
          aria-label="Filter by tag"
          showSearch
          allowClear
          placeholder="Filter by tag"
          value={tag ?? undefined}
          onChange={(value?: string) => changeFilter(setTag)(value ?? null)}
          options={usedTags.map(({ tag: name, occur }) => ({
            value: name,
            label: `${name} (${occur})`,
          }))}
        />
        <Segmented
          aria-label="Filter by 18+ flag"
          value={adult}
          onChange={(value) => changeFilter(setAdult)(value as AdultFilter)}
          options={[
            { label: "All", value: "all" },
            { label: "18+", value: "yes" },
            { label: "Not 18+", value: "no" },
          ]}
        />
        <Input
          className="picAdmin__idFilter"
          aria-label="Picture id"
          placeholder="Picture id"
          prefix="#"
          inputMode="numeric"
          allowClear
          value={idInput}
          onChange={(e) => {
            // Digits only
            const value = e.target.value.replace(/\D/g, "");
            setIdInput(value);
            // Cleared (with the x): back to every picture
            if (value === "" && id !== null) {
              changeFilter(setId)(null);
            }
          }}
          onPressEnter={() =>
            changeFilter(setId)(idInput ? parseInt(idInput, 10) : null)
          }
        />
        <Button
          icon={<ReloadOutlined />}
          aria-label="Reload"
          onClick={() => {
            loadPage();
            loadTags();
          }}
        />
      </div>

      <div className="picAdmin__toolbar">
        <span className="picAdmin__total">
          {isLoading && pictures.length === 0
            ? "Loading…"
            : `${total} picture${total === 1 ? "" : "s"}`}
        </span>
        {pictures.length > 0 && clickMode === "select" && (
          <Button
            size="small"
            onClick={() =>
              setSelected(
                allSelected ? new Set() : new Set(pictures.map((p) => p.id)),
              )
            }
          >
            {allSelected ? "Unselect all" : "Select page"}
          </Button>
        )}
        <span className="picAdmin__clickMode">
          Click on a picture to
          <Segmented
            size="small"
            aria-label="Click on a picture to"
            value={clickMode}
            onChange={(value) => {
              setClickMode(value as ClickMode);
              setSelected(new Set());
            }}
            options={[
              { label: "Select", value: "select" },
              { label: "Toggle 18+", value: "adult" },
            ]}
          />
        </span>
        {pagination}
      </div>

      {selected.size > 0 && clickMode === "select" && (
        <div
          className="moderation__bulkBar"
          role="region"
          aria-label="Bulk actions"
        >
          <span className="moderation__bulkCount">
            {selected.size} selected
          </span>
          <div className="moderation__bulkTags">
            <div className="moderation__bulkParticipants">
              <ParticipantsPicker
                value={bulkParticipant}
                onChange={setBulkParticipant}
                disabled={isBulkRunning}
                ariaLabel="Participants of the selected pictures"
              />
              <Button
                size="small"
                type="primary"
                disabled={!bulkParticipant || isBulkRunning}
                onClick={() =>
                  bulkParticipant &&
                  runBulk(
                    {
                      // Replaces the participants tag of each picture
                      addTags: [bulkParticipant],
                      removeTags: PARTICIPANT_TAGS.filter(
                        (tag) => tag !== bulkParticipant,
                      ),
                    },
                    "errors.actions.saveTags",
                  ).then(() => setBulkParticipant(null))
                }
              >
                Set participants
              </Button>
            </div>
            <TagInput
              value={bulkTags}
              onChange={setBulkTags}
              tagOptions={tagOptions}
              disabled={isBulkRunning}
              placeholder="Tags to add or remove"
              ariaLabel="Tags for the selected pictures"
            />
          </div>
          <div className="moderation__bulkActions">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={bulkTags.length === 0 || isBulkRunning}
              onClick={() =>
                runBulk({ addTags: bulkTags }, "errors.actions.saveTags")
              }
            >
              Add tags
            </Button>
            <Button
              icon={<MinusOutlined />}
              disabled={bulkTags.length === 0 || isBulkRunning}
              onClick={() =>
                runBulk({ removeTags: bulkTags }, "errors.actions.saveTags")
              }
            >
              Remove tags
            </Button>
            <Button
              disabled={isBulkRunning}
              onClick={() =>
                runBulk({ isAdult: true }, "errors.actions.adultFlag")
              }
            >
              Mark 18+
            </Button>
            <Button
              disabled={isBulkRunning}
              onClick={() =>
                runBulk({ isAdult: false }, "errors.actions.adultFlag")
              }
            >
              Unmark 18+
            </Button>
            <Button type="text" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {loadError !== null ? (
        <ErrorState error={loadError} onRetry={loadPage} fullPage={false} />
      ) : (
        <Spin spinning={isLoading}>
          {pictures.length > 0 ? (
            <div className="picAdmin__grid">
              {pictures.map((picture) => (
                <PicAdminCard
                  key={picture.id}
                  picture={picture}
                  tagOptions={tagOptions}
                  selected={selected.has(picture.id)}
                  onToggleSelect={toggleSelect}
                  clickMode={clickMode}
                  onOpen={setOpenedPicture}
                  onSaveTags={handleSaveTags}
                  onAdultChange={handleAdultChange}
                />
              ))}
            </div>
          ) : (
            !isLoading && (
              <Empty
                className="picAdmin__empty"
                description="No picture matches these filters."
              />
            )
          )}
        </Spin>
      )}

      {pictures.length > 0 && (
        <div className="picAdmin__footer">{pagination}</div>
      )}
    </section>
  );
};
