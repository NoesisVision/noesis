import { useState } from 'react';
import { Anchor } from '#/shared/design-system/anchor.tsx';
import classes from './text-spoiler.module.css';

const cut = (text: string, max: number): string => {
  const head = text.slice(0, max);
  const space = head.lastIndexOf(' ');
  return (space > 0 ? head.slice(0, space) : head).trimEnd();
};

export function TextSpoiler({
  text,
  maxLength,
  className,
}: {
  text: string;
  maxLength: number;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const classNames = className ? `${classes.text} ${className}` : classes.text;
  if (text.length <= maxLength) {
    return <span className={classNames}>{text}</span>;
  }
  return (
    <span className={classNames}>
      {expanded ? text : `${cut(text, maxLength)}…`}{' '}
      <Anchor
        component="button"
        type="button"
        className={classes.toggle}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? 'Show less' : 'Show more'}
      </Anchor>
    </span>
  );
}
