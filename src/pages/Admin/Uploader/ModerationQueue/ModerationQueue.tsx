import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button, Modal, Empty } from "antd";
import {
  CheckOutlined,
  DeleteOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import {
  getTagsMissing,
  getTagsMissingCountAll,
} from "../../../../store/calls/getTagsMissing";
import { getTags, getFilteredTags } from "../../../../store/calls/getTags";
import { deletePicture } from "../../../../store/calls/deletePicture";
import { patchPictureAdult } from "../../../../store/calls/patchPictureAdult";
import { patchPicture } from "../../../../store/calls/patchPicture";
import { ErrorState } from "../../../../component/ErrorState/ErrorState";
import { confirmDialog } from "../../../../helpers/confirmAction";
import { notifyError } from "../../../../helpers/notifyError";
import { capitalizeFirstLetter } from "../../../../helpers/capitalizeFirstLetter";
import { useInView } from "../../../../helpers/useInView";
import {
  createMissingTags,
  normalizeTags,
  parsePictureTags,
  savePictureTags,
} from "../../../../helpers/upload/saveTags";
import { FullscreenPicture } from "./FullscreenPicture";
import { ModerationLoader } from "./ModerationLoader";
import { ModerationCard } from "./ModerationCard";
import { TagInput, QuickTags } from "./TagInput";
import { ParticipantsPicker } from "../../../../component/ParticipantsPicker/ParticipantsPicker";
import { withParticipant } from "../../../../helpers/participants";
import { LoaderRing } from "../../../../component/Loader/Loader";

import "./ModerationQueue.less";

export interface QueuePicture {
  /** Who uploaded it (null: before it was recorded) */
  userId?: number | null;
  id: number;
  key: string;
  original_name?: string;
  tags?: string | null;
  adult_content?: boolean;
  fingerprint?: string | null;
}

/** Pictures fetched at once, the next ones when scrolling down */
export const PAGE_SIZE = 24;
const MAX_RECENT_TAGS = 6;
const MAX_QUICK_TAGS = 12;

interface ModerationQueueProps {
  /** Changes after an upload: the queue is then loaded again */
  refreshKey: number;
  /** Tells the page how many pictures are waiting (null until known) */
  onTotalChange?: (total: number | null) => void;
}

export const ModerationQueue = ({
  refreshKey,
  onTotalChange,
}: ModerationQueueProps) => {
  const { t } = useTranslation();
  const [modal, contextHolder] = Modal.useModal();

  const [pictures, setPictures] = useState<QueuePicture[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [tagOptions, setTagOptions] = useState<string[]>([]);
  const [popularTags, setPopularTags] = useState<string[]>([]);
  const [recentTags, setRecentTags] = useState<string[]>([]);
  const knownTagsRef = useRef<Set<string>>(new Set());

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkTags, setBulkTags] = useState<string[]>([]);
  // The participants of all the selected pictures (needed to approve them)
  const [bulkParticipant, setBulkParticipant] = useState<string | null>(null);
  const [isBulkRunning, setIsBulkRunning] = useState(false);
  const [openedPicture, setOpenedPicture] = useState<QueuePicture | null>(null);

  // Ignores the answers of requests started before the last reset
  const generationRef = useRef(0);
  const isLoadingRef = useRef(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const isSentinelVisible = useInView(sentinelRef, { rootMargin: "600px" });

  const loadedCountRef = useRef(0);
  useEffect(() => {
    loadedCountRef.current = pictures.length;
  }, [pictures.length]);

  useEffect(() => {
    onTotalChange?.(total);
  }, [total, onTotalChange]);

  // Known tags, sorted by use, for the tag pickers
  useEffect(() => {
    (async () => {
      try {
        const [allTags, usedTags] = await Promise.all([
          getTags(),
          getFilteredTags([]),
        ]);
        const occurrences = new Map<string, number>();
        (usedTags ?? []).forEach(({ tag, occur }) =>
          occurrences.set(capitalizeFirstLetter(tag), occur),
        );
        const names = normalizeTags([
          ...(allTags ?? []).map(({ tag }) => tag),
          ...occurrences.keys(),
        ]);
        names.forEach((name) => knownTagsRef.current.add(name.toLowerCase()));
        const byUse = [...names].sort(
          (a, b) =>
            (occurrences.get(b) ?? 0) - (occurrences.get(a) ?? 0) ||
            a.localeCompare(b),
        );
        setTagOptions(byUse);
        setPopularTags(byUse.slice(0, MAX_QUICK_TAGS));
      } catch (err) {
        console.error("Failed to load the tags:", err);
      }
    })();
  }, []);

  const quickTags = useMemo(
    () =>
      normalizeTags([...recentTags, ...popularTags]).slice(0, MAX_QUICK_TAGS),
    [recentTags, popularTags],
  );

  const loadPage = useCallback(async (reset: boolean) => {
    if (isLoadingRef.current && !reset) {
      return;
    }
    if (reset) {
      generationRef.current += 1;
    }
    const generation = generationRef.current;
    isLoadingRef.current = true;
    setIsLoading(true);
    try {
      // Moderated pictures leave the queue: the loaded ones are the offset
      const offset = reset ? 0 : loadedCountRef.current;
      const [page, count] = await Promise.all([
        getTagsMissing(PAGE_SIZE, offset),
        getTagsMissingCountAll(),
      ]);
      if (generation !== generationRef.current) {
        return;
      }
      const newPictures: QueuePicture[] = page ?? [];
      setPictures((current) => {
        const base = reset ? [] : current;
        const ids = new Set(base.map((picture) => picture.id));
        return [...base, ...newPictures.filter((p) => !ids.has(p.id))];
      });
      if (reset) {
        setSelected(new Set());
      }
      setTotal(count);
      setHasMore(newPictures.length === PAGE_SIZE);
      setLoadError(null);
    } catch (err) {
      if (generation === generationRef.current) {
        console.error("Failed to load the pictures to moderate:", err);
        setLoadError(err);
        setHasMore(false);
      }
    } finally {
      if (generation === generationRef.current) {
        isLoadingRef.current = false;
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadPage(true);
  }, [refreshKey, loadPage]);

  // Lazy loading: the next page once the end of the list is near. Runs again
  // after each page, as long as the end is still in view.
  useEffect(() => {
    if (isSentinelVisible && hasMore && !isLoading && loadError === null) {
      loadPage(false);
    }
  }, [
    isSentinelVisible,
    hasMore,
    isLoading,
    loadError,
    pictures.length,
    loadPage,
  ]);

  const removePictures = useCallback((ids: number[]) => {
    const toRemove = new Set(ids);
    setPictures((current) => current.filter((p) => !toRemove.has(p.id)));
    setSelected((current) => {
      const next = new Set(current);
      ids.forEach((id) => next.delete(id));
      return next;
    });
    setTotal((current) =>
      current === null ? current : Math.max(0, current - toRemove.size),
    );
  }, []);

  const rememberTags = useCallback((tags: string[]) => {
    setRecentTags((current) =>
      normalizeTags([...tags, ...current]).slice(0, MAX_RECENT_TAGS),
    );
    setTagOptions((current) => normalizeTags([...current, ...tags]));
  }, []);

  const handleSave = useCallback(
    async (picture: QueuePicture, tags: string[]) => {
      try {
        const saved = await savePictureTags(
          picture.id,
          tags,
          knownTagsRef.current,
        );
        rememberTags(saved);
        removePictures([picture.id]);
        return true;
      } catch (err) {
        notifyError(err, t("errors.actions.saveTags"));
        return false;
      }
    },
    [rememberTags, removePictures, t],
  );

  const handleAdultChange = useCallback(
    async (picture: QueuePicture, isAdult: boolean) => {
      try {
        await patchPictureAdult(isAdult, picture.id);
        setPictures((current) =>
          current.map((p) =>
            p.id === picture.id ? { ...p, adult_content: isAdult } : p,
          ),
        );
      } catch (err) {
        notifyError(err, t("errors.actions.adultFlag"));
      }
    },
    [t],
  );

  const handleDelete = useCallback(
    (picture: QueuePicture) => {
      confirmDialog(modal.confirm, {
        icon: <DeleteOutlined />,
        title: t("confirm.deletePicture"),
        content: t("confirm.deletePictureText"),
        okText: t("confirm.delete"),
        cancelText: t("confirm.cancel"),
        onOk: async () => {
          try {
            await deletePicture(picture.key);
            removePictures([picture.id]);
          } catch (err) {
            notifyError(err, t("errors.actions.deletePicture"));
          }
        },
      });
    },
    [modal, t, removePictures],
  );

  const closeFullscreen = useCallback(() => setOpenedPicture(null), []);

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

  const selectedPictures = pictures.filter((p) => selected.has(p.id));
  const allLoadedSelected =
    pictures.length > 0 && selectedPictures.length === pictures.length;

  // Runs an action on every selected picture; returns the ids it worked for
  const runOnSelection = async (
    action: (picture: QueuePicture) => Promise<unknown>,
    errorContext: string,
  ): Promise<number[]> => {
    setIsBulkRunning(true);
    const results = await Promise.allSettled(selectedPictures.map(action));
    setIsBulkRunning(false);
    const done: number[] = [];
    let failure: unknown = null;
    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        done.push(selectedPictures[index].id);
      } else {
        failure = result.reason;
      }
    });
    if (failure !== null) {
      notifyError(failure, errorContext);
    }
    return done;
  };

  const bulkApproveWithTags = async () => {
    if (!bulkParticipant || selectedPictures.length === 0) {
      return;
    }
    try {
      await createMissingTags(bulkTags, knownTagsRef.current);
    } catch (err) {
      notifyError(err, t("errors.actions.saveTags"));
      return;
    }
    const done = await runOnSelection(
      (picture) =>
        patchPicture(
          withParticipant(
            normalizeTags([...parsePictureTags(picture.tags), ...bulkTags]),
            bulkParticipant,
          ),
          picture.id,
        ),
      t("errors.actions.saveTags"),
    );
    rememberTags(bulkTags);
    removePictures(done);
    setBulkTags([]);
    setBulkParticipant(null);
  };

  const bulkSetAdult = async (isAdult: boolean) => {
    const done = await runOnSelection(
      (picture) => patchPictureAdult(isAdult, picture.id),
      t("errors.actions.adultFlag"),
    );
    const doneIds = new Set(done);
    setPictures((current) =>
      current.map((p) =>
        doneIds.has(p.id) ? { ...p, adult_content: isAdult } : p,
      ),
    );
  };

  const bulkDelete = () => {
    const count = selectedPictures.length;
    confirmDialog(modal.confirm, {
      icon: <DeleteOutlined />,
      title: `${t("confirm.deletePicture")} (${count})`,
      content: t("confirm.deletePictureText"),
      okText: t("confirm.delete"),
      cancelText: t("confirm.cancel"),
      onOk: async () => {
        const done = await runOnSelection(
          (picture) => deletePicture(picture.key),
          t("errors.actions.deletePicture"),
        );
        removePictures(done);
      },
    });
  };

  const isFirstLoad = isLoading && pictures.length === 0;

  return (
    <section className="moderation" aria-label="Moderation queue">
      {contextHolder}
      {openedPicture && (
        <FullscreenPicture picture={openedPicture} onClose={closeFullscreen} />
      )}

      {isFirstLoad && <ModerationLoader />}

      {total !== null && !isFirstLoad && (
        <div className="moderation__toolbar">
          <div className="moderation__title">
            <WarningOutlined />
            {`${total} picture${total === 1 ? "" : "s"} waiting for moderation`}
          </div>
          {pictures.length > 0 && (
            <Button
              size="small"
              onClick={() =>
                setSelected(
                  allLoadedSelected
                    ? new Set()
                    : new Set(pictures.map((p) => p.id)),
                )
              }
            >
              {allLoadedSelected ? "Unselect all" : "Select all loaded"}
            </Button>
          )}
        </div>
      )}

      {selected.size > 0 && (
        <div
          className="moderation__bulkBar"
          role="region"
          aria-label="Bulk actions"
        >
          <span className="moderation__bulkCount">
            {selected.size} selected
          </span>
          <div className="moderation__bulkTags">
            <ParticipantsPicker
              value={bulkParticipant}
              onChange={setBulkParticipant}
              disabled={isBulkRunning}
              ariaLabel="Participants of the selected pictures"
            />
            <TagInput
              value={bulkTags}
              onChange={setBulkTags}
              tagOptions={tagOptions}
              onSubmit={bulkApproveWithTags}
              disabled={isBulkRunning}
              placeholder="Tags for all selected pictures"
              ariaLabel="Tags for the selected pictures"
            />
            <QuickTags
              tags={quickTags}
              value={bulkTags}
              onChange={setBulkTags}
              disabled={isBulkRunning}
            />
          </div>
          <div className="moderation__bulkActions">
            <Button
              type="primary"
              icon={<CheckOutlined />}
              disabled={!bulkParticipant}
              title={
                bulkParticipant ? undefined : "Pick the participants first"
              }
              loading={isBulkRunning}
              onClick={bulkApproveWithTags}
            >
              Tag & approve
            </Button>
            <Button disabled={isBulkRunning} onClick={() => bulkSetAdult(true)}>
              Mark 18+
            </Button>
            <Button
              disabled={isBulkRunning}
              onClick={() => bulkSetAdult(false)}
            >
              Unmark 18+
            </Button>
            <Button
              danger
              icon={<DeleteOutlined />}
              disabled={isBulkRunning}
              onClick={bulkDelete}
            >
              Delete
            </Button>
            <Button type="text" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {pictures.length > 0 && (
        <div className="moderation__grid">
          {pictures.map((picture) => (
            <ModerationCard
              key={picture.id}
              picture={picture}
              tagOptions={tagOptions}
              quickTags={quickTags}
              selected={selected.has(picture.id)}
              onToggleSelect={toggleSelect}
              onOpen={setOpenedPicture}
              onSave={handleSave}
              onDelete={handleDelete}
              onAdultChange={handleAdultChange}
            />
          ))}
        </div>
      )}

      {loadError !== null && (
        <ErrorState
          error={loadError}
          onRetry={() => loadPage(pictures.length === 0)}
          fullPage={false}
        />
      )}

      {!isLoading &&
        loadError === null &&
        total !== null &&
        pictures.length === 0 && (
          <Empty
            className="moderation__empty"
            description="Nothing to moderate: every picture is tagged."
          />
        )}

      <div ref={sentinelRef} className="moderation__sentinel">
        {isLoading && !isFirstLoad && (
          <span className="moderation__loadingMore">
            <LoaderRing /> Loading pictures…
          </span>
        )}
      </div>
    </section>
  );
};
