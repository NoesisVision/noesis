import type { ComponentProps, ReactNode } from 'react';
import classes from './diagram-frame.module.css';

export function DiagramFrame({
  toolbar,
  className,
  children,
  ...props
}: ComponentProps<'div'> & { toolbar?: ReactNode }) {
  return (
    <div
      {...props}
      className={
        className === undefined
          ? classes.frame
          : `${classes.frame} ${className}`
      }
    >
      {toolbar}
      <div className={classes.body}>{children}</div>
    </div>
  );
}
