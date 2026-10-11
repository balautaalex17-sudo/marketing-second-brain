"use client";

import { Children, cloneElement, useId, type ReactElement, type HTMLAttributes } from "react";
import { motion, useReducedMotion } from "framer-motion";

// Adapted from Motion Primitives AnimatedBackground (MIT, ibelick).
// A controlled selection preserves the button's original handlers and uses installed Motion.
export function AnimatedBackground({
  children,
  value,
  className,
}: {
  children: ReactElement<HTMLAttributes<HTMLElement> & { "data-id": string }>[];
  value: string;
  className?: string;
}) {
  const id = useId();
  const reduced = useReducedMotion();
  return Children.map(children, (child) =>
    cloneElement(
      child,
      {},
      <>
        {value === child.props["data-id"] && (
          <motion.span
            aria-hidden="true"
            layoutId={`background-${id}`}
            className={className}
            initial={false}
            transition={{ duration: reduced ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
        {child.props.children}
      </>,
    ),
  );
}
