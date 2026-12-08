import React, { useState } from "react";
import * as stylex from "@stylexjs/stylex";
import closet from "../../data/ClosetData";
import { colors, fonts } from "../../styles/tokens.stylex";

const ALL = "all";
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const FULL_SITE = import.meta.env.DEV ? "/closet/index.html" : "/closet/";
const GROUPS = {
  tees: "tops",
  "tanks-tops": "tops",
  "statement-tops": "tops",
  knits: "tops",
  skirts: "bottoms",
  "shorts-pants": "bottoms",
  bags: "accessories",
  jewelry: "accessories",
};

const sections = closet.reduce((list, section) => {
  const group = GROUPS[section.key];
  if (!group) return [...list, section];
  const existing = list.find((s) => s.key === group);
  if (existing) {
    existing.items = [...existing.items, ...section.items];
    return list;
  }
  return [...list, { key: group, label: group, items: [...section.items] }];
}, []);

const styles = stylex.create({
  wrapper: {
    paddingTop: 92,
    paddingRight: { default: 80, "@media (max-width: 1200px)": 30, "@media (max-width: 767px)": 10 },
    paddingBottom: 60,
    paddingLeft: { default: 80, "@media (max-width: 1200px)": 30, "@media (max-width: 767px)": 10 },
  },
  bookmarks: {
    position: "absolute",
    top: 112,
    left: 0,
    right: 0,
    height: 34,
    display: "flex",
    alignItems: "center",
    gap: 2,
    paddingLeft: 14,
    paddingRight: 14,
    backgroundImage: "none",
    backgroundColor: colors.bgWhite,
    borderBottomWidth: 0.5,
    borderBottomStyle: "solid",
    borderBottomColor: colors.black,
    overflowX: "auto",
    scrollbarWidth: "none",
    whiteSpace: "nowrap",
    zIndex: 99,
  },
  bookmark: {
    flexShrink: 0,
    padding: 0,
    margin: 0,
    borderWidth: 0,
    cursor: "pointer",
  },
  bookmarkFace: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    paddingTop: 3,
    paddingRight: 10,
    paddingBottom: 3,
    paddingLeft: 8,
    borderRadius: 14,
    backgroundColor: { default: "transparent", [stylex.when.ancestor(":hover")]: "#eee" },
    color: colors.black,
    fontFamily: fonts.serif,
    fontStyle: "italic",
    fontSize: 14,
    letterSpacing: 1,
    lineHeight: "18px",
    cursor: "pointer",
  },
  bookmarkLink: {
    textDecoration: "none",
    color: "inherit",
  },
  bookmarkActive: {
    backgroundColor: "#eee",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
    columnGap: 22,
    rowGap: 46,
  },
  item: {
    display: "block",
    color: "inherit",
    textDecoration: "none",
  },
  plainItem: {
    cursor: "default",
  },
  imageBox: {
    height: 160,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  image: {
    maxWidth: "100%",
    maxHeight: "100%",
    objectFit: "contain",
    transitionDuration: "0.3s",
    transitionProperty: "transform",
  },
  nameZoom: {
    transformOrigin: "left top",
    transitionDuration: "0.3s",
    transitionProperty: "transform",
    transform: { default: "translateZ(0)", [stylex.when.ancestor(":hover")]: "scale(1.03)" },
  },
  imageTiltLeft: {
    transform: { default: "translateZ(0)", [stylex.when.ancestor(":hover")]: "scale(1.02) rotate(-2deg)" },
  },
  imageTiltRight: {
    transform: { default: "translateZ(0)", [stylex.when.ancestor(":hover")]: "scale(1.02) rotate(2deg)" },
  },
});

const Closet = () => {
  const [section, setSection] = useState(ALL);
  let number = 0;
  const numbered = sections.map((s) => ({ ...s, items: s.items.map((item) => ({ ...item, n: ++number })) }));
  const items = numbered.filter((s) => section === ALL || s.key === section).flatMap((s) => s.items);

  return (
    <div {...stylex.props(styles.wrapper)}>
      <nav {...stylex.props(styles.bookmarks)} role="tablist" aria-label="Closet sections">
        <a
          href={FULL_SITE}
          target="_blank"
          rel="noopener noreferrer"
          {...stylex.props(stylex.defaultMarker(), styles.bookmark, styles.bookmarkLink)}
        >
          <span {...stylex.props(styles.bookmarkFace)}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path
                d="M5 1.5H1.5v9h9V7 M7 1.5h3.5V5 M10.5 1.5 5.5 6.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.9"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            Site
          </span>
        </a>
        {[{ key: ALL, label: "all" }, ...sections].map((s) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            title={s.label}
            aria-selected={section === s.key}
            onClick={() => setSection(s.key)}
            {...stylex.props(stylex.defaultMarker(), styles.bookmark)}
          >
            <span {...stylex.props(styles.bookmarkFace, section === s.key && styles.bookmarkActive)}>
            <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true">
              <path d="M0.5 1.5h4l1.4 1.5h7.6v8.5h-13z" fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinejoin="round" />
            </svg>
            {capitalize(s.label.split(" / ")[0])}
            </span>
          </button>
        ))}
      </nav>
      <div {...stylex.props(styles.grid)}>
        {items.map((item, index) => {
          const tilt = index % 2 ? styles.imageTiltRight : styles.imageTiltLeft;
          const body = (
            <>
              <div {...stylex.props(styles.imageBox)}>
                {item.image && (
                  <img
                    src={item.image}
                    alt={`${item.brand} ${item.name}`}
                    loading="lazy"
                    decoding="async"
                    draggable="false"
                    {...stylex.props(styles.image, tilt)}
                  />
                )}
              </div>
              <h5 {...stylex.props(styles.nameZoom)}>
                &#40;{item.n}&#41; {item.name} - {item.brand}
              </h5>
            </>
          );
          return item.url ? (
            <a
              key={item.n}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              {...stylex.props(stylex.defaultMarker(), styles.item)}
            >
              {body}
            </a>
          ) : (
            <div key={item.n} {...stylex.props(stylex.defaultMarker(), styles.item, styles.plainItem)}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Closet;
