import { IconFileText } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useId } from 'react';
import { ChangePicker } from '#/features/changes/ui/change-picker.tsx';
import { Box } from '#/shared/design-system/box';
import { NavLink } from '#/shared/design-system/nav-link';
import { ScrollArea } from '#/shared/design-system/scroll-area';
import { Text } from '#/shared/design-system/text';
import { EdgeToggle } from '#/shared/ui/edge-toggle.tsx';
import {
  ACTIVE_OPTIONS,
  APP_PUBLIC_NAV,
  DESIGN_DOCS_NAV,
  DOCUMENTS_NAV,
  type NavItem,
} from '#/shell/navigation/nav-items.ts';
import {
  type ChangeNavChild,
  useChangeNav,
} from '#/shell/navigation/use-change-nav.ts';
import { RailIcons } from './rail-icons.tsx';
import { appLinkTo, DesignDocTile, DesignDocViews } from './rail-parts.tsx';
import classes from './rail.module.css';

const ROW_PARTS = { label: classes.rowLabel };

interface RailProps {
  collapsed: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}

export function Rail({ collapsed, onToggle, onNavigate }: RailProps) {
  const label = collapsed ? 'Expand sidebar' : 'Collapse to icons';
  return (
    <Box
      component="nav"
      aria-label="Main"
      className={classes.frame}
      data-collapsed={collapsed || undefined}
    >
      {collapsed ? (
        <RailIcons onNavigate={onNavigate} />
      ) : (
        <RailList onNavigate={onNavigate} />
      )}
      <EdgeToggle expanded={!collapsed} label={label} onToggle={onToggle} />
    </Box>
  );
}

interface RailListProps {
  onNavigate: (() => void) | undefined;
}

function RailList({ onNavigate }: RailListProps) {
  const { changes, activeChange, params, children } = useChangeNav();
  const documents = children[DOCUMENTS_NAV.to] ?? [];
  const designDocs = children[DESIGN_DOCS_NAV.to] ?? [];
  const [overview] = APP_PUBLIC_NAV.changes;

  return (
    <Box className={classes.rail}>
      <Box className={classes.card}>
        <Box p={6}>
          <ChangePicker
            changes={changes}
            current={activeChange}
            onNavigate={onNavigate}
          />
        </Box>
        <Box className={classes.divider} />
        <ScrollArea className={classes.list} type="hover">
          <Box className={classes.listInner}>
            {overview && (
              <NavLink
                className={classes.row}
                classNames={ROW_PARTS}
                label={overview.label}
                data-page-tone={overview.tone}
                leftSection={<overview.icon size={17} stroke={1.7} />}
                disabled={activeChange === null}
                onClick={onNavigate}
                renderRoot={(props) => (
                  <Link
                    {...props}
                    to={overview.to}
                    params={params}
                    activeOptions={ACTIVE_OPTIONS}
                    viewTransition
                  />
                )}
              />
            )}

            <Section entry={DOCUMENTS_NAV} count={documents.length}>
              {documents.map((item) => (
                <NavLink
                  key={item.id}
                  className={classes.row}
                  classNames={ROW_PARTS}
                  label={item.name}
                  data-page-tone={DOCUMENTS_NAV.tone}
                  leftSection={<IconFileText size={17} stroke={1.7} />}
                  onClick={onNavigate}
                  renderRoot={(props) => (
                    <Link
                      {...props}
                      {...item.link}
                      activeOptions={ACTIVE_OPTIONS}
                      viewTransition
                    />
                  )}
                />
              ))}
            </Section>

            <Section entry={DESIGN_DOCS_NAV} count={designDocs.length}>
              {designDocs.map((item) =>
                item.open ? (
                  <OpenDesignDoc
                    key={item.id}
                    item={item}
                    onNavigate={onNavigate}
                  />
                ) : (
                  <NavLink
                    key={item.id}
                    className={classes.row}
                    classNames={ROW_PARTS}
                    label={item.name}
                    leftSection={<DesignDocTile open={false} />}
                    onClick={onNavigate}
                    renderRoot={(props) => (
                      <Link
                        {...props}
                        {...item.link}
                        activeOptions={ACTIVE_OPTIONS}
                        viewTransition
                      />
                    )}
                  />
                ),
              )}
            </Section>
          </Box>
        </ScrollArea>
      </Box>

      {APP_PUBLIC_NAV.documentation.map((entry) => (
        <NavLink
          key={entry.to}
          className={classes.appLink}
          label={entry.label}
          leftSection={<entry.icon size={18} stroke={1.7} />}
          {...appLinkTo(entry, onNavigate)}
        />
      ))}
    </Box>
  );
}

interface SectionProps {
  entry: NavItem;
  count: number;
  children: ReactNode;
}

function Section({ entry, count, children }: SectionProps) {
  const labelId = useId();
  return (
    <Box
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-labelledby={labelId}
      className={classes.section}
    >
      <Box className={classes.sectionHead}>
        <Box component="span" id={labelId} className={classes.sectionLabel}>
          {entry.label}
        </Box>
        <Box component="span" className={classes.count} aria-hidden>
          {count}
        </Box>
      </Box>
      {children}
    </Box>
  );
}

interface OpenDesignDocProps {
  item: ChangeNavChild;
  onNavigate: (() => void) | undefined;
}

function OpenDesignDoc({ item, onNavigate }: OpenDesignDocProps) {
  const labelId = useId();
  return (
    <Box
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-labelledby={labelId}
    >
      <Box className={classes.openDoc}>
        <DesignDocTile open />
        <Text
          component="span"
          id={labelId}
          fw={600}
          size="sm"
          lh={1.35}
          lineClamp={2}
        >
          {item.name}
        </Text>
      </Box>
      <DesignDocViews item={item} onNavigate={onNavigate} />
    </Box>
  );
}
