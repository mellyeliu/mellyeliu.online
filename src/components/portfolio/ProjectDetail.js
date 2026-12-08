import React from "react";
import PropTypes from "prop-types";
import * as stylex from "@stylexjs/stylex";
import { formatProjectDate, getProjectImageUrl } from "../../data/PortfolioData";
import { fonts } from "../../styles/tokens.stylex";
import Writeup from "./Writeup";

const styles = stylex.create({
  container: {
    display: "flex",
    flexDirection: "column",
    gap: 18,
    width: "100%",
    maxWidth: 680,
    marginInline: "auto",
    paddingTop: 90,
    paddingRight: 20,
    paddingBottom: 80,
    paddingLeft: 20,
    color: "#000",
  },
  image: {
    width: "100%",
    maxWidth: 720,
    height: "auto",
    alignSelf: "center",
    objectFit: "contain",
    marginBottom: 10,
  },
  header: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  title: {
    margin: 0,
    fontFamily: fonts.serif,
    fontSize: 26,
    fontWeight: 600,
    lineHeight: 1.15,
    color: "#000",
  },
  meta: {
    margin: 0,
    fontFamily: "opensans-light, sans-serif",
    fontSize: 12,
    lineHeight: "18px",
    color: "#000",
    opacity: 0.75,
  },
  visit: {
    alignSelf: "flex-start",
    color: "inherit",
    fontFamily: fonts.serif,
    fontStyle: "italic",
    fontSize: 16,
    textDecoration: "underline",
  },
});

const ProjectDetail = ({ project }) => {
  const coverSrc = project.image && getProjectImageUrl(project.image);
  const site = project.url && project.url.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <article {...stylex.props(styles.container)}>
      {coverSrc && (
        <img
          src={coverSrc}
          alt={project.title}
          draggable="false"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          {...stylex.props(styles.image)}
        />
      )}
      <header {...stylex.props(styles.header)}>
        <h2 {...stylex.props(styles.title)}>
          {project.title} — {formatProjectDate(project)}
        </h2>
        {project.languages && <p {...stylex.props(styles.meta)}>Technologies: {project.languages}</p>}
        {site && (
          <a href={project.url} target="_blank" rel="noopener noreferrer" {...stylex.props(styles.visit)}>
            {site} ↗
          </a>
        )}
      </header>
      <Writeup text={project.writeup} />
    </article>
  );
};

ProjectDetail.propTypes = {
  project: PropTypes.shape({
    title: PropTypes.string,
    date: PropTypes.string,
    endDate: PropTypes.string,
    url: PropTypes.string,
    image: PropTypes.string,
    languages: PropTypes.string,
    writeup: PropTypes.string.isRequired,
  }).isRequired,
};

export default ProjectDetail;
