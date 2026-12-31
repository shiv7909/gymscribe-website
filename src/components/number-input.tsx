"use client";

import type { ComponentProps } from "react";

/**
 * A number box that only changes when someone types. Browsers also change it by one step when the mouse scrolls
 * over it or an arrow key is pressed, which turned a payment of ₹1200 into ₹1199.91.
 */
export const NumberInput = (props: ComponentProps<"input">) => (
  <input
    {...props}
    type="number"
    onWheel={(event) => event.currentTarget.blur()} // the page scrolls instead
    onKeyDown={(event) => {
      if (event.key === "ArrowUp" || event.key === "ArrowDown") event.preventDefault();
      props.onKeyDown?.(event);
    }}
  />
);
