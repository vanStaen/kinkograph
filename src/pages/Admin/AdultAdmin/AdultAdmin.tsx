import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button, Checkbox, Empty, Spin, Tag, Tooltip } from "antd";
import {
  CheckOutlined,
  CloseOutlined,
  ExpandOutlined,
  LoadingOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import {
  AdultSuspect,
  AdultSuspectReason,
  getAdultSuspects,
  patchAdultChecked,
} from "../../../store/calls/adultSuspects";
import { patchPicturesBulk } from "../../../store/calls/getManagedPictures";
import { parsePictureTags } from "../../../helpers/upload/saveTags";
import { notifyError } from "../../../helpers/notifyError";
import { ErrorState } from "../../../component/ErrorState/ErrorState";
import { FullscreenPicture } from "../Uploader/ModerationQueue/FullscreenPicture";

import "../Uploader/ModerationQueue/ModerationQueue.less";
import "../PicAdmin/PicAdmin.less";
import "./AdultAdmin.less";

/** The pictures changed at once, at most (as the server accepts) */
const MAX_BATCH = 200;

/** Why a picture is suggested, in a few words */
export const describeReason = (reason: AdultSuspectReason): string => {
  switch (reason.type) {
    case "keyword":
      return `Tag "${reason.tag}"`;
    case "tag":
      return `"${reason.tag}": ${reason.adult}/${reason.total} are 18+`;
    case "similar":
      return `${reason.similarity}% like #${reason.id}`;
  }
};

const reasonTooltip = (reason: AdultSuspectReason): string => {
  switch (reason.type) {
    case "keyword":
      return `The tag "${reason.tag}" names explicit content (${reason.word})`;
    case "tag":
      return `${reason.adult} of the ${reason.total} pictures tagged "${reason.tag}" are flagged 18+`;
    case "similar":
      return `Looks like the 18+ picture #${reason.id} (${reason.similarity}% identical fingerprint)`;
  }
};

const scoreColor = (score: number) =>
  score >= 0.9 ? "red" : score >= 0.7 ? "orange" : "gold";

interface AdultSuspectCardProps {
  picture: AdultSuspect;
  selected: boolean;
  busy: boolean;
  onToggleSelect: (id: number) => void;
  onOpen: (picture: AdultSuspect) => void;
  onDecide: (ids: number[], isAdult: boolean) => void;
}

const AdultSuspectCard = ({
  picture,
  selected,
  busy,
  onToggleSelect,
  onOpen,
  onDecide,
}: AdultSuspectCardProps) => {
  const [imageState, setImageState] = useState<"loading" | "loaded" | "error">(
    picture.thumbUrl ? "loading" : "error",
  );
  const tags = parsePictureTags(picture.tags);

  return (
    <div
      className={`picAdminCard${selected ? " picAdminCard--selected" : ""}`}
      data-testid={`adult-suspect-${picture.id}`}
    >
      <div
        className="picAdminCard__thumb"
        onClick={() => onToggleSelect(picture.id)}
      >
        {imageState !== "loaded" && (
          <div className="picAdminCard__placeholder">
            {imageState === "error" ? (
              <CloseOutlined />
            ) : (
              <LoadingOutlined spin />
            )}
          </div>
        )}
        {picture.thumbUrl && imageState !== "error" && (
          <img
            src={picture.thumbUrl}
            alt={`#${picture.id}`}
            loading="lazy"
            className={
              imageState === "loaded" ? "" : "picAdminCard__img--loading"
            }
            onLoad={() => setImageState("loaded")}
            onError={() => setImageState("error")}
          />
        )}
        <Checkbox
          className="picAdminCard__select"
          checked={selected}
          aria-label={`Select picture #${picture.id}`}
          onClick={(e) => e.stopPropagation()}
          onChange={() => onToggleSelect(picture.id)}
        />
        <Tooltip title="Full screen">
          <button
            type="button"
            className="picAdminCard__open"
            aria-label={`Open picture #${picture.id}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(picture);
            }}
          >
            <ExpandOutlined />
          </button>
        </Tooltip>
        <Tooltip title="How likely it is 18+">
          <Tag
            className="adultAdmin__score"
            color={scoreColor(picture.score)}
            aria-label={`Score of picture #${picture.id}`}
          >
            {Math.round(picture.score * 100)}%
          </Tag>
        </Tooltip>
      </div>

      <div className="picAdminCard__body">
        <div className="picAdminCard__name">#{picture.id}</div>
        <ul className="adultAdmin__reasons" aria-label="Why">
          {picture.reasons.map((reason, index) => (
            <Tooltip key={index} title={reasonTooltip(reason)}>
              <li className={`adultAdmin__reason--${reason.type}`}>
                {describeReason(reason)}
              </li>
            </Tooltip>
          ))}
        </ul>
        {tags.length > 0 && (
          <div className="adultAdmin__tags">{tags.join(", ")}</div>
        )}
        <div className="picAdminCard__actions">
          <Button
            size="small"
            danger
            type="primary"
            icon={<CheckOutlined />}
            disabled={busy}
            aria-label={`Mark picture #${picture.id} 18+`}
            onClick={() => onDecide([picture.id], true)}
          >
            18+
          </Button>
          <Button
            size="small"
            disabled={busy}
            aria-label={`Picture #${picture.id} is not 18+`}
            onClick={() => onDecide([picture.id], false)}
          >
            Not 18+
          </Button>
        </div>
      </div>
    </div>
  );
};

/**
 * The admin "+18" tab: the pictures not flagged 18+ that probably should
 * be (from their tags, and their likeness to 18+ pictures), the most likely
 * first. Each one is either flagged 18+, or confirmed not 18+ (then no
 * longer suggested).
 */
export const AdultAdmin = () => {
  const { t } = useTranslation();
  const [pictures, setPictures] = useState<AdultSuspect[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [openedPicture, setOpenedPicture] = useState<AdultSuspect | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setIsLoading(true);
    try {
      const result = await getAdultSuspects();
      if (request !== requestRef.current) return;
      setPictures(result?.pictures ?? []);
      setSelected(new Set());
      setLoadError(null);
    } catch (err) {
      if (request !== requestRef.current) return;
      console.error("Failed to load the suggested 18+ pictures:", err);
      setLoadError(err);
    } finally {
      if (request === requestRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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

  // Flags the pictures 18+, or confirms they are not: either way, they
  // leave the list
  const decide = async (ids: number[], isAdult: boolean) => {
    if (ids.length === 0) return;
    setBusy(true);
    try {
      for (let index = 0; index < ids.length; index += MAX_BATCH) {
        const batch = ids.slice(index, index + MAX_BATCH);
        if (isAdult) {
          await patchPicturesBulk(batch, { isAdult: true });
        } else {
          await patchAdultChecked(batch);
        }
        const done = new Set(batch);
        setPictures((current) => current.filter((p) => !done.has(p.id)));
        setSelected((current) => {
          const next = new Set(current);
          batch.forEach((id) => next.delete(id));
          return next;
        });
      }
    } catch (err) {
      notifyError(err, t("errors.actions.adultFlag"));
    } finally {
      setBusy(false);
    }
  };

  const allSelected =
    pictures.length > 0 && pictures.every((p) => selected.has(p.id));
  const selectedIds = pictures
    .filter((p) => selected.has(p.id))
    .map((p) => p.id);

  return (
    <section className="picAdmin adultAdmin" aria-label="Suggested 18+">
      {openedPicture && (
        <FullscreenPicture
          picture={openedPicture}
          onClose={() => setOpenedPicture(null)}
        />
      )}

      <p className="adultAdmin__intro">
        Pictures not flagged 18+ that probably should be: a tag naming explicit
        content, tags mostly found on 18+ pictures, or a near duplicate of an
        18+ picture. The most likely first.
      </p>

      <div className="picAdmin__toolbar">
        <span className="picAdmin__total">
          {isLoading && pictures.length === 0
            ? "Loading…"
            : `${pictures.length} picture${pictures.length === 1 ? "" : "s"} to check`}
        </span>
        {pictures.length > 0 && (
          <Button
            size="small"
            onClick={() =>
              setSelected(
                allSelected ? new Set() : new Set(pictures.map((p) => p.id)),
              )
            }
          >
            {allSelected ? "Unselect all" : "Select all"}
          </Button>
        )}
        <Button
          size="small"
          icon={<ReloadOutlined />}
          aria-label="Reload"
          onClick={load}
        />
      </div>

      {selected.size > 0 && (
        <div
          className="moderation__bulkBar"
          role="region"
          aria-label="Bulk actions"
        >
          <span className="moderation__bulkCount">
            {selected.size} selected
          </span>
          <div className="moderation__bulkActions">
            <Button
              danger
              type="primary"
              disabled={busy}
              onClick={() => decide(selectedIds, true)}
            >
              Mark 18+
            </Button>
            <Button disabled={busy} onClick={() => decide(selectedIds, false)}>
              Not 18+
            </Button>
            <Button type="text" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {loadError !== null ? (
        <ErrorState error={loadError} onRetry={load} fullPage={false} />
      ) : (
        <Spin spinning={isLoading}>
          {pictures.length > 0 ? (
            <div className="picAdmin__grid">
              {pictures.map((picture) => (
                <AdultSuspectCard
                  key={picture.id}
                  picture={picture}
                  selected={selected.has(picture.id)}
                  busy={busy}
                  onToggleSelect={toggleSelect}
                  onOpen={setOpenedPicture}
                  onDecide={decide}
                />
              ))}
            </div>
          ) : (
            !isLoading && (
              <Empty
                className="picAdmin__empty"
                description="No picture to check: every suspicious picture is flagged 18+."
              />
            )
          )}
        </Spin>
      )}
    </section>
  );
};
