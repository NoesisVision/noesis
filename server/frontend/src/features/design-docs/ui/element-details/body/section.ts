import { type ComponentType, createElement, type ReactElement } from 'react';

export type Section<Props> = ComponentType<Props> & {
  shows?: (props: Props) => boolean;
};

export function section<Props extends object>(
  Component: Section<Props>,
  key: string,
  props: Props,
): ReactElement[] {
  if (Component.shows && !Component.shows(props)) return [];
  return [createElement(Component, { ...props, key })];
}
