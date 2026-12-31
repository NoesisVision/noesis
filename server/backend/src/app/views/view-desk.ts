import { err, ok, type Result } from 'neverthrow';
import { z } from 'zod';
import {
  BuildingBlockKind,
  type SystemModel,
} from '#backend/app/system-model/system-model';
import {
  type DesignMark,
  type ModelElement,
  ModelElements,
} from './model-elements';
import { VIEW_NAME_LENGTH } from './views';

export interface HeldSlice {
  id: string;
  kind: 'layer' | 'deployable_unit' | 'view';
  name: string;
  holds: string[];
}

export type ViewAct =
  | {
      do: 'create';
      view: string;
      name: string;
      elements: string[];
      named: string[];
    }
  | { do: 'add' | 'remove'; view: string; elements: string[]; named: string[] }
  | { do: 'rename'; view: string; name: string }
  | { do: 'delete'; view: string }
  | { do: 'open'; view: string };

const LISTED = 200;

const NOTHING_DRAWN =
  'Nothing of that can be drawn: rules and scenarios are not drawn, and no behavior or manual process governs these. Nothing was changed.';

const MANY_AT_ONCE = 500;

const isManyAtOnce = (before: number, after: number) =>
  after > MANY_AT_ONCE &&
  (before <= MANY_AT_ONCE || after - before > MANY_AT_ONCE);

const manyAtOnce = (count: number) =>
  `That would put ${count} elements in the view, more than ${MANY_AT_ONCE}: too many to read on a diagram. Nothing was changed. Pick fewer: the building blocks the user means rather than whole modules. If the user wants all of it, ask them with AskUserQuestion whether to draw all ${count} elements, and call again with confirmed: true only when they choose it.`;

const Name = z.string().trim().min(1).max(VIEW_NAME_LENGTH);
const Elements = z
  .array(z.string())
  .min(1)
  .describe('Ids of elements, exactly as search_elements gives them.');
const ViewId = z.string().describe('The id of a view, as list_views gives it.');
const Confirmed = z
  .boolean()
  .default(false)
  .describe(
    `True only after the user chose, in a question you asked them, to draw more than ${MANY_AT_ONCE} elements. Never on your own.`,
  );

const ElementKind = z.enum([
  'module',
  'behavior',
  'actor',
  'manual_process',
  'library',
  'deployment_container',
  'rule',
  'scenario',
  ...BuildingBlockKind.options,
]);

interface ViewToolSpec {
  description: string;
  input: z.ZodObject;
}

export const VIEW_TOOLS = {
  search_elements: {
    description:
      "Find elements of the model these views are of: for a design document's views, the newest scan with the design applied, each element the design adds, modifies or removes marked so. Business rules (kind rule) and the scenarios that illustrate them are found too. Every word must be in the id, name or definition, so use one short stem at a time (discount, not discounts). Leave words empty to list by kind, module or change.",
    input: z.strictObject({
      words: z.string().default(''),
      kinds: z.array(ElementKind).default([]),
      within: z
        .string()
        .nullable()
        .default(null)
        .describe('The id of a module or building block to look inside.'),
      changed: z
        .enum(['added', 'modified', 'removed', 'any'])
        .nullable()
        .default(null)
        .describe(
          "Only what the design document changes: 'any' for all of it. Null for everything.",
        ),
    }),
  },
  most_connected: {
    description:
      'List elements by how many relations they have with elements outside them, most first: what depends on them, what they call, hold, take or give back. Use it to find the most connected building blocks or behaviors.',
    input: z.strictObject({
      kinds: z.array(ElementKind).default([]),
      within: z
        .string()
        .nullable()
        .default(null)
        .describe('The id of a module to look inside.'),
      top: z.number().int().min(1).max(50).default(10),
    }),
  },
  get_relations: {
    description:
      'List what an element depends on, calls, holds, takes or gives back, and what does the same to it, its content included.',
    input: z.strictObject({ element: z.string() }),
  },
  list_views: {
    description:
      "List the views, and the model's layers and deployable units, with how many elements each holds.",
    input: z.strictObject({}),
  },
  get_view: {
    description:
      'List the ids of the elements in a view, layer or deployable unit.',
    input: z.strictObject({ view: ViewId }),
  },
  create_view: {
    description:
      'Make a new view and open it. An element comes with the modules round it and everything inside it; a rule or scenario brings the behaviors and manual processes that govern it, as rules and scenarios are not drawn.',
    input: z.strictObject({
      name: Name,
      elements: Elements,
      confirmed: Confirmed,
    }),
  },
  add_to_view: {
    description:
      'Add elements to a view, with the modules round them and everything inside them; a rule or scenario brings the behaviors and manual processes that govern it.',
    input: z.strictObject({
      view: ViewId,
      elements: Elements,
      confirmed: Confirmed,
    }),
  },
  remove_from_view: {
    description: 'Take elements out of a view, with everything inside them.',
    input: z.strictObject({ view: ViewId, elements: Elements }),
  },
  rename_view: {
    description:
      'Give a view, layer or deployable unit another name here. The model itself keeps its names.',
    input: z.strictObject({ view: ViewId, name: Name }),
  },
  delete_view: {
    description: 'Delete a view. Only when the user asks for it.',
    input: z.strictObject({ view: ViewId }),
  },
  open_view: {
    description: 'Show one view, layer or deployable unit on its own.',
    input: z.strictObject({ view: ViewId }),
  },
} as const satisfies Record<string, ViewToolSpec>;

export type ViewToolName = keyof typeof VIEW_TOOLS;

type ToolInput<Name extends ViewToolName> = z.infer<
  (typeof VIEW_TOOLS)[Name]['input']
>;

type Answer = Result<string, string>;

export interface ViewToolAnswer {
  text: string;
  refused: boolean;
}

export class ViewDesk {
  private readonly tools: ReadonlyMap<string, DeskTool>;
  private readonly elements: ModelElements;
  private slices: HeldSlice[];
  private acts: ViewAct[] = [];

  constructor(
    model: SystemModel,
    slices: readonly HeldSlice[],
    design: Readonly<Record<string, DesignMark>> = {},
  ) {
    this.elements = new ModelElements(model, design);
    this.slices = slices.map((slice) => ({ ...slice }));
    this.tools = new Map(
      [
        ...this.readingTools(),
        ...this.fillingTools(),
        ...this.keepingTools(),
      ].map((each) => [each.name, each]),
    );
  }

  run(name: ViewToolName, given: unknown): ViewToolAnswer {
    const found = this.tools.get(name);
    if (found === undefined) return { text: `No tool ${name}.`, refused: true };
    return found.run(given);
  }

  takeActs(): ViewAct[] {
    const taken = this.acts;
    this.acts = [];
    return taken;
  }

  private tooMany(
    before: number,
    after: number,
    confirmed: boolean,
  ): string | null {
    if (confirmed || !isManyAtOnce(before, after)) return null;
    return manyAtOnce(after);
  }

  private readingTools(): DeskTool[] {
    return [
      tool('search_elements', ({ words, kinds, within, changed }) => {
        const unknown = within === null ? null : this.unknownAmong([within]);
        if (unknown !== null) return err(unknown);
        const found = this.elements.search(words, kinds, within, changed);
        return listed(found.map(lineOf), 'elements');
      }),
      tool('most_connected', ({ kinds, within, top }) => {
        const unknown = within === null ? null : this.unknownAmong([within]);
        if (unknown !== null) return err(unknown);
        return listed(
          this.elements
            .mostConnected(kinds, within)
            .slice(0, top)
            .map(
              ({ element, relations }) =>
                `${lineOf(element)}: ${relations} relations`,
            ),
          'elements',
        );
      }),
      tool('get_relations', ({ element }) => {
        const unknown = this.unknownAmong([element]);
        if (unknown !== null) return err(unknown);
        return listed(
          this.elements
            .relatedTo(element)
            .map(({ kind, from, to }) => `${from} ${kind} ${to}`),
          'relations',
        );
      }),
      tool('list_views', () =>
        listed(
          this.slices.map(
            ({ id, kind, name, holds }) =>
              `${id} (${kind}) "${name}": ${holds.length} elements`,
          ),
          'views',
        ),
      ),
      tool('get_view', ({ view }) =>
        this.slice(view).andThen(({ holds }) => listed(holds, 'elements')),
      ),
    ];
  }

  private fillingTools(): DeskTool[] {
    return [
      tool('create_view', ({ name, elements, confirmed }) => {
        const problem =
          this.nameTaken(name, null) ?? this.unknownAmong(elements);
        if (problem !== null) return err(problem);
        const id = `view|${crypto.randomUUID()}`;
        const holds = this.elements.withSurroundings(elements);
        if (holds.length === 0) return err(NOTHING_DRAWN);
        const many = this.tooMany(0, holds.length, confirmed);
        if (many !== null) return err(many);
        this.slices.push({ id, kind: 'view', name, holds });
        this.acts.push({
          do: 'create',
          view: id,
          name,
          elements: holds,
          named: this.namesOf(elements),
        });
        return ok(
          `Created ${id} "${name}" with ${holds.length} elements.${this.standInFor(elements)}`,
        );
      }),
      tool('add_to_view', ({ view, elements, confirmed }) => {
        const unknown = this.unknownAmong(elements);
        if (unknown !== null) return err(unknown);
        return this.view(view).andThen((slice) => {
          const whole = this.elements.withSurroundings(elements);
          if (whole.length === 0) return err(NOTHING_DRAWN);
          const holds = [...new Set([...slice.holds, ...whole])];
          const many = this.tooMany(
            slice.holds.length,
            holds.length,
            confirmed,
          );
          if (many !== null) return err(many);
          slice.holds = holds;
          this.acts.push({
            do: 'add',
            view,
            elements: whole,
            named: this.namesOf(elements),
          });
          return ok(
            `"${slice.name}" holds ${slice.holds.length} elements now.${this.standInFor(elements)}`,
          );
        });
      }),
      tool('remove_from_view', ({ view, elements }) => {
        const unknown = this.unknownAmong(elements);
        if (unknown !== null) return err(unknown);
        return this.view(view).map((slice) => {
          const going = elements.flatMap((id) => this.elements.contentOf(id));
          const gone = new Set(going);
          slice.holds = slice.holds.filter((id) => !gone.has(id));
          this.acts.push({
            do: 'remove',
            view,
            elements: [...gone],
            named: this.namesOf(elements),
          });
          return `"${slice.name}" holds ${slice.holds.length} elements now.`;
        });
      }),
    ];
  }

  private keepingTools(): DeskTool[] {
    return [
      tool('rename_view', ({ view, name }) => {
        const taken = this.nameTaken(name, view);
        if (taken !== null) return err(taken);
        return this.slice(view).map((slice) => {
          slice.name = name;
          this.acts.push({ do: 'rename', view, name });
          return `Renamed to "${name}".`;
        });
      }),
      tool('delete_view', ({ view }) =>
        this.view(view).map(({ name }) => {
          this.slices = this.slices.filter(({ id }) => id !== view);
          this.acts.push({ do: 'delete', view });
          return `Deleted "${name}".`;
        }),
      ),
      tool('open_view', ({ view }) =>
        this.slice(view).map(({ name }) => {
          this.acts.push({ do: 'open', view });
          return `Opened "${name}".`;
        }),
      ),
    ];
  }

  private slice(id: string): Result<HeldSlice, string> {
    const found = this.slices.find((slice) => slice.id === id);
    return found === undefined
      ? err(`There is no view ${id}. Call list_views.`)
      : ok(found);
  }

  private view(id: string): Result<HeldSlice, string> {
    return this.slice(id).andThen((found) =>
      found.kind === 'view'
        ? ok(found)
        : err(
            `"${found.name}" is part of the model: it can be opened or renamed, not changed or deleted.`,
          ),
    );
  }

  private unknownAmong(ids: readonly string[]): string | null {
    const unknown = ids.filter((id) => this.elements.get(id) === null);
    return unknown.length === 0
      ? null
      : `The model has no ${unknown.join(', ')}. Use ids from search_elements; they start with their kind, like module|sales.orders.`;
  }

  private nameTaken(name: string, but: string | null): string | null {
    const taken = this.slices.some(
      (slice) =>
        slice.id !== but && slice.name.toLowerCase() === name.toLowerCase(),
    );
    return taken ? `The name "${name}" is taken.` : null;
  }

  private standInFor(ids: readonly string[]): string {
    return ids.some((id) => !this.elements.isDrawn(id))
      ? ' Rules and scenarios are not drawn: the behaviors and manual processes that govern them stand in for them.'
      : '';
  }

  private namesOf(ids: readonly string[]): string[] {
    return ids.flatMap((id) => this.elements.get(id)?.name ?? []);
  }
}

interface DeskTool {
  name: ViewToolName;
  run: (given: unknown) => ViewToolAnswer;
}

function tool<Name extends ViewToolName>(
  name: Name,
  work: (input: ToolInput<Name>) => Answer,
): DeskTool {
  const { input } = VIEW_TOOLS[name];
  return {
    name,
    run(given) {
      const parsed = input.safeParse(given);
      if (!parsed.success)
        return { text: z.prettifyError(parsed.error), refused: true };
      const answer = work(parsed.data as ToolInput<Name>);
      return answer.isOk()
        ? { text: answer.value, refused: false }
        : { text: answer.error, refused: true };
    },
  };
}

function listed(lines: readonly string[], what: string): Answer {
  if (lines.length === 0) return ok(`No ${what}.`);
  const more = lines.length - LISTED;
  return ok(
    [
      `${lines.length} ${what}:`,
      ...lines.slice(0, LISTED),
      ...(more > 0 ? [`… and ${more} more; narrow the search.`] : []),
    ].join('\n'),
  );
}

function lineOf({ id, kind, design }: ModelElement): string {
  return design === null
    ? `${id} (${kind})`
    : `${id} (${kind}, ${design} by the design)`;
}
