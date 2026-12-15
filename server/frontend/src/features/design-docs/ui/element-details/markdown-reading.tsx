import { MarkdownEditor } from '#/shared/ui/markdown-editor.tsx';
import classes from './markdown-reading.module.css';

export function MarkdownReading({ markdown }: { markdown: string }) {
  return (
    <div className={classes.reading}>
      <MarkdownEditor
        key={markdown}
        markdown={markdown}
        headingLevel={4}
        readOnly
        noMargin
        fallback={null}
      />
    </div>
  );
}
