import React, { useState, useEffect } from "react";
import * as stylex from "@stylexjs/stylex";
import { colors, fonts } from "../../styles/tokens.stylex";
import Calendar from "./Calendar";

const styles = stylex.create({
  container: {
    display: "flex",
    justifyContent: "right",
    alignItems: "center",
    paddingTop: 10,
    paddingRight: 10,
    paddingBottom: 10,
    paddingLeft: 10,
    color: colors.black,
    cursor: "default",
    lineHeight: 0,
    top: 10,
    fontFamily: fonts.serif,
    height: 10,
    fontWeight: "500",
  },
  element: {
    position: "absolute",
    right: 0,
    bottom: 1.5,
    lineHeight: "60px",
    borderLeftWidth: 0.5,
    borderLeftStyle: "solid",
    borderLeftColor: colors.black,
  },
  clickable: {
    cursor: "pointer",
    backgroundColor: {
      default: "transparent",
      ":hover": "rgb(232, 232, 232)",
    },
  },
});

const Clock = () => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showCalendar, setShowCalendar] = useState(false);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(intervalId);
  }, []);

  return (
    <div {...stylex.props(styles.container)}>
      <div
        {...stylex.props(styles.element, styles.clickable)}
        data-tooltip={showCalendar ? "Close calendar" : "Open calendar"}
        onClick={() => setShowCalendar((prev) => !prev)}
      >
        &nbsp;&nbsp;{currentTime.toLocaleTimeString()}&nbsp;&nbsp;&nbsp;
      </div>
      {showCalendar && (
        <Calendar onClose={() => setShowCalendar(false)} />
      )}
    </div>
  );
};

export default Clock;
