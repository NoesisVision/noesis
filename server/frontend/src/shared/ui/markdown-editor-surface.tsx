import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  ButtonWithTooltip,
  codeBlockPlugin,
  codeMirrorPlugin,
  CreateLink,
  headingsPlugin,
  insertCodeBlock$,
  InsertTable,
  InsertThematicBreak,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  ListsToggle,
  markdownShortcutPlugin,
  MDXEditor,
  quotePlugin,
  type RealmPlugin,
  Separator,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
  UndoRedo,
  usePublisher,
} from '@mdxeditor/editor';
import { IconChartDots3 } from '@tabler/icons-react';
import { clsx } from 'clsx';
import { useComputedColorScheme } from '#/shared/design-system/color-scheme.ts';
import {
  MERMAID_LANGUAGE,
  mermaidCodeBlock,
  NEW_DIAGRAM,
} from './mermaid-code-block.ts';
import { type HeadingDepth, nestedHeadingsPlugin } from './nested-headings.ts';
import classes from './markdown-editor.module.css';
import '@mdxeditor/editor/style.css';

export interface MarkdownEditorProps {
  markdown: string;
  onChange?: (markdown: string) => void;
  readOnly?: boolean;
  headingLevel?: HeadingDepth;
  noMargin?: boolean;
  blockTypes?: boolean;
  inline?: boolean;
  focusOnOpen?: boolean;
}

const CODE_LANGUAGES = {
  '': 'Plain text',
  ts: 'TypeScript',
  tsx: 'TSX',
  js: 'JavaScript',
  json: 'JSON',
  css: 'CSS',
  sh: 'Shell',
  [MERMAID_LANGUAGE]: 'Mermaid',
};

export default function MarkdownEditorSurface({
  markdown,
  onChange,
  readOnly = false,
  headingLevel = 2,
  noMargin = false,
  blockTypes = true,
  inline = false,
  focusOnOpen = false,
}: MarkdownEditorProps) {
  const scheme = useComputedColorScheme('light');
  const editor = (
    <MDXEditor
      markdown={markdown}
      onChange={onChange}
      readOnly={readOnly}
      // oxlint-disable-next-line jsx-a11y/no-autofocus
      autoFocus={focusOnOpen ? { defaultSelection: 'rootEnd' } : false}
      className={clsx(scheme === 'dark' && 'dark-theme', classes.popups)}
      contentEditableClassName={clsx(
        classes.content,
        readOnly ? classes.reading : classes.field,
        inline && classes.inline,
        noMargin && classes.noMargin,
      )}
      plugins={documentPlugins(headingLevel, readOnly, blockTypes)}
    />
  );
  return readOnly ? editor : <div className={classes.frame}>{editor}</div>;
}

function documentPlugins(
  headingLevel: HeadingDepth,
  readOnly: boolean,
  blockTypes: boolean,
): RealmPlugin[] {
  return [
    headingsPlugin(),
    nestedHeadingsPlugin({ topLevel: headingLevel }),
    listsPlugin(),
    quotePlugin(),
    thematicBreakPlugin(),
    linkPlugin(),
    linkDialogPlugin(),
    tablePlugin(),
    codeBlockPlugin({
      codeBlockEditorDescriptors: [mermaidCodeBlock],
      defaultCodeBlockLanguage: '',
    }),
    codeMirrorPlugin({ codeBlockLanguages: CODE_LANGUAGES }),
    markdownShortcutPlugin(),
    ...(readOnly
      ? []
      : [
          toolbarPlugin({
            toolbarContents: () => <Toolbar blockTypes={blockTypes} />,
            toolbarClassName: classes.toolbar,
          }),
        ]),
  ];
}

function Toolbar({ blockTypes }: { blockTypes: boolean }) {
  return (
    <>
      <UndoRedo />
      <Separator />
      <BoldItalicUnderlineToggles />
      {blockTypes && (
        <>
          <Separator />
          <BlockTypeSelect />
        </>
      )}
      <Separator />
      <ListsToggle />
      <Separator />
      <CreateLink />
      <InsertTable />
      <InsertThematicBreak />
      <InsertDiagram />
    </>
  );
}

function InsertDiagram() {
  const insertCodeBlock = usePublisher(insertCodeBlock$);

  return (
    <ButtonWithTooltip
      title="Insert diagram"
      aria-label="Insert diagram"
      onClick={() => {
        insertCodeBlock({ language: MERMAID_LANGUAGE, code: NEW_DIAGRAM });
      }}
    >
      <IconChartDots3 size={18} aria-hidden />
    </ButtonWithTooltip>
  );
}
