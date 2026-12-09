import React, { useState, useRef, useEffect } from "react";
import { observer } from "mobx-react";
import { Badge, Select, Tooltip } from "antd";
import { SearchOutlined, RollbackOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";

import { pictureStore } from "../../../../store/pictureStore";
import { capitalizeFirstLetter } from "../../../../helpers/capitalizeFirstLetter";

import "./Filter.less";

export const Filter = observer(({ tagInUrl }) => {
  const { Option } = Select;
  const [showTransition, setShowTransition] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const throttling = useRef(false);
  const navigate = useNavigate();

  const handleTagChange = (fitlerArray) => {
    pictureStore.setIsGalleryLoading(true);
    const fitlerArrayCleaned = fitlerArray.map((tag) => {
      return capitalizeFirstLetter(tag);
    });
    pictureStore.setFilter(fitlerArrayCleaned);
  };

  const handleSelectBlur = () => {
    if (pictureStore.filter.length === 0) {
      if (throttling.current === false) {
        throttling.current = true;
        setShowTransition(false);
        setTimeout(() => {
          throttling.current = false;
        }, 500);
      }
    }
  };

  const handleShowFilter = () => {
    if (throttling.current === false) {
      throttling.current = true;
      setShowTransition(!showTransition);
      setTimeout(() => {
        throttling.current = false;
      }, 500);
    }
  };

  useEffect(() => {
    const elementHeader = document.getElementById("galleryHeader__main");
    const elementFilter = document.getElementById("filter__opacity");
    if (elementHeader && elementFilter) {
      if (showTransition) {
        elementHeader.style.height = "128px";
        setTimeout(() => {
          setShowFilter(showTransition);
          elementFilter.style.opacity = "1";
        }, 300);
      } else {
        elementFilter.style.opacity = "0";
        setTimeout(() => {
          setShowFilter(showTransition);
          elementHeader.style.height = "72px";
        }, 300);
      }
    }
  }, [showTransition]);

  const backToHomePageHandler = () => {
    pictureStore.setFilter([]);
    navigate("/");
  };

  return (
    <div
      className="filter__container"
      onFocus={() => {
        pictureStore.setIsTagInputActive(true);
      }}
      onBlur={() => {
        pictureStore.setIsTagInputActive(false);
      }}
    >
      {tagInUrl ? (
        <div className="filter__filterIconContainer">
          <Tooltip title={"Back to main page"} placement="right" open={true}>
            <button
              type="button"
              aria-label="Back to main page"
              className="galleryHeader__iconButton"
              onClick={backToHomePageHandler}
            >
              <RollbackOutlined />
            </button>
          </Tooltip>
        </div>
      ) : (
        <div>
          <div className="filter__filterIconContainer filter__filterIconContainer--sticky">
            <Badge
              count={pictureStore.filter.length}
              offset={[-4, 4]}
              size="small"
              style={{ backgroundColor: "var(--kg-accent)" }}
            >
              <button
                type="button"
                aria-label="Filter by tag"
                aria-expanded={showTransition}
                onClick={handleShowFilter}
                className={`galleryHeader__iconButton${
                  showTransition || pictureStore.filter.length > 0
                    ? " galleryHeader__iconButton--active"
                    : ""
                }`}
              >
                <SearchOutlined />
              </button>
            </Badge>
          </div>
          <div
            id="filter__opacity"
            style={{ opacity: 0, transition: "opacity .3s" }}
          >
            {showFilter && (
              <Select
                allowClear={true}
                mode="multiple"
                defaultValue={pictureStore.filter}
                onChange={handleTagChange}
                onBlur={handleSelectBlur}
                className="filter__selectFilter"
                optionLabelProp="label"
                autoFocus={true}
                filterOption={(inputValue, option) => {
                  // work around to make search case sensitive
                  if (!option.value) {
                    return false;
                  }
                  return String(option.value).includes(
                    capitalizeFirstLetter(inputValue),
                  );
                }}
              >
                {pictureStore.tags.map((tag) => {
                  return (
                    <Option value={tag.tag} label={tag.tag} key={tag.tag}>
                      <div className="demo-option-label-item">
                        {tag.tag} <span className="light">({tag.occur})</span>
                      </div>
                    </Option>
                  );
                })}
              </Select>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
