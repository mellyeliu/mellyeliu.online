import React from "react";
import PropTypes from "prop-types";
import * as stylex from "@stylexjs/stylex";
import { getProjectImageUrl } from "../../data/PortfolioData";
import carouselLargeMedia from "../../data/carouselLargeMedia.json";
import { fonts } from "../../styles/tokens.stylex";

const styles = stylex.create({
  paragraph: {
    margin: 0,
    fontFamily: "opensans-light, sans-serif",
    fontSize: 11,
    lineHeight: "18px",
    color: "#000",
  },
  heading: {
    margin: 0,
    marginTop: 10,
    fontFamily: fonts.serif,
    fontSize: 15,
    fontWeight: 600,
    color: "#000",
  },
  quote: {
    margin: 0,
    paddingLeft: 16,
    borderLeftWidth: 1,
    borderLeftStyle: "solid",
    borderLeftColor: "#000",
    fontFamily: fonts.serif,
    fontStyle: "italic",
    fontSize: 14,
    lineHeight: 1.4,
  },
  figure: {
    margin: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 6,
  },
  image: {
    maxWidth: "100%",
    height: "auto",
  },
  caption: {
    fontFamily: fonts.serif,
    fontStyle: "italic",
    fontSize: 12,
    opacity: 0.7,
  },
  link: {
    color: "inherit",
    textDecoration: "underline",
  },
});

const INLINE = /(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g;

const renderInline = (text, keyPrefix) =>
  text.split(INLINE).map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const external = /^https?:/.test(link[2]);
      return (
        <a
          key={key}
          href={link[2]}
          {...(external && { target: "_blank", rel: "noopener noreferrer" })}
          {...stylex.props(styles.link)}
        >
          {link[1]}
        </a>
      );
    }
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={key}>{part.slice(1, -1)}</em>;
    return part.split("\n").flatMap((line, j) => (j ? [<br key={`${key}-br${j}`} />, line] : [line]));
  });

const imageSrc = (src) => (/^(https?:|\/)/.test(src) ? src : getProjectImageUrl(src));

const IMAGE_BLOCK = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

const VIDEO_FILE = /\.(mp4|webm|mov)$/i;

const toMedia = (alt, path) => {
  const src = imageSrc(path);
  const largePath = carouselLargeMedia[path];
  const largeSrc = largePath ? imageSrc(largePath) : undefined;
  if (!VIDEO_FILE.test(path)) return { type: "image", alt, src, largeSrc };
  return {
    type: "video",
    alt,
    src: src.replace(VIDEO_FILE, ".mp4"),
    largeSrc,
    poster: src.replace(VIDEO_FILE, ".webp"),
  };
};

export const splitWriteupImages = (text) => {
  const images = [];
  const body = text
    .trim()
    .split(/\n\s*\n/)
    .filter((block) => {
      const image = block.trim().match(IMAGE_BLOCK);
      if (image) images.push(toMedia(image[1], image[2]));
      return !image;
    })
    .join("\n\n");
  return { images, body };
};

const Writeup = ({ text }) =>
  text
    .trim()
    .split(/\n\s*\n/)
    .map((block, i) => {
      const trimmed = block.trim();
      const image = trimmed.match(IMAGE_BLOCK);
      if (image) {
        const media = toMedia(image[1], image[2]);
        return (
          <figure key={i} {...stylex.props(styles.figure)}>
            {media.type === "video" ? (
              <video src={media.src} poster={media.poster} aria-label={media.alt} controls playsInline preload="none" {...stylex.props(styles.image)} />
            ) : (
              <img src={media.src} alt={media.alt} loading="lazy" {...stylex.props(styles.image)} />
            )}
            {image[1] && <figcaption {...stylex.props(styles.caption)}>{image[1]}</figcaption>}
          </figure>
        );
      }
      if (trimmed.startsWith("## ")) {
        return (
          <h3 key={i} {...stylex.props(styles.heading)}>
            {renderInline(trimmed.slice(3), i)}
          </h3>
        );
      }
      if (trimmed.startsWith("> ")) {
        return (
          <blockquote key={i} {...stylex.props(styles.quote)}>
            {renderInline(trimmed.replace(/^> ?/gm, ""), i)}
          </blockquote>
        );
      }
      return (
        <p key={i} {...stylex.props(styles.paragraph)}>
          {renderInline(trimmed, i)}
        </p>
      );
    });

Writeup.propTypes = {
  text: PropTypes.string.isRequired,
};

export default Writeup;
