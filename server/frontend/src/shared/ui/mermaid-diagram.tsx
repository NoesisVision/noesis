import { IconMaximize } from '@tabler/icons-react';
import { useEffect, useId, useState } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Alert } from '#/shared/design-system/alert.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { useComputedColorScheme } from '#/shared/design-system/color-scheme.ts';
import {
  useDisclosure,
  useMantineTheme,
} from '#/shared/design-system/hooks.ts';
import { Text } from '#/shared/design-system/text.tsx';
import { measureText as measure } from './mermaid-canvas/measure-text.ts';
import { MermaidCanvas } from './mermaid-canvas/mermaid-canvas.tsx';
import {
  type DiagramGraph,
  graphKindOf,
  graphOf,
  type MermaidDiagramData,
} from './mermaid-canvas/mermaid-graph.ts';
import {
  type DiagramLayout,
  layoutDiagram,
} from './mermaid-canvas/mermaid-layout.ts';
import {
  type MermaidSequenceDb,
  sequenceOf,
} from './mermaid-canvas/mermaid-sequence.ts';
import { diagramCss, diagramTheme } from './mermaid-diagram-theme.ts';
import { MermaidViewer } from './mermaid-viewer.tsx';
import classes from './mermaid-diagram.module.css';

type Drawing =
  | { state: 'drawing' }
  | { state: 'drawn'; svg: string }
  | { state: 'graph'; graph: DiagramGraph; layout: DiagramLayout }
  | { state: 'failed'; reason: string };

interface ParsedDb {
  getData?: () => Omit<MermaidDiagramData, 'type'>;
  getDirection?: () => string | undefined;
}

async function graphFor(
  mermaid: typeof import('mermaid').default,
  chart: string,
): Promise<{ graph: DiagramGraph; layout: DiagramLayout } | null> {
  const parsed = await mermaid.mermaidAPI.getDiagramFromText(chart);
  if (parsed.type === 'sequence') {
    await document.fonts?.ready;
    return sequenceOf(parsed.db as MermaidSequenceDb, measure);
  }
  if (graphKindOf(parsed.type) === null) return null;
  const db = parsed.db as ParsedDb;
  const data = db.getData?.();
  if (data === undefined) return null;
  const graph = graphOf({
    ...data,
    type: parsed.type,
    direction: db.getDirection?.() ?? data.direction,
  });
  if (graph === null || graph.boxes.length === 0) return null;
  await document.fonts?.ready;
  return { graph, layout: await layoutDiagram(graph, measure) };
}

export function MermaidDiagram({ chart }: { chart: string }) {
  const scheme = useComputedColorScheme('light');
  const theme = useMantineTheme();
  const [drawing, setDrawing] = useState<Drawing>({ state: 'drawing' });
  const [viewing, viewer] = useDisclosure(false);
  const id = `mermaid-${useId().replaceAll(':', '')}`;

  useEffect(() => {
    let live = true;

    void (async () => {
      try {
        const { default: mermaid } = await import('mermaid');
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: diagramTheme(theme, scheme),
          themeCSS: diagramCss(theme, scheme),
        });
        const drawn = await graphFor(mermaid, chart);
        if (drawn !== null) {
          if (live) setDrawing({ state: 'graph', ...drawn });
          return;
        }
        const { svg } = await mermaid.render(id, chart);
        if (live) setDrawing({ state: 'drawn', svg });
      } catch (error) {
        if (live) setDrawing({ state: 'failed', reason: String(error) });
      }
    })();

    return () => {
      live = false;
    };
  }, [chart, id, scheme, theme]);

  if (drawing.state === 'drawing') {
    return (
      <Text component="output" c="dimmed" size="sm">
        Drawing diagram…
      </Text>
    );
  }

  if (drawing.state === 'failed') {
    return (
      <Alert color="red" title="Could not draw this diagram">
        <Text size="sm">{drawing.reason}</Text>
        <Text component="pre" size="sm" className={classes.diagramSource}>
          {chart}
        </Text>
      </Alert>
    );
  }

  const name = diagramName(chart);
  if (drawing.state === 'graph') {
    return (
      <>
        <MermaidCanvas
          graph={drawing.graph}
          layout={drawing.layout}
          name={name}
          onFullScreen={viewer.open}
        />
        <MermaidViewer name={name} opened={viewing} onClose={viewer.close}>
          <MermaidCanvas
            graph={drawing.graph}
            layout={drawing.layout}
            name={name}
            fullScreen
          />
        </MermaidViewer>
      </>
    );
  }

  return (
    <Box className={classes.frame}>
      <Box
        className={classes.diagram}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-label={name}
        // oxlint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: drawing.svg }}
      />
      <Box className={classes.expand}>
        <ActionIcon
          variant="default"
          aria-label="Open diagram full screen"
          title="Open diagram full screen"
          onClick={viewer.open}
        >
          <IconMaximize size={18} stroke={1.6} aria-hidden />
        </ActionIcon>
      </Box>
      <MermaidViewer
        svg={drawing.svg}
        name={name}
        opened={viewing}
        onClose={viewer.close}
      />
    </Box>
  );
}

function diagramName(chart: string): string {
  const lines = chart.split('\n');
  for (const line of lines) {
    const declared = accessibleTitle(line);
    if (declared !== null) return declared;
  }
  return `${diagramKind(lines)} diagram`;
}

const ACC_TITLE = 'accTitle:';
const ACC_PREFIX = 'acc';

function accessibleTitle(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(ACC_TITLE)) return null;
  const declared = trimmed.slice(ACC_TITLE.length).trim();
  return declared === '' ? null : declared;
}

function diagramKind(lines: string[]): string {
  for (const line of lines) {
    const word = line.trim().split(/\s/)[0] ?? '';
    if (word !== '' && !word.startsWith(ACC_PREFIX)) {
      return word.replace(/-v\d+$/, '');
    }
  }
  return 'mermaid';
}
