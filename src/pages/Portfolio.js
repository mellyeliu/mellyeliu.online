import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Tabs, Tab, TabPanel, TabList } from "react-web-tabs";
import { useLocation, useHistory } from "react-router-dom";
import * as stylex from "@stylexjs/stylex";
import BrowserIcons from "../components/portfolio/BrowserIcons";
import Closet from "../components/portfolio/Closet";
import Writeup, { splitWriteupImages } from "../components/portfolio/Writeup";
import { projects, formatProjectDate, getProjectImageUrl } from "../data/PortfolioData";
import { Screen, useDesktopScreen } from "../routes";
import useIsMobile from "../hooks/useIsMobile";
import useMediaQuery from "../hooks/useMediaQuery";
import whenDecoded from "../utils/whenDecoded";
import { colors, fonts, radii, fontSizes } from "../styles/tokens.stylex";

const LOAD_FALLBACK_MS = 4000;
const URL_PREFIX = "C://Users/mellyeliu/Projects/";
const PROJECT_PATH = /^\/portfolio\/projects\/([^/]+)\/?$/;

const TABS = [
  {
    id: "one",
    category: "all",
    path: "/portfolio",
    urlName: "All",
    label: " All ⋆𐙚₊˚⊹♡ ",
    // Shown instead while the star filters All down to favourites.
    selectedUrlName: "Highlights",
    selectedLabel: " Highlights ⋆♡₊˚⊹ ",
  },
  { id: "two", category: "code", path: "/portfolio/code", urlName: "Code", label: " Code ‧<₊˚🔗✩ />₊" },
  { id: "three", category: "design", path: "/portfolio/design", urlName: "Design", label: " Design ‧⊹˚🕊️☽₊⟡⋆" },
  { id: "four", category: "games", path: "/portfolio/games", urlName: "Games", label: " Games ‧₊🎧ྀི☾⋆₊⟡⁺." },
  { id: "five", category: "conversation", path: "/portfolio/convos", urlName: "Conversation", label: " Convos ⁺.💭.˚✩˚⊹‧" },
];
const ALL_TAB = TABS[0];

// Names accepted in the fake URL bar, mapped to their tab.
const URL_BAR_ROUTES = {
  all: ALL_TAB,
  highlights: ALL_TAB,
  selected: ALL_TAB,
  code: TABS[1],
  design: TABS[2],
  games: TABS[3],
  convos: TABS[4],
  conversation: TABS[4],
  conversations: TABS[4],
};

const URL_BAR_REDIRECTS = {
  friends: "https://moments.codes/friends",
};

const CLOSET_PATH = "/portfolio/closet";
const CLOSET_TAB_ID = "closet";
const displayUrl = (url) => {
  const short = url
    .replace(/^https?:\/\/web\.archive\.org\/web\/\d+\//, "")
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/$/, "");
  return short.length > 40 ? short.split(/[/?#]/)[0] : short;
};

const PULSE_FRAMES = [
  { transform: "scale(0.9)" },
  { transform: "scale(0.93)" },
  { transform: "scale(0.9)" },
];

const startPulse = (event) => {
  const img = event.currentTarget.querySelector("img");
  if (!img?.animate) return;
  img.pulse?.cancel();
  img.pulse = img.animate(PULSE_FRAMES, { duration: 1400, iterations: Infinity, easing: "ease-in-out" });
};

const stopPulse = (event) => {
  const img = event.currentTarget.querySelector("img");
  if (!img?.pulse) return;
  const current = getComputedStyle(img).transform;
  img.pulse.cancel();
  img.pulse = img.animate([{ transform: current }, { transform: "scale(0.9)" }], {
    duration: 450,
    easing: "ease-out",
  });
};

const LINK_LABELS = { "digital-nostalgia": "Read here" };

const LIGHT_CAROUSELS = new Set(["childhood-convos", "dreamland", "digital-nostalgia", "moments", "cyberhug-collective"]);
const COVER_IMAGE = "/boygame/05-zine.webp";
const FILL_IMAGES = ["/boygame/02-handhelds.webp"];
const CONTAIN_IMAGES = ["/boygame/06-poster.webp", "/ao3-is-down/01-shutdown-tribute.png", "/ao3-is-down/02-fanfic-ships.png"];
const MOMENTS_SCREENSHOTS = ["/moments/01-game.webp", "/moments/03-hot-carl.webp"];
const BOIL_FRAMES = [2, 9, 17];
const lineBoil = stylex.keyframes({
  "0%": { filter: "url(#moments-boil-2)" },
  "33%": { filter: "url(#moments-boil-9)" },
  "66%": { filter: "url(#moments-boil-17)" },
  "100%": { filter: "url(#moments-boil-2)" },
});
const FULL_BLEED = new Set(["moments", "digital-nostalgia"]);
const FIT_CAROUSELS = new Set(["digital-nostalgia", "love-love-love", "cyberhug-collective"]);
const HOME_PREFIX = "C://Users/mellyeliu/";
const CLOSET_URL = `${HOME_PREFIX}Closet`;

const URL_BAR_SUGGESTIONS = [
  { name: "all", label: "All", prefix: URL_PREFIX },
  { name: "highlights", label: "Highlights", prefix: URL_PREFIX },
  { name: "code", label: "Code", prefix: URL_PREFIX },
  { name: "design", label: "Design", prefix: URL_PREFIX },
  { name: "games", label: "Games", prefix: URL_PREFIX },
  { name: "convos", label: "Conversation", prefix: URL_PREFIX },
  { name: "closet", label: "Closet", prefix: HOME_PREFIX },
];

const slugify = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const WRITEUPS = Object.fromEntries(
  Object.entries(
    import.meta.glob("../content/projects/*.md", { query: "?raw", import: "default", eager: true })
  ).map(([path, text]) => [path.split("/").pop().replace(/\.md$/, ""), text])
);

const PROJECTS = projects.map((project) => {
  const slug = project.slug || slugify(project.title);
  return { ...project, slug, writeup: WRITEUPS[slug] || null };
});

const isClosetPath = (pathname) => pathname === CLOSET_PATH || pathname === `${CLOSET_PATH}/`;

const getTabFromPath = (pathname, projectSlug) => {
  if (projectSlug) return `project-${projectSlug}`;
  if (isClosetPath(pathname)) return CLOSET_TAB_ID;
  const tab = TABS.find((t) => t.path === pathname || `${t.path}/` === pathname);
  return (tab || ALL_TAB).id;
};

// Pinned projects first, then in-progress work, then newest first. Sort is
// stable, so projects with the same dates keep their order in PortfolioData.
const dateKey = (p) => `${p.pinned ? 1 : 0}:${p.endDate === "present" ? 1 : 0}:${p.sortDate ?? p.date}`;
const byNewest = (a, b) => dateKey(b).localeCompare(dateKey(a));

const getVisibleProjects = (category, favouritesOnly) => {
  let list = category === "all" ? PROJECTS : PROJECTS.filter((p) => p.type.includes(category));
  if (favouritesOnly) list = list.filter((p) => p.favourite);
  return [...list].sort(byNewest);
};

const loadImage = (url) =>
  new Promise((resolve) => {
    const image = new Image();
    image.fetchPriority = "high";
    image.decoding = "async";
    const finish = () => {
      image.onload = null;
      image.onerror = null;
      resolve();
    };
    image.onload = () => whenDecoded(image, finish);
    image.onerror = finish;
    image.src = url;
  });

function TabOutline({ tabId, first = false }) {
  const outlineId = `portfolio-tab-outline-${tabId}`;
  const maskId = `${outlineId}-mask`;

  return (
    <svg className="portfolio-tab-outline" aria-hidden="true" viewBox="0 0 188 50" preserveAspectRatio="none">
      <defs>
        <path id={outlineId} d="M 3.5 49.75 C 9.5 49.75 10.5 42.9 12 36 L 17 13 C 19 4 21 0.5 31 0.5 H 157 C 167 0.5 169 4 171 13 L 176 36 C 177.5 42.9 178.5 49.75 184.5 49.75" />
        {!first && (
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="188" height="50">
            <rect width="188" height="50" fill="white" stroke="none" />
            <use href={`#${outlineId}`} transform="translate(-158 0)" fill="black" stroke="black" />
          </mask>
        )}
      </defs>
      <use className="portfolio-tab-inactive-outline" href={`#${outlineId}`} mask={first ? undefined : `url(#${maskId})`} />
      <rect className="portfolio-tab-divider-cover" x="3.5" y="49" width="181" height="2" />
      <use className="portfolio-tab-active-outline" href={`#${outlineId}`} />
    </svg>
  );
}

const DOCK_WIDTH = 245;
const DOCK_HEIGHT = 33;

const styles = stylex.create({
  hvrGrow: {
    display: "block",
  },
  urlBarContainer: {
    width: "100%",
    display: "flex",
    flexWrap: "nowrap",
    borderTopWidth: 0,
    borderBottomWidth: 0.5,
    borderStyle: "solid",
    borderColor: colors.black,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    height: 60,
    justifyContent: "center",
    position: "absolute",
    top: 60,
    backgroundImage: "none",
    backgroundColor: colors.bgWhite,
    zIndex: 100,
    left: 0,
  },
  urlBarRaised: {
    zIndex: 300000,
  },
  urlBarJoined: {
    borderBottomWidth: 0,
    height: 52,
  },
  backHoverCircle: (left) => ({
    position: "absolute",
    top: 15,
    left: left,
    width: 30,
    height: 30,
    borderRadius: radii.full,
    backgroundImage: "none",
    backgroundColor: "#eee",
    zIndex: -100,
  }),
  navPadding: {
    padding: 18,
    flexShrink: 0,
    whiteSpace: "nowrap",
  },
  historyArrow: {
    cursor: "pointer",
    fill: "#111",
    transition: "background-color 0.3s ease",
  },
  spacer: {
    width: 15,
  },
  spacerLarge: {
    width: 10,
  },
  historyArrowDisabled: {
    cursor: "default",
    fill: "#bbb",
  },
  refreshContainer: {
    height: 30,
    top: 18,
    position: "absolute",
    width: 20,
    display: "inline-block",
    marginLeft: -4,
    marginRight: 10,
  },
  refreshIcon: {
    cursor: "pointer",
  },
  urlInputContainer: {
    flexGrow: 1,
    borderWidth: 0.5,
    borderStyle: "solid",
    borderColor: colors.black,
    letterSpacing: 2,
    marginTop: 15,
    marginRight: 20,
    marginBottom: 15,
    marginLeft: 25,
    height: 30,
    float: "right",
    color: colors.black,
    fontFamily: fonts.serif,
    fontStyle: "italic",
    paddingLeft: 20,
    paddingRight: 40,
    borderRadius: radii.xl,
    position: "relative",
  },
  urlInput: {
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "transparent",
    backgroundImage: "none",
    backgroundColor: "transparent",
    padding: 0,
    margin: 0,
    fontFamily: fonts.serif,
    outline: "none",
    color: "inherit",
    font: "inherit",
    cursor: "text",
    width: "100%",
  },
  iconButton: {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: 22,
    width: 22,
    padding: 0,
    margin: 0,
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "transparent",
    backgroundImage: "none",
    backgroundColor: "transparent",
    color: colors.black,
    cursor: "pointer",
    fontStyle: "normal",
    lineHeight: 1,
  },
  favouriteButton: {
    right: 8,
    fontSize: "1.2em",
  },
  // The heading font uses old-style numerals that sit at x-height, so the
  // uppercase month words are shrunk to match them. Bolder so the smaller
  // text keeps the same visual weight as the title.
  dateWord: {
    fontSize: "0.68em",
    fontWeight: 700,
  },
  emptyState: {
    paddingTop: 40,
    textAlign: "center",
    fontFamily: fonts.serif,
    fontStyle: "italic",
  },
  momentsProjectImage: {
    filter: "brightness(0.98) contrast(1.085)",
  },
  projectImage: {
    display: "block",
    width: "100%",
    height: 200,
    objectFit: "contain",
    objectPosition: "left center",
    transform: "scale(0.9)",
    backfaceVisibility: "hidden",
    transitionDuration: "0.3s",
    transitionProperty: "transform",
  },
  pageGlyph: {
    display: "inline-flex",
    verticalAlign: "-1px",
    marginLeft: -3,
    marginRight: 1,
    padding: 0,
    borderWidth: 0,
    cursor: "pointer",
    position: "relative",
    zIndex: 2,
  },
  roundFace: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 20,
    height: 20,
    borderRadius: radii.full,
    color: colors.black,
    backgroundColor: {
      default: "transparent",
      [stylex.when.ancestor(":hover")]: "#eee",
      [stylex.when.ancestor(":focus-visible")]: "#eee",
    },
  },
  glyphFace: {
    width: 16,
    height: 16,
    backgroundColor: "transparent",
  },
  writeupBar: {
    position: "relative",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-start",
    height: 32,
    paddingLeft: 16,
    paddingRight: 96,
    borderBottomWidth: 0.5,
    borderBottomStyle: "solid",
    borderBottomColor: colors.black,
    color: colors.black,
    fontFamily: fonts.serif,
    fontWeight: 500,
    fontSize: 13,
    letterSpacing: 1,
    textTransform: "uppercase",
    lineHeight: "32px",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    touchAction: "none",
    backgroundImage: "none",
    backgroundColor: "rgb(228, 228, 228)",
  },
  writeupBarClose: {
    position: "absolute",
    top: "50%",
    right: 8,
    transform: "translateY(-50%)",
    display: "flex",
    padding: 0,
    borderWidth: 0,
    cursor: "pointer",
  },
  writeupBarMinimize: {
    right: 58,
  },
  writeupBarMaximize: {
    right: 33,
  },
  writeupBarCloseFace: {
    width: 24,
    height: 24,
    fontFamily: "sans-serif",
    fontStyle: "normal",
    fontSize: 17,
    lineHeight: "24px",
    backgroundColor: {
      default: "transparent",
      [stylex.when.ancestor(":hover")]: "rgb(210, 210, 210)",
    },
  },
  writeupScrim: {
    position: "fixed",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 200000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 12,
    paddingBottom: 42,
    paddingLeft: 20,
    paddingRight: 20,
    backgroundImage: "none",
    backgroundColor: "transparent",
    pointerEvents: "none",
  },
  writeupScrimMaximized: {
    top: 120,
    bottom: { default: 63, "@media (max-width: 860px)": 0 },
    paddingTop: 0,
    paddingRight: 0,
    paddingBottom: 0,
    paddingLeft: 0,
  },
  writeupScrimMinimized: {
    alignItems: "flex-end",
    justifyContent: "flex-end",
    paddingRight: 0,
    paddingBottom: { default: 63, "@media (max-width: 860px)": 0 },
  },
  writeupBoxMinimized: {
    width: `min(${DOCK_WIDTH}px, 100vw)`,
    height: DOCK_HEIGHT,
    minWidth: 0,
    minHeight: 0,
    cursor: "auto",
  },
  writeupDockJoin: {
    borderRightWidth: 0,
  },
  writeupBarMinimized: {
    height: "100%",
    borderBottomWidth: 0,
  },
  writeupBarReopen: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    borderWidth: 0,
    cursor: "pointer",
    textAlign: "left",
    backgroundColor: {
      default: "rgb(228, 228, 228)",
      ":hover": "rgb(218, 218, 218)",
    },
  },
  writeupBoxMaximized: {
    width: "100%",
    height: "100%",
    maxWidth: "100%",
    minWidth: 0,
    minHeight: 0,
    borderTopWidth: 0.5,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderLeftWidth: 0,
    cursor: "auto",
  },
  carouselMaximized: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minHeight: 0,
  },
  carouselMaximizedDark: {
    backgroundColor: "#000",
  },
  writeupTextMaximized: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: "auto",
    maxHeight: "24%",
    gap: 6,
    paddingTop: 12,
    paddingBottom: 9,
  },
  writeupBox: {
    pointerEvents: "auto",
    position: "relative",
    width: "min(270px, calc(100vw - 40px))",
    maxHeight: "100%",
    minWidth: 240,
    minHeight: 130,
    maxWidth: "calc(100vw - 40px)",
    overflow: "hidden",
    paddingTop: 0,
    paddingRight: 0,
    paddingBottom: 0,
    paddingLeft: 0,
    display: "flex",
    flexDirection: "column",
    backgroundImage: "none",
    backgroundColor: colors.bgWhite,
    borderWidth: 0.5,
    borderStyle: "solid",
    borderColor: colors.black,
    cursor: "grab",
  },
  resizeHandle: {
    position: "absolute",
    zIndex: 2,
    touchAction: "none",
  },
  resizeSide: {
    top: 33,
    bottom: 8,
    width: 7,
    cursor: "ew-resize",
  },
  resizeLeft: {
    left: 0,
  },
  resizeRight: {
    right: 0,
  },
  resizeBottom: {
    left: 0,
    right: 20,
    bottom: 0,
    height: 8,
    cursor: "ns-resize",
  },
  resizeCorner: {
    bottom: 0,
    right: 0,
    width: 20,
    height: 20,
    cursor: "nwse-resize",
    backgroundImage: "linear-gradient(135deg, transparent 64%, #777 65%, #777 69%, transparent 70%, transparent 78%, #777 79%, #777 83%, transparent 84%)",
  },
  writeupBoxWide: {
    width: "min(360px, calc(100vw - 40px))",
    paddingTop: 0,
    paddingRight: 0,
    paddingBottom: 0,
    paddingLeft: 0,
  },
  carousel: {
    position: "relative",
    touchAction: "pan-y pinch-zoom",
    flexShrink: 0,
    height: { default: "min(225px, 30vh)", "@media (max-width: 600px)": 128 },
    backgroundImage: "none",
    backgroundColor: "#0b0b0b",
    borderBottomWidth: 0.5,
    borderBottomStyle: "solid",
    borderBottomColor: colors.black,
    overflow: "hidden",
  },
  momentsCarousel: {
    aspectRatio: "5 / 3",
    height: "auto",
  },
  momentsScreenshot: {
    transform: "scale(1.09)",
  },
  lineBoil: {
    animationName: lineBoil,
    animationDuration: "420ms",
    animationTimingFunction: "steps(1, end)",
    animationIterationCount: "infinite",
  },
  filterDefinitions: {
    position: "absolute",
    width: 0,
    height: 0,
    pointerEvents: "none",
  },
  carouselLast: {
    borderBottomWidth: 0,
  },
  writeupBarTitle: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    letterSpacing: {
      default: "inherit",
      ":hover": "2px",
    },
    transition: {
      default: "letter-spacing 160ms ease",
      "@media (prefers-reduced-motion: reduce)": "none",
    },
  },
  writeupBarLink: {
    display: "flex",
    minWidth: 0,
    gap: 4,
    color: "inherit",
    textDecoration: "none",
  },
  carouselFit: {
    height: "auto",
  },
  carouselImageFit: {
    height: "auto",
  },
  carouselImageFill: {
    objectFit: "cover",
  },
  carouselImageCover: {
    objectFit: "cover",
    objectPosition: "top",
  },
  carouselLayers: {
    position: "absolute",
    inset: 0,
  },
  carouselLayer: {
    position: "absolute",
    inset: 0,
  },
  carouselStack: {
    display: "grid",
    alignItems: "center",
  },
  carouselStackImage: {
    gridArea: "1 / 1",
  },
  carouselStackHidden: {
    visibility: "hidden",
  },
  carouselImagePadY: {
    paddingTop: 5,
    paddingBottom: 5,
  },
  carouselImage: {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "contain",
    pointerEvents: "none",
  },
  carouselArrow: {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    display: "flex",
    padding: 0,
    borderWidth: 0,
    cursor: "pointer",
    zIndex: 1,
  },
  writeupVisit: {
    margin: 0,
    fontFamily: "opensans-light, sans-serif",
    fontSize: 11,
    lineHeight: "18px",
    color: "#000",
  },
  carouselLight: {
    backgroundColor: "#fff",
  },
  carouselImageLight: {
    boxSizing: "border-box",
    paddingLeft: { default: 36, "@media (max-width: 600px)": 18 },
    paddingRight: { default: 36, "@media (max-width: 600px)": 18 },
  },
  carouselDotLight: {
    borderColor: "#424242",
  },
  carouselDotLightActive: {
    backgroundColor: "#d6d6d6",
  },
  carouselChevron: {
    display: "block",
    paddingTop: 0,
    paddingRight: 6,
    paddingBottom: 4,
    paddingLeft: 6,
    color: "#fff",
    WebkitTextStroke: "0.25px rgba(0, 0, 0, 0.55)",
    fontFamily: fonts.serif,
    fontSize: 22,
    fontWeight: 300,
    lineHeight: 1,
    textShadow: "0 0 1px rgba(0, 0, 0, 0.35)",
  },
  carouselPrev: {
    left: 10,
  },
  carouselNext: {
    right: 10,
  },
  carouselDots: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 10,
    display: "flex",
    justifyContent: "center",
    gap: 2,
    zIndex: 1,
  },
  carouselDot: {
    display: "flex",
    padding: 4,
    borderWidth: 0,
    cursor: "pointer",
  },
  carouselDotFace: {
    boxSizing: "border-box",
    width: 7,
    height: 7,
    borderRadius: radii.full,
    borderWidth: 0.75,
    borderStyle: "solid",
    borderColor: "#fff",
    backgroundColor: "transparent",
  },
  carouselDotActive: {
    backgroundColor: "#d6d6d6",
  },
  writeupText: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    flexGrow: 1,
    minHeight: 0,
    overflowY: "auto",
    paddingTop: { default: 22, "@media (max-width: 600px)": 18 },
    paddingRight: 30,
    paddingBottom: 28,
    paddingLeft: { default: 26, "@media (max-width: 600px)": 30 },
    scrollbarWidth: "thin",
    overscrollBehavior: "none",
  },
  writeupBoxDragging: {
    cursor: "grabbing",
    userSelect: "none",
  },
  madeWith: {
    paddingTop: 8,
  },
  projectLink: {
    display: "block",
    cursor: "pointer",
  },
  projectNoLink: {
    cursor: "default",
  },
  tabList: {
    display: "flex",
    flexWrap: "nowrap",
    alignItems: "center",
    gap: 0,
  },
  tabSpacer: {
    height: 5,
  },
  projectTab: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    paddingRight: 16,
    paddingLeft: 16,
    whiteSpace: "nowrap",
  },
  projectTabTitle: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  cyberhugTabTitle: {
    maxWidth: 125,
  },
  projectTabHeart: {
    marginInline: -2,
  },
  urlInputOpen: {
    position: "relative",
    top: 2,
  },
  urlInputContainerOpen: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomColor: "transparent",
    backgroundImage: "none",
    backgroundColor: colors.bgWhite,
    boxShadow: "0 2px 14px rgba(0, 0, 0, 0.14)",
    zIndex: 300,
  },
  suggestions: {
    position: "absolute",
    top: "100%",
    left: -0.5,
    right: -0.5,
    margin: 0,
    paddingTop: 1,
    paddingRight: 0,
    paddingBottom: 0,
    paddingLeft: 0,
    overflow: "hidden",
    listStyle: "none",
    backgroundImage: "none",
    backgroundColor: colors.bgWhite,
    borderWidth: 0.5,
    borderTopWidth: 0,
    borderStyle: "solid",
    borderColor: colors.black,
    borderBottomLeftRadius: radii.xl,
    borderBottomRightRadius: radii.xl,
    boxShadow: "0 10px 14px rgba(0, 0, 0, 0.14)",
    clipPath: "inset(0 -20px -20px -20px)",
    zIndex: 300,
    letterSpacing: "normal",
  },
  suggestionPrefix: {
    opacity: 0.45,
  },
  suggestion: {
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    paddingTop: 4,
    paddingRight: 20,
    paddingBottom: 4,
    paddingLeft: 20,
    margin: 0,
    cursor: "pointer",
    lineHeight: "22px",
  },
  suggestionActive: {
    backgroundImage: "none",
    backgroundColor: "#eee",
  },
  closeButton: {
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "transparent",
    backgroundImage: "none",
    backgroundColor: "transparent",
    paddingTop: 0,
    paddingRight: 6,
    paddingBottom: 0,
    paddingLeft: 6,
    borderRadius: radii.sm,
    cursor: "pointer",
    fontSize: fontSizes.sm,
    lineHeight: "18px",
    color: "inherit",
    position: "relative",
    right: 0,
  },
});

const CarouselMedia = ({ item, active, playing, near, loadPreview, loop, onAdvance, className }) => {
  const video = useRef(null);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (playing) {
      if (el.ended) el.currentTime = 0;
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [playing]);

  useEffect(() => {
    if (onAdvance && video.current?.ended) onAdvance();
  }, [onAdvance]);

  if (item.type !== "video") {
    return (
      <img
        src={loadPreview ? item.src : undefined}
        alt={item.alt}
        aria-hidden={!active}
        draggable="false"
        decoding="async"
        fetchPriority={active ? "high" : "low"}
        {...className}
      />
    );
  }
  return (
    <video
      ref={video}
      poster={loadPreview ? item.poster : undefined}
      aria-label={item.alt}
      aria-hidden={!active}
      muted
      loop={loop}
      onEnded={onAdvance}
      playsInline
      preload={active ? "auto" : near ? "metadata" : "none"}
      {...className}
    >
      <source src={item.src} type="video/mp4" />
    </video>
  );
};

const MediaLightbox = ({ item, onClose }) => {
  const dialog = useRef(null);
  const src = item.largeSrc ?? item.src;

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="portfolio-lightbox"
      aria-label={`Enlarged view of ${item.alt}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {item.type === "video" ? (
        <video src={src} poster={item.poster} aria-label={item.alt} controls autoPlay muted playsInline />
      ) : (
        <img src={src} alt={item.alt} />
      )}
    </dialog>
  );
};

const prefetched = new Set();
const prefetchWriteup = (project, onIntent = false) => {
  if (!project?.writeup) return;
  const connection = navigator.connection;
  if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? "")) return;

  const items = splitWriteupImages(project.writeup).images;
  items.slice(0, onIntent ? 3 : 1).forEach((item) => {
    const src = item.type === "video" ? item.poster : item.src;
    if (prefetched.has(src)) return;
    prefetched.add(src);
    const img = new Image();
    img.fetchPriority = "low";
    img.decoding = "async";
    img.onerror = () => prefetched.delete(src);
    img.src = src;
  });

  const first = items[0];
  if (!onIntent || first?.type !== "video" || prefetched.has(first.src)) return;
  prefetched.add(first.src);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.addEventListener("error", () => prefetched.delete(first.src), { once: true });
  video.src = first.src;
};

const WriteupWindow = ({ project, start, z, isTop, maximized, minimized, dockColumn, dockRow, onMaximize, onMinimize, onClose, onFocus }) => {
  const [slide, setSlide] = useState(0);
  const [enlarged, setEnlarged] = useState(false);
  const [carouselHovered, setCarouselHovered] = useState(false);
  const swipeStart = useRef(null);
  const [offset, setOffset] = useState(start);
  const [dragging, setDragging] = useState(false);
  const [size, setSize] = useState(null);
  const drag = useRef(null);
  const parts = useMemo(() => splitWriteupImages(project.writeup), [project]);

  const showCarouselDescription = maximized && Boolean(parts.body.trim());
  const isMoments = project.slug === "moments";
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const fitCarousel = !maximized && !size && FIT_CAROUSELS.has(project.slug);
  const slidePath = parts.images[slide]?.src ?? "";
  const slideCount = parts.images.length;
  const canAutoplay = slideCount > 1 && isTop && !minimized && !enlarged && !reduceMotion;
  const canAdvance = canAutoplay && !carouselHovered;
  const advanceSlide = useCallback(() => {
    setSlide((current) => current === slide ? (current + 1) % slideCount : current);
  }, [slide, slideCount]);

  useEffect(() => {
    if (!canAdvance || parts.images[slide]?.type === "video") return undefined;
    const timer = window.setTimeout(advanceSlide, 5000);
    return () => window.clearTimeout(timer);
  }, [advanceSlide, canAdvance, parts, slide]);

  const finishSwipe = (event) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || slideCount < 2 || event.touches.length) return;
    const touch = [...event.changedTouches].find(({ identifier }) => identifier === start.identifier);
    if (!touch) return;
    const dx = touch.clientX - start.clientX;
    const dy = touch.clientY - start.clientY;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    setSlide((current) => (current + (dx < 0 ? 1 : -1) + slideCount) % slideCount);
  };

  const lightCarousel = LIGHT_CAROUSELS.has(project.slug) &&
    !(maximized && isMoments) &&
    !(maximized && project.slug === "cyberhug-collective" && slidePath.endsWith("/02-between-friends.gif"));


  useEffect(() => {
    if (!isTop || enlarged) return undefined;
    const count = minimized ? 0 : parts.images.length;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (count > 1 && event.key === "ArrowRight") setSlide((i) => (i + 1) % count);
      if (count > 1 && event.key === "ArrowLeft") setSlide((i) => (i - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isTop, minimized, enlarged, parts, onClose]);

  const dragHandlers = {
    onPointerDown: (event) => {
      if (maximized || minimized || event.button !== 0) return;
      const box = event.currentTarget;
      const rect = box.getBoundingClientRect();
      const resizeEdge = event.target.closest("[data-resize-handle]")?.dataset.resizeHandle;
      if (event.target.closest("a, button, [data-writeup-text]")) return;
      if (event.pointerType === "touch" && !resizeEdge && !event.target.closest("[data-drag-handle]")) return;
      event.preventDefault();
      box.setPointerCapture(event.pointerId);
      const zoom = rect.width / box.offsetWidth || 1;
      const width = rect.width / zoom;
      const height = rect.height / zoom;
      const headerHeight = box.querySelector("[data-drag-handle]").getBoundingClientRect().height / zoom;
      const carouselHeight = (box.querySelector("[data-writeup-carousel]")?.getBoundingClientRect().height ?? 0) / zoom;
      const contentRatio = (height - headerHeight) / width;
      const centerX = rect.left + rect.width / 2;
      const availableWidth = resizeEdge === "left" ? rect.right :
        resizeEdge === "bottom" ? 2 * Math.min(centerX, window.innerWidth - centerX) :
        window.innerWidth - rect.left;
      const scrim = box.parentElement;
      const padding = getComputedStyle(scrim);
      const availableHeight = scrim.clientHeight - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom);
      drag.current = {
        id: event.pointerId,
        resizeEdge,
        width,
        height,
        headerHeight,
        carouselHeight,
        contentRatio,
        maxWidth: Math.min(
          availableWidth / zoom,
          scrim.clientWidth - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight),
          (Math.min(availableHeight, (window.innerHeight - Math.max(0, rect.top)) / zoom) - headerHeight) / contentRatio
        ),
        x: event.clientX,
        y: event.clientY,
        start: offset,
        top: rect.top,
        scale: zoom,
      };
      setDragging(!resizeEdge);
    },
    onPointerMove: (event) => {
      const current = drag.current;
      if (!current || current.id !== event.pointerId) return;
      if (current.resizeEdge) {
        const { resizeEdge, width, height, headerHeight, carouselHeight, contentRatio: ratio, maxWidth, scale } = current;
        const dx = (event.clientX - current.x) / scale;
        const dy = (event.clientY - current.y) / scale;
        const deltaWidth = {
          left: -dx,
          right: dx,
          bottom: dy / ratio,
          corner: (dx + dy * ratio) / (1 + ratio ** 2),
        }[resizeEdge];
        const projectedWidth = width + deltaWidth;
        const minWidth = Math.min(maxWidth, Math.max(240, (130 - headerHeight) / ratio));
        const nextWidth = Math.max(minWidth, Math.min(maxWidth, projectedWidth));
        const nextHeight = headerHeight + nextWidth * ratio;
        setSize({ width: nextWidth, height: nextHeight, carouselHeight: carouselHeight * nextWidth / width });
        setOffset({
          x: current.start.x + { left: -1, right: 1, bottom: 0, corner: 1 }[resizeEdge] * (nextWidth - width) / 2,
          y: current.start.y + (nextHeight - height) / 2,
        });
        return;
      }
      const minY = current.start.y - current.top / current.scale;
      setOffset({
        x: current.start.x + (event.clientX - current.x) / current.scale,
        y: Math.max(minY, current.start.y + (event.clientY - current.y) / current.scale),
      });
    },
    onPointerUp: () => {
      drag.current = null;
      setDragging(false);
    },
    onPointerCancel: () => {
      drag.current = null;
      setDragging(false);
    },
  };

  return (
    <div
      style={{ zIndex: 200000 + z, transform: minimized ? `translate(-${dockColumn * DOCK_WIDTH}px, -${dockRow * DOCK_HEIGHT}px)` : undefined }}
      {...stylex.props(styles.writeupScrim, maximized && styles.writeupScrimMaximized, minimized && styles.writeupScrimMinimized)}
    >
      <div
        role="dialog"
        aria-label={`About ${project.title}`}
        onPointerDownCapture={onFocus}
        {...dragHandlers}
        style={maximized || minimized ? undefined : { width: size?.width, height: size?.height, transform: `translate(${offset.x}px, ${offset.y}px)` }}
        {...stylex.props(
          styles.writeupBox,
          parts.images.length > 0 && styles.writeupBoxWide,
          maximized && styles.writeupBoxMaximized,
          minimized && styles.writeupBoxMinimized,
          minimized && dockColumn > 0 && styles.writeupDockJoin,
          dragging && styles.writeupBoxDragging
        )}
      >
        <div data-drag-handle {...stylex.props(styles.writeupBar, minimized && styles.writeupBarMinimized)}>
          {minimized ? (
            <button
              type="button"
              aria-label={`Reopen ${project.title}`}
              onClick={() => onMinimize(false)}
              {...stylex.props(styles.writeupBar, styles.writeupBarReopen)}
            >
              <span {...stylex.props(styles.writeupBarTitle)}>{project.title}</span>
            </button>
          ) : project.url ? (
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              {...stylex.props(styles.writeupBarLink)}
            >
              <span {...stylex.props(styles.writeupBarTitle)}>{project.title}</span>
              <span aria-hidden="true">↗</span>
            </a>
          ) : (
            <span {...stylex.props(styles.writeupBarTitle)}>{project.title}</span>
          )}
          <button
            type="button"
            aria-label={minimized ? "Show window" : "Minimize window"}
            onClick={() => onMinimize(!minimized)}
            {...stylex.props(stylex.defaultMarker(), styles.writeupBarClose, styles.writeupBarMinimize)}
          >
            <span {...stylex.props(styles.roundFace, styles.writeupBarCloseFace)}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="0.75">
                <path d="M2 8.5h8" />
              </svg>
            </span>
          </button>
          <button
            type="button"
            aria-label={maximized ? "Restore window" : "Maximize window"}
            onClick={onMaximize}
            {...stylex.props(stylex.defaultMarker(), styles.writeupBarClose, styles.writeupBarMaximize)}
          >
            <span {...stylex.props(styles.roundFace, styles.writeupBarCloseFace)}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="0.75">
                {maximized ? (
                  <path d="M4.5 2.5v-1h6v6h-1m-8-3h6v6h-6z" />
                ) : (
                  <rect x="1.5" y="1.5" width="9" height="9" />
                )}
              </svg>
            </span>
          </button>
          <button
            type="button"
            aria-label="Close"
            autoFocus
            onClick={() => onClose()}
            {...stylex.props(stylex.defaultMarker(), styles.writeupBarClose)}
          >
            <span {...stylex.props(styles.roundFace, styles.writeupBarCloseFace)}>
              <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
                <path d="M1 1l9 9M10 1l-9 9" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
              </svg>
            </span>
          </button>
        </div>
        {minimized ? null : parts.images.length > 0 ? (
          <>
            {isMoments && !reduceMotion && (
              <svg aria-hidden="true" {...stylex.props(styles.filterDefinitions)}>
                <defs>
                  {BOIL_FRAMES.map((seed) => (
                    <filter key={seed} id={`moments-boil-${seed}`} x="-2%" y="-2%" width="104%" height="104%">
                      <feTurbulence type="fractalNoise" baseFrequency="0.04 0.07" numOctaves="2" seed={seed} />
                      <feDisplacementMap in="SourceGraphic" scale="2.5" xChannelSelector="R" yChannelSelector="G" />
                    </filter>
                  ))}
                </defs>
              </svg>
            )}
            <div
              data-writeup-carousel
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setCarouselHovered(true);
              }}
              onPointerLeave={() => setCarouselHovered(false)}
              onTouchStart={(event) => {
                swipeStart.current = event.touches.length === 1 && !event.target.closest("button:not(.portfolio-lightbox-open)")
                  ? event.touches[0]
                  : null;
              }}
              onTouchEnd={finishSwipe}
              onTouchCancel={() => { swipeStart.current = null; }}
              style={{
                height: maximized ? undefined : size?.carouselHeight,
                backgroundColor: project.slug === "ao3-is-down"
                  ? (slidePath.endsWith("/02-fanfic-ships.png") ? "#5e0001" : "#5e0000")
                  : undefined,
              }}
              {...stylex.props(
                styles.carousel,
                lightCarousel && styles.carouselLight,
                fitCarousel && styles.carouselFit,
                isMoments && !maximized && !size && styles.momentsCarousel,
                maximized && styles.carouselMaximized,
                maximized && !lightCarousel && styles.carouselMaximizedDark,
                !showCarouselDescription && styles.carouselLast
              )}
            >
              <div
                {...stylex.props(
                  fitCarousel ? styles.carouselStack : styles.carouselLayers
                )}
              >
                {parts.images.map((image, i) => {
                  const isMomentsScreenshot = MOMENTS_SCREENSHOTS.some((path) => image.src.endsWith(path));
                  const count = parts.images.length;
                  const near = count > 1 && (i === (slide + 1) % count || i === (slide - 1 + count) % count);
                  return (
                    <CarouselMedia
                      key={image.src}
                      item={image}
                      active={i === slide}
                      playing={i === slide && isTop && !enlarged}
                      loop={slideCount === 1}
                      onAdvance={i === slide && canAdvance ? advanceSlide : undefined}
                      near={near}
                      loadPreview={fitCarousel || i === slide || near}
                      className={stylex.props(
                        styles.carouselImage,
                        fitCarousel ? styles.carouselStackImage : styles.carouselLayer,
                        i !== slide && styles.carouselStackHidden,
                        !maximized && lightCarousel && project.slug !== "cyberhug-collective" && !FULL_BLEED.has(project.slug) && styles.carouselImageLight,
                        fitCarousel && styles.carouselImageFit,
                        !maximized && project.slug === "dreamland" && styles.carouselImagePadY,
                        !maximized && !CONTAIN_IMAGES.some((path) => image.src.endsWith(path)) && (isMoments || (!lightCarousel && !fitCarousel && project.slug !== "cyberhug-collective") || FILL_IMAGES.some((path) => image.src.endsWith(path))) && styles.carouselImageFill,
                        !maximized && isMomentsScreenshot && styles.momentsScreenshot,
                        isMomentsScreenshot && i === slide && !reduceMotion && styles.lineBoil,
                        !maximized && image.src.endsWith(COVER_IMAGE) && styles.carouselImageCover
                      )}
                    />
                  );
                })}
              </div>
              {maximized && (
                <button
                  type="button"
                  className="portfolio-lightbox-open"
                  aria-label="Enlarge media"
                  onClick={() => setEnlarged(true)}
                />
              )}
              {parts.images.length > 1 && (
                <>
                  {[
                    ["Previous image", -1, styles.carouselPrev, "«"],
                    ["Next image", 1, styles.carouselNext, "»"],
                  ].map(([label, step, side, glyph]) => (
                    <button
                      key={label}
                      type="button"
                      aria-label={label}
                      onClick={() =>
                        setSlide(
                          (i) => (i + step + parts.images.length) % parts.images.length
                        )
                      }
                      {...stylex.props(stylex.defaultMarker(), styles.carouselArrow, side)}
                    >
                      <span
                        aria-hidden="true"
                        {...stylex.props(styles.carouselChevron)}
                      >
                        {glyph}
                      </span>
                    </button>
                  ))}
                  <div {...stylex.props(styles.carouselDots)}>
                    {parts.images.map((image, i) => (
                      <button
                        key={image.src}
                        type="button"
                        aria-label={`Image ${i + 1}`}
                        aria-current={i === slide}
                        onPointerEnter={(event) => {
                          if (event.pointerType === "mouse") setSlide(i);
                        }}
                        onClick={() => setSlide(i)}
                        {...stylex.props(styles.carouselDot)}
                      >
                        <span
                          {...stylex.props(
                            styles.carouselDotFace,
                            i === slide && styles.carouselDotActive,
                            lightCarousel && styles.carouselDotLight,
                            lightCarousel && i === slide && styles.carouselDotLightActive
                          )}
                        />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            {showCarouselDescription && (
              <div data-writeup-text {...stylex.props(styles.writeupText, styles.writeupTextMaximized)}>
                <Writeup text={parts.body} />
                {project.url && (
                  <p {...stylex.props(styles.writeupVisit)}>
                    <a
                      className="special-links"
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {LINK_LABELS[project.slug] || displayUrl(project.url)} ↗
                    </a>
                  </p>
                )}
              </div>
            )}
          </>
        ) : (
          <div data-writeup-text {...stylex.props(styles.writeupText)}>
            <Writeup text={project.writeup} />
            {project.url && (
              <p {...stylex.props(styles.writeupVisit)}>
                <a
                  className="special-links"
                  href={project.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {LINK_LABELS[project.slug] || displayUrl(project.url)} ↗
                </a>
              </p>
            )}
          </div>
        )}
        {enlarged && maximized && !minimized && (
          <MediaLightbox item={parts.images[slide]} onClose={() => setEnlarged(false)} />
        )}
        {!maximized && !minimized && (
          <>
            <div data-resize-handle="left" aria-hidden="true" {...stylex.props(styles.resizeHandle, styles.resizeSide, styles.resizeLeft)} />
            <div data-resize-handle="right" aria-hidden="true" {...stylex.props(styles.resizeHandle, styles.resizeSide, styles.resizeRight)} />
            <div data-resize-handle="bottom" aria-hidden="true" {...stylex.props(styles.resizeHandle, styles.resizeBottom)} />
            <div data-resize-handle="corner" aria-hidden="true" {...stylex.props(styles.resizeHandle, styles.resizeCorner)} />
          </>
        )}
      </div>
    </div>
  );
};

const Portfolio = () => {
  const isMobile = useIsMobile();
  const isTwoColumn = useMediaQuery("(max-width: 1200px)");
  const { pathname, search, hash, state: locationState } = useLocation();
  const history = useHistory();
  const [, setDesktopScreen] = useDesktopScreen();
  const historyIndex = locationState?.portfolioIndex ?? 0;
  const furthestHistoryIndex = useRef(historyIndex);
  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < furthestHistoryIndex.current;

  const historyArrow = (enabled, label, navigate) => ({
    role: "button",
    "aria-label": label,
    "aria-disabled": !enabled,
    tabIndex: enabled ? 0 : -1,
    onClick: enabled ? navigate : undefined,
    onKeyDown: enabled ? (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      navigate();
    } : undefined,
    ...stylex.props(styles.historyArrow, !enabled && styles.historyArrowDisabled),
  });

  // The All tab starts on favourites; other tabs start on everything. The star flips it per tab.
  const favouriteOverrides = locationState?.favouriteOverrides ?? {};
  const isFavouritesOnly = (tab) => favouriteOverrides[tab.id] ?? tab.category === "all";
  const [backHover, setBackHover] = useState(0);
  const hoverCircle = (id) => ({
    onPointerEnter: (event) => event.pointerType === "mouse" && setBackHover(id),
    onPointerLeave: () => setBackHover(0),
  });
  const section = useRef(null);
  const projectSlug = pathname.match(PROJECT_PATH)?.[1] ?? null;
  const activeProject = projectSlug ? PROJECTS.find((p) => p.slug === projectSlug && p.writeup) : null;
  const [openWindows, setOpenWindows] = useState([]);
  const topZ = openWindows.reduce((top, win) => Math.max(top, win.z), 0);

  const openWriteupFor = (project) => {
    setOpenWindows((wins) => {
      const nextZ = wins.reduce((top, win) => Math.max(top, win.z), 0) + 1;
      if (wins.some((win) => win.slug === project.slug)) {
        return wins.map((win) => (win.slug === project.slug ? { ...win, z: nextZ, minimized: false } : win));
      }
      const step = (wins.length % 6) * 28;
      return [...wins, { slug: project.slug, z: nextZ, start: { x: step, y: step } }];
    });
  };

  const pushPortfolioEntry = (path, state) => {
    const portfolioIndex = historyIndex + 1;
    furthestHistoryIndex.current = portfolioIndex;
    history.push(path, { ...state, portfolioIndex });
  };

  const pushPortfolio = (path, nextFilters = favouriteOverrides) => {
    if (path === pathname && !search && !hash && nextFilters === favouriteOverrides) return;
    pushPortfolioEntry(path, { favouriteOverrides: nextFilters });
  };

  const exitFullscreen = () => {
    if (locationState?.fullscreenFromPortfolio) history.goBack();
    else history.replace(ALL_TAB.path, { favouriteOverrides, portfolioIndex: historyIndex });
  };

  const maximizeWindow = (project) => {
    if (activeProject?.slug === project.slug) {
      openWriteupFor(project);
      exitFullscreen();
      return;
    }
    const next = `/portfolio/projects/${project.slug}`;
    const state = {
      favouriteOverrides,
      fullscreenFromPortfolio: !activeProject || Boolean(locationState?.fullscreenFromPortfolio),
    };
    if (activeProject) history.replace(next, { ...state, portfolioIndex: historyIndex });
    else pushPortfolioEntry(next, state);
  };

  const minimizeWindow = (project, minimized, resumeFullscreen) => {
    openWriteupFor(project);
    setOpenWindows((wins) => wins.map((win) =>
      win.slug === project.slug
        ? { ...win, minimized, resumeFullscreen: minimized && activeProject?.slug === project.slug }
        : win
    ));
    if (minimized && activeProject?.slug === project.slug) exitFullscreen();
    if (!minimized && resumeFullscreen) maximizeWindow(project);
  };

  useEffect(() => {
    const minimizeOnBackgroundClick = (event) => {
      const { target } = event;
      if (!(target instanceof Element) || event.button !== 0 || event.detail === 0) return;
      if (target.closest(
        '[role="dialog"], a, button, input, select, textarea, label, summary, ' +
        '[contenteditable]:not([contenteditable="false"]), [tabindex], ' +
        '[role="link"], [role="button"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"]'
      )) return;
      if (activeProject) {
        minimizeWindow(activeProject, true);
        return;
      }
      setOpenWindows((wins) => {
        const front = wins.reduce((top, win) =>
          !win.minimized && (!top || win.z > top.z) ? win : top, null);
        return front ? wins.map((win) => win === front ? { ...win, minimized: true } : win) : wins;
      });
    };
    document.addEventListener("click", minimizeOnBackgroundClick, true);
    return () => document.removeEventListener("click", minimizeOnBackgroundClick, true);
  });

  const closeWriteup = (slug) => {
    setOpenWindows((wins) => wins.filter((win) => win.slug !== slug));
    if (activeProject?.slug === slug) exitFullscreen();
  };

  const focusWriteup = (slug) =>
    setOpenWindows((wins) => {
      const top = wins.reduce((max, win) => Math.max(max, win.z), 0);
      const target = wins.find((win) => win.slug === slug);
      if (!target || target.z === top) return wins;
      return wins.map((win) => (win.slug === slug ? { ...win, z: top + 1 } : win));
    });

  const [readyImageLoadKey, setReadyImageLoadKey] = useState("");
  const [readyProjectImages, setReadyProjectImages] = useState(() => new Set());

  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestQuery, setSuggestQuery] = useState("");
  const [suggestIndex, setSuggestIndex] = useState(-1);

  const isCloset = isClosetPath(pathname);
  const projectTabId = activeProject ? `project-${activeProject.slug}` : null;
  const activeTab = getTabFromPath(pathname, projectSlug);
  const activeTabConfig = TABS.find((t) => t.id === activeTab) || ALL_TAB;
  const activeCategory = activeTabConfig.category;
  const favouritesOnly = isFavouritesOnly(activeTabConfig);

  // Hold the grid back until the first row of images is ready, so it fades in whole.
  const priorityImageCount = isMobile ? 1 : 3;
  const priorityImageUrls = useMemo(
    () =>
      (isCloset || activeProject ? [] : getVisibleProjects(activeCategory, favouritesOnly))
        .slice(0, priorityImageCount)
        .map((project) => project.image)
        .filter(Boolean)
        .map(getProjectImageUrl),
    [isCloset, activeProject, activeCategory, favouritesOnly, priorityImageCount]
  );
  const imageLoadKey = `${activeTab}:${priorityImageCount}:${priorityImageUrls.join("|")}`;
  const isContentReady = readyImageLoadKey === imageLoadKey;

  useEffect(() => {
    let cancelled = false;
    const markReady = () => {
      window.clearTimeout(fallbackTimer);
      if (!cancelled) setReadyImageLoadKey(imageLoadKey);
    };
    const fallbackTimer = window.setTimeout(markReady, LOAD_FALLBACK_MS);
    Promise.all(priorityImageUrls.map(loadImage)).then(markReady);

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [imageLoadKey, priorityImageUrls]);

  useEffect(() => {
    if (!isContentReady || !section.current || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        prefetchWriteup(PROJECTS.find((project) => project.slug === target.dataset.writeup));
      });
    }, { rootMargin: "160px" });
    section.current.querySelectorAll("[data-writeup]").forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [activeTab, favouritesOnly, isContentReady]);

  // Unknown project slugs fall back to the grid.
  useEffect(() => {
    if (projectSlug && !activeProject) {
      history.replace("/portfolio");
    }
  }, [projectSlug, activeProject, history]);

  const markImageReady = useCallback((imageUrl) => {
    setReadyProjectImages((current) => {
      if (current.has(imageUrl)) return current;
      const next = new Set(current);
      next.add(imageUrl);
      return next;
    });
  }, []);

  const handleTabChange = (tabId) => {
    if (tabId === projectTabId) return;
    pushPortfolio(tabId === CLOSET_TAB_ID ? CLOSET_PATH : (TABS.find((t) => t.id === tabId) || ALL_TAB).path);
  };

  const goToUrlName = (name, input) => {
    const redirect = URL_BAR_REDIRECTS[name];
    if (redirect) {
      window.open(redirect, "_blank", "noopener,noreferrer");
      return true;
    }
    if (name === CLOSET_TAB_ID) {
      pushPortfolio(CLOSET_PATH);
      return true;
    }
    const tab = URL_BAR_ROUTES[name];
    if (!tab) return false;
    const showHighlights = name === "highlights" || name === "selected";
    pushPortfolio(tab.path, tab === ALL_TAB && showHighlights !== isFavouritesOnly(ALL_TAB)
      ? { ...favouriteOverrides, [ALL_TAB.id]: showHighlights }
      : favouriteOverrides);
    if (input) input.value = `${URL_PREFIX}${name.charAt(0).toUpperCase() + name.slice(1)}`;
    return true;
  };

  const visibleSuggestions = URL_BAR_SUGGESTIONS.filter(
    ({ name, label }) => name.startsWith(suggestQuery) || label.toLowerCase().startsWith(suggestQuery)
  );

  const closeSuggestions = () => {
    setSuggestOpen(false);
    setSuggestIndex(-1);
  };

  const pickSuggestion = (name, input) => {
    closeSuggestions();
    input?.blur();
    goToUrlName(name, input);
  };

  const handleUrlBarKeyDown = (event) => {
    const input = event.target;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setSuggestOpen(true);
      const count = visibleSuggestions.length;
      if (!count) return;
      setSuggestIndex((i) =>
        event.key === "ArrowDown" ? (i + 1) % count : (i <= 0 ? count : i) - 1
      );
      return;
    }
    if (event.key === "Escape") {
      closeSuggestions();
      input.blur();
      return;
    }
    if (event.key !== "Enter") return;
    const highlighted = suggestOpen && visibleSuggestions[suggestIndex];
    const name = highlighted
      ? highlighted.name
      : input.value.trim().split("/").pop().trim().toLowerCase();
    if (goToUrlName(name, input)) {
      closeSuggestions();
      input.blur();
    }
  };

  const renderUrlBar = (urlName, content, { grid = true, urlPath, toolbar = false } = {}) => {
    const path = urlPath ?? `${URL_PREFIX}${urlName.trim().replace(/\s+/g, "-")}`;
    const fadedContent = (
      <div
        aria-busy={!isContentReady}
        style={{ opacity: isContentReady ? 1 : 0, transition: "opacity 250ms ease-out" }}
      >
        {content}
      </div>
    );

    return (
      <>
        <div
          {...stylex.props(
            styles.urlBarContainer,
            toolbar && styles.urlBarJoined,
            suggestOpen && styles.urlBarRaised
          )}
        >
          {canGoBack && backHover === 1 && <div {...stylex.props(styles.backHoverCircle(12))} />}
          {backHover === 3 && <div {...stylex.props(styles.backHoverCircle(101))} />}
          <div {...stylex.props(styles.navPadding)}>
            <svg
              width="25"
              height="30"
              xmlns="http://www.w3.org/2000/svg"
              {...historyArrow(canGoBack, "Back", history.goBack)}
              {...(canGoBack && hoverCircle(1))}
            >
              <path
                d="M21.883 12l-7.527 6.235.644.765 9-7.521-9-7.479-.645.764 7.528 6.236h-12.884v1h21.883z"
                transform="scale(-1, 1) translate(-24, 0)"
              />
            </svg>

            <span {...stylex.props(styles.spacer)}>&nbsp;&nbsp;&nbsp;</span>
            <svg
              width="30"
              height="30"
              xmlns="http://www.w3.org/2000/svg"
              {...historyArrow(canGoForward, "Forward", history.goForward)}
            >
              <path
                d="M21.883 12l-7.527 6.235.644.765 9-7.521-9-7.479-.645.764 7.529 6.236h-12.884v1h21.883z"
                transform="translate(-4, 0)"
              />
            </svg>
            <span {...stylex.props(styles.spacerLarge)}> &nbsp; &nbsp; &nbsp;</span>
            <div {...stylex.props(styles.refreshContainer)}>
              <svg
                width="23"
                height="23"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
                role="button"
                aria-label="Home"
                data-tooltip="Back to desktop!"
                onClick={() => setDesktopScreen(Screen.HOME)}
                {...stylex.props(styles.refreshIcon)}
                {...hoverCircle(3)}
              >
                <path
                  d="M4.5 10.6 12 4.4l7.5 6.2V20h-5v-4.6q0-1.9-2.5-1.9t-2.5 1.9V20h-5z"
                  fill="none"
                  stroke="black"
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
          <div
            {...stylex.props(
              styles.urlInputContainer,
              suggestOpen && visibleSuggestions.length > 0 && styles.urlInputContainerOpen
            )}
          >
            {" "}
            <input
              key={urlName}
              type="text"
              role="combobox"
              aria-expanded={suggestOpen}
              aria-controls="url-suggestions"
              aria-autocomplete="list"
              autoComplete="off"
              spellCheck={false}
              onKeyDown={handleUrlBarKeyDown}
              onFocus={() => {
                setSuggestQuery("");
                setSuggestIndex(-1);
                setSuggestOpen(true);
              }}
              onChange={(event) => {
                setSuggestQuery(event.target.value.split("/").pop().trim().toLowerCase());
                setSuggestIndex(-1);
                setSuggestOpen(true);
              }}
              onBlur={closeSuggestions}
              {...stylex.props(styles.urlInput, suggestOpen && styles.urlInputOpen)}
              defaultValue={path}
            />
            {suggestOpen && visibleSuggestions.length > 0 && (
              <ul id="url-suggestions" role="listbox" {...stylex.props(styles.suggestions)}>
                {visibleSuggestions.map(({ name, label, prefix }, i) => (
                  <li
                    key={name}
                    role="option"
                    aria-selected={i === suggestIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setSuggestIndex(i)}
                    onClick={(event) =>
                      pickSuggestion(name, event.currentTarget.closest("div")?.querySelector("input"))
                    }
                    {...stylex.props(styles.suggestion, i === suggestIndex && styles.suggestionActive)}
                  >
                    <span>
                      <span {...stylex.props(styles.suggestionPrefix)}>{prefix}</span>
                      {label}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {grid && !suggestOpen && (
              <button
                type="button"
                data-tooltip={favouritesOnly ? "Show all projects" : "Show favourites"}
                aria-label="Show favourites only"
                aria-pressed={favouritesOnly}
                onClick={() =>
                  pushPortfolio(`${pathname}${search}${hash}`, { ...favouriteOverrides, [activeTab]: !favouritesOnly })
                }
                {...stylex.props(styles.iconButton, styles.favouriteButton)}
              >
                {favouritesOnly ? "✮" : "✩"}
              </button>
            )}
          </div>
        </div>
        {grid ? (
          <div
            id="portfolio-wrapper"
            className="bgrid-thirds s-bgrid-thirds cf"
            style={{
              padding: isMobile ? "70px 10px 20px" : isTwoColumn ? "40px 30px 61px" : "50px 80px 71px",
              minHeight: isMobile ? undefined : "calc(100vh / 1.1 - 200px)",
            }}
          >
            {fadedContent}
          </div>
        ) : (
          <div>{fadedContent}</div>
        )}
      </>
    );
  };

  const openProject = (event, project, newTab = false) => {
    if (event.target.closest("a, button")) return;
    const picked = window.getSelection();
    if (picked && !picked.isCollapsed && event.currentTarget.contains(picked.anchorNode)) return;
    const wantsSite = newTab || event.metaKey || event.ctrlKey || event.shiftKey;
    if (project.writeup && !wantsSite) {
      maximizeWindow(project);
    } else if (project.url) {
      window.open(project.url, "_blank", "noopener,noreferrer");
    }
  };

  const renderProject = (project, index) => {
    const imageUrl = getProjectImageUrl(project.image);
    const isPriorityImage = index < priorityImageCount;
    const isImageReady = readyProjectImages.has(imageUrl);

    const card = (
      <>
        <img
          draggable="false"
          alt={project.title}
          src={imageUrl}
          loading={isPriorityImage ? "eager" : "lazy"}
          fetchPriority={isPriorityImage ? "high" : "low"}
          decoding="async"
          onLoad={(event) => whenDecoded(event.currentTarget, () => markImageReady(imageUrl))}
          onError={() => markImageReady(imageUrl)}
          {...stylex.props(styles.projectImage, project.slug === "moments" && styles.momentsProjectImage)}
        />
        <div style={{ height: 100, width: "100%" }}>
          <div
            className="portfolio-item-meta"
            style={{ paddingBottom: 18, paddingLeft: 18, paddingRight: 18 }}
          >
            <h5>
              &#40;{index + 1}&#41;{" "}
              {project.writeup && (
                <button
                  type="button"
                  data-tooltip="Open popup"
                  aria-label={`Read about ${project.title}`}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    openWriteupFor(project);
                  }}
                  {...stylex.props(stylex.defaultMarker(), styles.pageGlyph)}
                >
                  <span {...stylex.props(styles.roundFace, styles.glyphFace)}>
                  <svg width="9" height="10.6" viewBox="0 0 11 13" aria-hidden="true">
                    <path
                      d="M0.6 0.6h6.4l3.4 3.4v8.4h-9.8z M7 0.6v3.4h3.4 M2.6 6.6h5.8 M2.6 8.6h5.8 M2.6 10.6h3.8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="0.67"
                      strokeLinejoin="round"
                    />
                  </svg>
                  </span>
                </button>
              )}
              {project.title};{" "}
              {formatProjectDate(project)
                .split(/([A-Za-z]+)/)
                .map((part, i) =>
                  i % 2 ? (
                    <span key={i} {...stylex.props(styles.dateWord)}>
                      {part}
                    </span>
                  ) : (
                    part
                  )
                )}
            </h5>
            <p className="collab">
              {project.description} {project.collaborators && "Collaborators: "}
              {project.collaborators?.map((collaborator, i) => (
                <React.Fragment key={collaborator.name}>
                  {i > 0 && ", "}
                  <a
                    href={collaborator.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="collab"
                    style={{ display: "inline", color: "inherit" }}
                  >
                    {collaborator.name}
                  </a>
                </React.Fragment>
              ))}
            </p>
            <p {...stylex.props(styles.madeWith)}>Technologies: {project.languages}</p>
          </div>
        </div>
      </>
    );

    return (
      <div
        key={project.title}
        data-writeup={project.writeup ? project.slug : undefined}
        style={{
          padding: "0 15px",
          opacity: isImageReady ? 1 : 0,
          transition: "opacity 160ms ease-out",
        }}
        aria-busy={!isImageReady}
        className="two columns portfolio-item"
      >
        <div
          onMouseEnter={(event) => {
            startPulse(event);
            prefetchWriteup(project, true);
          }}
          onMouseLeave={stopPulse}
          onFocus={() => prefetchWriteup(project, true)}
          {...stylex.props(stylex.defaultMarker(), styles.hvrGrow)}
        >
          <div
            role={project.url || project.writeup ? "link" : undefined}
            tabIndex={project.url || project.writeup ? 0 : undefined}
            onClick={(event) => openProject(event, project)}
            onAuxClick={(event) => event.button === 1 && openProject(event, project, true)}
            onKeyDown={(event) => event.key === "Enter" && openProject(event, project)}
            {...stylex.props(project.url || project.writeup ? styles.projectLink : styles.projectNoLink)}
          >
            {card}
          </div>
        </div>
      </div>
    );
  };

  // Only the visible tab's panel renders its contents; hidden panels stay empty.
  const renderTabPanel = (tab) => {
    if (activeTab !== tab.id) return <TabPanel key={tab.id} tabId={tab.id} />;
    const visible = getVisibleProjects(tab.category, isFavouritesOnly(tab));
    return (
      <TabPanel key={tab.id} tabId={tab.id}>
        {renderUrlBar(
          tab.selectedUrlName && isFavouritesOnly(tab) ? tab.selectedUrlName : tab.urlName,
          visible.length > 0 ? (
            visible.map(renderProject)
          ) : (
            <p {...stylex.props(styles.emptyState)}>No favourites here yet ✩</p>
          )
        )}
      </TabPanel>
    );
  };

  const windows = activeProject && !openWindows.some((win) => win.slug === activeProject.slug)
    ? [...openWindows, { slug: activeProject.slug, z: topZ + 1, start: { x: 0, y: 0 } }]
    : openWindows;
  const frontWindow = openWindows.reduce((top, win) => !win.minimized && (!top || win.z > top.z) ? win : top, null);
  const dockedWindows = openWindows.filter((win) => win.minimized && win.slug !== activeProject?.slug);
  const [dockColumns, setDockColumns] = useState(1);
  useEffect(() => {
    const element = section.current;
    if (!element) return undefined;
    const measure = () => setDockColumns(Math.max(1, Math.floor(element.offsetWidth / DOCK_WIDTH)));
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="portfolio" ref={section}>
      {windows.map((win) => {
        const project = PROJECTS.find((p) => p.slug === win.slug);
        const dockIndex = dockedWindows.indexOf(win);
        const maximized = activeProject?.slug === win.slug;
        return (
          project && (
            <WriteupWindow
              key={win.slug}
              project={project}
              start={win.start}
              z={maximized ? topZ + 1 : win.z}
              isTop={activeProject ? maximized : win === frontWindow}
              maximized={maximized}
              minimized={!maximized && Boolean(win.minimized)}
              dockColumn={dockIndex % dockColumns}
              dockRow={Math.floor(dockIndex / dockColumns)}
              onMaximize={() => maximizeWindow(project)}
              onMinimize={(minimized) => minimizeWindow(project, minimized, win.resumeFullscreen)}
              onClose={() => closeWriteup(win.slug)}
              onFocus={() => focusWriteup(win.slug)}
            />
          )
        );
      })}
      <div
        className="row fade-in custom-scrollbar visible"
        style={{ height: "100%", backgroundColor: "white", width: "100%", maxWidth: "100%" }}
      >
        <div style={{ marginBottom: -15 }} className="tagline"></div>
        <div className="twelve columns collapsed" style={{ height: "100%" }}>
          <Tabs key={isCloset ? CLOSET_TAB_ID : projectTabId || "tabs"} defaultTab={activeTab}>
            <TabList {...stylex.props(styles.tabList)}>
              <div {...stylex.props(styles.tabSpacer)}></div>
              <Tab
                tabFor={ALL_TAB.id}
                onClick={() => handleTabChange(ALL_TAB.id)}
              >
                <TabOutline tabId={ALL_TAB.id} first />
                {isFavouritesOnly(ALL_TAB) ? ALL_TAB.selectedLabel : ALL_TAB.label}
              </Tab>
              {activeProject || isCloset ? (
                <Tab
                  {...stylex.props(styles.projectTab)}
                  tabFor={isCloset ? CLOSET_TAB_ID : projectTabId}
                  onClick={() => handleTabChange(isCloset ? CLOSET_TAB_ID : projectTabId)}
                >
                  <TabOutline tabId={isCloset ? CLOSET_TAB_ID : projectTabId} />
                  <span {...stylex.props(
                    styles.projectTabTitle,
                    activeProject?.slug === "cyberhug-collective" && styles.cyberhugTabTitle
                  )}>
                    {isCloset ? "Closet ‧₊˚꩜⋆" : activeProject.tabTitle
                      ? activeProject.tabTitle.split(/(♡)/).map((part) =>
                        part === "♡" ? <span key="heart" {...stylex.props(styles.projectTabHeart)}>♡</span> : part
                      )
                      : activeProject.title}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (activeProject) closeWriteup(activeProject.slug);
                      else pushPortfolio(ALL_TAB.path);
                    }}
                    {...stylex.props(styles.closeButton)}
                  >
                    ×
                  </button>
                </Tab>
              ) : (
                TABS.slice(1).map((tab) => (
                  <Tab
                    key={tab.id}
                    tabFor={tab.id}
                    onClick={() => handleTabChange(tab.id)}
                  >
                    <TabOutline tabId={tab.id} />
                    {tab.label}
                  </Tab>
                ))
              )}
              <BrowserIcons />
            </TabList>
            {isCloset ? (
              <>
                <TabPanel tabId={ALL_TAB.id} />
                <TabPanel tabId={CLOSET_TAB_ID}>
                  {renderUrlBar("Closet", <Closet />, { grid: false, urlPath: CLOSET_URL, toolbar: true })}
                </TabPanel>
              </>
            ) : activeProject ? (
              <>
                <TabPanel tabId={ALL_TAB.id} />
                <TabPanel tabId={projectTabId}>
                  {activeTab === projectTabId &&
                    renderUrlBar(activeProject.title, null, { grid: false })}
                </TabPanel>
              </>
            ) : (
              TABS.map(renderTabPanel)
            )}
          </Tabs>
        </div>
      </div>
    </section>
  );
};

export default Portfolio;
