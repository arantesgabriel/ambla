import type { CSSProperties, ElementType, ReactNode } from "react";

import importedStyles from "./layout.module.css";

const styles = importedStyles as unknown as Record<
  | "alignCenter"
  | "alignEnd"
  | "alignStart"
  | "container"
  | "gap1"
  | "gap2"
  | "gap3"
  | "gap4"
  | "gap6"
  | "gap8"
  | "inline"
  | "justifyBetween"
  | "justifyCenter"
  | "justifyEnd"
  | "justifyStart"
  | "readable"
  | "stack"
  | "workspace",
  string
>;

function classes(...values: Array<string | undefined | false>): string {
  return values.filter(Boolean).join(" ");
}

export interface ContainerProps {
  children: ReactNode;
  className?: string;
  size?: "readable" | "standard" | "workspace";
}

export function Container({ children, className, size = "standard" }: ContainerProps) {
  return (
    <div
      className={classes(
        styles.container,
        size === "readable" && styles.readable,
        size === "workspace" && styles.workspace,
        className,
      )}
    >
      {children}
    </div>
  );
}

type Gap = 1 | 2 | 3 | 4 | 6 | 8;

const gapStyles: Record<Gap, string | undefined> = {
  1: styles.gap1,
  2: styles.gap2,
  3: styles.gap3,
  4: styles.gap4,
  6: styles.gap6,
  8: styles.gap8,
};

export interface StackProps {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  gap?: Gap;
  style?: CSSProperties;
}

export function Stack({ as: Element = "div", children, className, gap = 4, style }: StackProps) {
  return (
    <Element className={classes(styles.stack, gapStyles[gap], className)} style={style}>
      {children}
    </Element>
  );
}

export interface InlineProps extends StackProps {
  align?: "start" | "center" | "end";
  justify?: "start" | "center" | "end" | "between";
}

const alignStyles: Record<NonNullable<InlineProps["align"]>, string | undefined> = {
  center: styles.alignCenter,
  end: styles.alignEnd,
  start: styles.alignStart,
};

const justifyStyles: Record<NonNullable<InlineProps["justify"]>, string | undefined> = {
  between: styles.justifyBetween,
  center: styles.justifyCenter,
  end: styles.justifyEnd,
  start: styles.justifyStart,
};

export function Inline({
  align = "center",
  as: Element = "div",
  children,
  className,
  gap = 3,
  justify = "start",
  style,
}: InlineProps) {
  return (
    <Element
      className={classes(
        styles.inline,
        gapStyles[gap],
        alignStyles[align],
        justifyStyles[justify],
        className,
      )}
      style={style}
    >
      {children}
    </Element>
  );
}
