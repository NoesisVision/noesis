import {
  type CodeBlockEditorProps,
  readOnly$,
  useCellValue,
  useCodeBlockEditorContext,
} from '@mdxeditor/editor';
import { useEffect, useState } from 'react';
import { Text } from '#/shared/design-system/text.tsx';
import { MermaidDiagram } from './mermaid-diagram.tsx';
import classes from './markdown-editor.module.css';

const SETTLE_MS = 500;

export function MermaidFence({ code }: CodeBlockEditorProps) {
  const { setCode } = useCodeBlockEditorContext();
  const readOnly = useCellValue(readOnly$);

  if (readOnly) return <Drawing source={code} />;
  return <MermaidSource source={code} onChange={setCode} />;
}

export function MermaidSource({
  source,
  onChange,
}: {
  source: string;
  onChange: (source: string) => void;
}) {
  const [draft, setDraft] = useState(source);
  const settled = useSettled(draft);

  return (
    <div className={classes.fence}>
      <textarea
        className={classes.fenceSource}
        aria-label="Mermaid diagram source"
        spellCheck={false}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          onChange(event.target.value);
        }}
        onKeyDown={(event) => event.nativeEvent.stopImmediatePropagation()}
      />
      <div className={classes.fencePreview}>
        <Drawing source={settled} />
      </div>
    </div>
  );
}

function Drawing({ source }: { source: string }) {
  if (source.trim() === '') {
    return (
      <Text c="dimmed" size="sm">
        Write a diagram to see it drawn.
      </Text>
    );
  }
  return <MermaidDiagram chart={source} />;
}

function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [value]);

  return settled;
}
