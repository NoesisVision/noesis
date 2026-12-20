import type { ComponentProps } from 'react';
import classes from './diagram-frame.module.css';

export function DiagramFrame({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={
        className === undefined
          ? classes.frame
          : `${classes.frame} ${className}`
      }
    />
  );
}
