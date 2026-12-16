import { Handle, type HandleType, type Position } from '@xyflow/react';
import classes from './hidden-handle.module.css';

export function HiddenHandle({
  type,
  position,
}: {
  type: HandleType;
  position: Position;
}) {
  return (
    <Handle
      type={type}
      position={position}
      isConnectable={false}
      className={classes.handle}
    />
  );
}
