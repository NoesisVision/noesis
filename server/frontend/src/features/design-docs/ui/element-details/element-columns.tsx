import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { Splitter } from '#/shared/design-system/splitter.tsx';
import { PANE_FRAME, useStoredShares, useWideColumns } from '../columns.tsx';
import classes from './element-detail.module.css';

const SCENARIO_COLUMNS_KEY = 'noesis.designDocs.scenarioColumns';
const DEFAULT_SHARES = [60, 40];
const TWO_COLUMNS = 704;

export function ElementColumns({
  width,
  lead,
  sections,
  scenarios,
}: {
  width: number;
  lead: ReactNode;
  sections: ReactNode;
  scenarios: ReactNode | null;
}) {
  const [shares, setShares] = useStoredShares(
    SCENARIO_COLUMNS_KEY,
    DEFAULT_SHARES,
  );
  const wide = useWideColumns();

  const content = (
    <>
      {lead}
      <div className={classes.sections}>{sections}</div>
    </>
  );

  const below =
    scenarios === null ? null : (
      <aside className={clsx(classes.aside, classes.scenarioPane)}>
        {scenarios}
      </aside>
    );

  if (wide && (scenarios === null || width < TWO_COLUMNS)) {
    return (
      <div className={clsx(PANE_FRAME, classes.frame)} data-own-scroll>
        <div className={classes.scroller}>
          {content}
          {below}
        </div>
      </div>
    );
  }

  if (wide) {
    return (
      <Splitter
        className={classes.frames}
        data-own-scroll
        attributes={{ handle: { 'aria-label': 'Resize the scenarios' } }}
        sizes={shares}
        onSizeChange={(sizes) => setShares(sizes.map(Number))}
      >
        <Splitter.Pane
          defaultSize={shares[0] ?? DEFAULT_SHARES[0]!}
          min="20rem"
          className={PANE_FRAME}
        >
          <div className={classes.scroller}>{content}</div>
        </Splitter.Pane>
        <Splitter.Pane
          defaultSize={shares[1] ?? DEFAULT_SHARES[1]!}
          min="280px"
          className={clsx(PANE_FRAME, classes.scenarioPane)}
        >
          <div className={classes.scroller}>{scenarios}</div>
        </Splitter.Pane>
      </Splitter>
    );
  }

  if (scenarios === null) return content;

  if (width < TWO_COLUMNS) {
    return (
      <>
        {content}
        {below}
      </>
    );
  }

  return (
    <Splitter
      className={classes.split}
      classNames={{ handle: classes.splitHandle, thumb: classes.splitThumb }}
      attributes={{ handle: { 'aria-label': 'Resize the scenarios' } }}
      sizes={shares}
      onSizeChange={(sizes) => setShares(sizes.map(Number))}
    >
      <Splitter.Pane
        defaultSize={shares[0] ?? DEFAULT_SHARES[0]!}
        min="20rem"
        className={classes.splitPane}
      >
        {content}
      </Splitter.Pane>
      <Splitter.Pane
        defaultSize={shares[1] ?? DEFAULT_SHARES[1]!}
        min="280px"
        className={clsx(classes.splitPane, classes.scenarioPane)}
      >
        <div className={classes.stickyScenarios}>{scenarios}</div>
      </Splitter.Pane>
    </Splitter>
  );
}
