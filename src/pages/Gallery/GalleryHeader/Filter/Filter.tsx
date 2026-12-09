import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { observer } from "mobx-react";
import { Badge, Tooltip } from "antd";
import {
  CloseOutlined,
  RollbackOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { pictureStore } from "../../../../store/pictureStore";
import { capitalizeFirstLetter } from "../../../../helpers/capitalizeFirstLetter";
import {
  normalize,
  rankTags,
  RankedTag,
} from "../../../../helpers/search/rankTags";

import "./Filter.less";

// Past this many pixels of scrolling, the bar floats over the pictures
const SCROLLED_THRESHOLD = 8;

/** The tag, with the part matching the query emphasized */
const TagLabel = ({ tag, matchIndex, query }) => {
  const length = query.trim().length;
  // Highlight only when the normalized tag lines up with the original one
  if (matchIndex < 0 || length === 0 || normalize(tag).length !== tag.length) {
    return <>{tag}</>;
  }
  return (
    <>
      {tag.slice(0, matchIndex)}
      <mark className="search__match">
        {tag.slice(matchIndex, matchIndex + length)}
      </mark>
      {tag.slice(matchIndex + length)}
    </>
  );
};

export const Filter = observer(({ tagInUrl }: { tagInUrl?: string }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const listboxId = useId();
  const barRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const wantsFocus = useRef(false);

  const [open, setOpen] = useState(pictureStore.filter.length > 0);
  const [focused, setFocused] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  const filter = pictureStore.filter;
  const hasFilter = filter.length > 0;

  const suggestions: RankedTag[] = useMemo(
    () => rankTags(pictureStore.tags ?? [], query, filter),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pictureStore.tags, query, filter],
  );

  const showSuggestions = open && focused;

  // A tag picked elsewhere (the picture overlay) opens the bar, so the
  // active filters can be seen and removed
  useEffect(() => {
    if (hasFilter) setOpen(true);
  }, [hasFilter]);

  // Keep the newest chip and the caret in view
  useEffect(() => {
    const field = fieldRef.current;
    if (field) field.scrollLeft = field.scrollWidth;
  }, [filter.length, open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, filter.length]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > SCROLLED_THRESHOLD);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // "/" opens the search from anywhere in the gallery
  useEffect(() => {
    if (tagInUrl) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest?.("input, textarea, select, [contenteditable]") ||
        pictureStore.showOverlay
      ) {
        return;
      }
      event.preventDefault();
      openSearch();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [tagInUrl]);

  const openSearch = () => {
    // The input is rendered once the bar is open: focused by the effect below
    wantsFocus.current = true;
    setOpen(true);
    inputRef.current?.focus();
  };

  useEffect(() => {
    if (open && wantsFocus.current) inputRef.current?.focus();
    wantsFocus.current = false;
  }, [open]);

  const closeSearch = () => {
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  };

  // New results start at the top of the gallery, not where the reader was
  const applyFilter = (newFilter: string[]) => {
    if (window.scrollY > 0) window.scrollTo({ top: 0, left: 0 });
    pictureStore.setFilter(newFilter);
  };

  const addTag = (tag: string) => {
    const cleaned = capitalizeFirstLetter(tag);
    setQuery("");
    if (!filter.includes(cleaned)) applyFilter([...filter, cleaned]);
    inputRef.current?.focus();
  };

  const removeTag = (tag: string) => {
    applyFilter(filter.filter((selected) => selected !== tag));
  };

  const clearAll = () => {
    setQuery("");
    if (hasFilter) applyFilter([]);
    inputRef.current?.focus();
  };

  const handleToggle = () => {
    if (open) {
      closeSearch();
    } else {
      openSearch();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (suggestions.length) {
          setActiveIndex((index) => (index + 1) % suggestions.length);
        }
        break;
      case "ArrowUp":
        event.preventDefault();
        if (suggestions.length) {
          setActiveIndex(
            (index) => (index - 1 + suggestions.length) % suggestions.length,
          );
        }
        break;
      case "Enter": {
        event.preventDefault();
        const suggestion = suggestions[activeIndex];
        if (suggestion) addTag(suggestion.tag);
        break;
      }
      case "Backspace":
        if (query === "" && hasFilter) {
          event.preventDefault();
          removeTag(filter[filter.length - 1]);
        }
        break;
      case "Escape":
        event.preventDefault();
        if (query) {
          setQuery("");
        } else if (hasFilter) {
          inputRef.current?.blur();
        } else {
          closeSearch();
        }
        break;
    }
  };

  const handleBlur = (event: React.FocusEvent) => {
    // Focus moving inside the bar (to a chip, the clear button) keeps it open
    if (barRef.current?.contains(event.relatedTarget as Node)) return;
    setFocused(false);
    pictureStore.setIsTagInputActive(false);
    if (!hasFilter && !query) setOpen(false);
  };

  const backToHomePageHandler = () => {
    pictureStore.setFilter([]);
    navigate("/");
  };

  if (tagInUrl) {
    return (
      <div className="filter__container">
        <div className="search__bar search__bar--closed">
          <Tooltip title={t("search.backToMain")} placement="right">
            <button
              type="button"
              aria-label={t("search.backToMain")}
              className="galleryHeader__iconButton search__toggle"
              onClick={backToHomePageHandler}
            >
              <RollbackOutlined />
            </button>
          </Tooltip>
        </div>
      </div>
    );
  }

  const activeOptionId =
    showSuggestions && suggestions[activeIndex]
      ? `${listboxId}-option-${activeIndex}`
      : undefined;

  return (
    <div className="filter__container">
      {open && scrolled && (
        // Hides the pictures scrolling under the pinned bar
        <div className="search__scrim" aria-hidden="true" />
      )}
      <div
        ref={barRef}
        role="search"
        className={[
          "search__bar",
          open ? "search__bar--open" : "search__bar--closed",
          scrolled ? "search__bar--scrolled" : "",
          showSuggestions ? "search__bar--suggesting" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onBlur={handleBlur}
      >
        <Badge
          count={open ? 0 : filter.length}
          offset={[-4, 4]}
          size="small"
          style={{ backgroundColor: "var(--kg-accent)" }}
        >
          <button
            type="button"
            aria-label={open ? t("search.close") : t("search.open")}
            aria-expanded={open}
            title={open ? t("search.close") : t("search.openShortcut")}
            onClick={handleToggle}
            className={`galleryHeader__iconButton search__toggle${
              open || hasFilter ? " galleryHeader__iconButton--active" : ""
            }`}
          >
            <SearchOutlined />
          </button>
        </Badge>

        {open && (
          <div
            className="search__field"
            ref={fieldRef}
            onMouseDown={(event) => {
              // A click on the empty part of the field puts the caret in it
              if (event.target === event.currentTarget) {
                event.preventDefault();
                inputRef.current?.focus();
              }
            }}
          >
            {filter.map((tag) => (
              <span className="search__chip" key={tag}>
                <span className="search__chipLabel">{tag}</span>
                <button
                  type="button"
                  className="search__chipRemove"
                  aria-label={t("search.removeTag", { tag })}
                  onClick={() => {
                    removeTag(tag);
                    // The button goes away with the chip: keep the focus
                    inputRef.current?.focus();
                  }}
                >
                  <CloseOutlined />
                </button>
              </span>
            ))}
            <input
              ref={inputRef}
              className="search__input"
              type="text"
              role="combobox"
              aria-label={t("search.label")}
              aria-autocomplete="list"
              aria-expanded={showSuggestions}
              aria-controls={listboxId}
              aria-activedescendant={activeOptionId}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="search"
              placeholder={
                hasFilter
                  ? t("search.placeholderMore")
                  : t("search.placeholder")
              }
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                setFocused(true);
                pictureStore.setIsTagInputActive(true);
              }}
            />
          </div>
        )}

        {open && (hasFilter || query) && (
          <div className="search__aside">
            {hasFilter && !pictureStore.isGalleryLoading && (
              <span className="search__count" aria-live="polite">
                {t("search.results", { count: pictureStore.totalPictures })}
              </span>
            )}
            <button
              type="button"
              className="search__clear"
              aria-label={t("search.clear")}
              title={t("search.clear")}
              onClick={clearAll}
            >
              <CloseOutlined />
            </button>
          </div>
        )}

        {showSuggestions && (
          <div className="search__panel">
            <div className="search__panelTitle">
              {query.trim()
                ? t("search.matching")
                : hasFilter
                  ? t("search.refine")
                  : t("search.popular")}
            </div>
            {suggestions.length ? (
              <ul
                id={listboxId}
                role="listbox"
                aria-label={t("search.label")}
                className="search__options"
              >
                {suggestions.map((suggestion, index) => (
                  <li
                    key={suggestion.tag}
                    id={`${listboxId}-option-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    className={`search__option${
                      index === activeIndex ? " search__option--active" : ""
                    }`}
                    // Keeps the focus in the input
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => addTag(suggestion.tag)}
                  >
                    <span className="search__optionLabel">
                      <TagLabel
                        tag={suggestion.tag}
                        matchIndex={suggestion.matchIndex}
                        query={query}
                      />
                    </span>
                    <span className="search__optionCount">
                      {suggestion.occur}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="search__empty" id={listboxId} role="status">
                {query.trim()
                  ? t("search.noMatch", { query: query.trim() })
                  : t("search.noMore")}
              </div>
            )}
            <div className="search__hint" aria-hidden="true">
              <span>
                <kbd>↑</kbd>
                <kbd>↓</kbd> {t("search.hintNavigate")}
              </span>
              <span>
                <kbd>↵</kbd> {t("search.hintAdd")}
              </span>
              <span>
                <kbd>esc</kbd> {t("search.hintClose")}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
