import { err, ok, type Result } from 'neverthrow';
import { z } from 'zod';
import {
  BuildingBlockKind,
  type SystemModel,
} from '#backend/app/system-model/system-model';
import { ModelElements } from './model-elements';
import type { ViewTool } from './view-agent';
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

export const MANY_AT_ONCE = 500;

const isManyAtOnce = (before: number, after: number) =>
  after > MANY_AT_ONCE &&
  (before <= MANY_AT_ONCE || after - before > MANY_AT_ONCE);

const manyAtOnce = (count: number) =>
  `That would put ${count} elements in the view, more than ${MANY_AT_ONCE}: too many to read on a diagram. Nothing was changed. Pick fewer: the building blocks the user means rather than whole modules. If the user wants all of it, do not try again: say in one sentence that it would be ${count} elements and that they can confirm it with the button under your answer.`;

const Name = z.string().trim().min(1).max(VIEW_NAME_LENGTH);
const Elements = z
  .array(z.string())
  .min(1)
  .describe('Ids of elements, exactly as search_elements gives them.');
const ViewId = z.string().describe('The id of a view, as list_views gives it.');

type Answer = Result<string, string>;

export class ViewDesk {
  readonly tools: readonly ViewTool[];
  private readonly elements: ModelElements;
  private slices: HeldSlice[];
  private acts: ViewAct[] = [];
  private readonly allowsMany: boolean;
  private askedMany: number | null = null;

  constructor(
    model: SystemModel,
    slices: readonly HeldSlice[],
    allowsMany = false,
  ) {
    this.allowsMany = allowsMany;
    this.elements = new ModelElements(model);
    this.slices = slices.map((slice) => ({ ...slice }));
    this.tools = [
      ...this.readingTools(),
      ...this.fillingTools(),
      ...this.keepingTools(),
    ];
  }

  takeActs(): ViewAct[] {
    const taken = this.acts;
    this.acts = [];
    return taken;
  }

  takeAskedMany(): number | null {
    const asked = this.askedMany;
    this.askedMany = null;
    return asked;
  }

  private tooMany(before: number, after: number): string | null {
    if (this.allowsMany || !isManyAtOnce(before, after)) return null;
    this.askedMany = Math.max(this.askedMany ?? 0, after);
    return manyAtOnce(after);
  }

  private readingTools(): ViewTool[] {
    return [
      tool(
        'search_elements',
        'Find elements of the system model. Every word must be in the id, name or definition, so use one short stem at a time (discount, not discounts). Leave words empty to list by kind or module.',
        z.strictObject({
          words: z.string().default(''),
          kinds: z
            .array(
              z.enum([
                'module',
                'behavior',
                'actor',
                'manual_process',
                'library',
                'deployment_container',
                ...BuildingBlockKind.options,
              ]),
            )
            .default([]),
          within: z
            .string()
            .nullable()
            .default(null)
            .describe('The id of a module or building block to look inside.'),
        }),
        ({ words, kinds, within }) => {
          const unknown = within === null ? null : this.unknownAmong([within]);
          if (unknown !== null) return err(unknown);
          const found = this.elements.search(words, kinds, within);
          return listed(
            found.map(({ id, kind }) => `${id} (${kind})`),
            'elements',
          );
        },
      ),
      tool(
        'get_relations',
        'List what an element depends on, calls, holds, takes or gives back, and what does the same to it, its content included.',
        z.strictObject({ element: z.string() }),
        ({ element }) => {
          const unknown = this.unknownAmong([element]);
          if (unknown !== null) return err(unknown);
          return listed(
            this.elements
              .relatedTo(element)
              .map(({ kind, from, to }) => `${from} ${kind} ${to}`),
            'relations',
          );
        },
      ),
      tool(
        'list_views',
        "List the views, and the model's layers and deployable units, with how many elements each holds.",
        z.strictObject({}),
        () =>
          listed(
            this.slices.map(
              ({ id, kind, name, holds }) =>
                `${id} (${kind}) "${name}": ${holds.length} elements`,
            ),
            'views',
          ),
      ),
      tool(
        'get_view',
        'List the ids of the elements in a view, layer or deployable unit.',
        z.strictObject({ view: ViewId }),
        ({ view }) =>
          this.slice(view).andThen(({ holds }) => listed(holds, 'elements')),
      ),
    ];
  }

  private fillingTools(): ViewTool[] {
    return [
      tool(
        'create_view',
        'Make a new view and open it. An element comes with the modules round it and everything inside it.',
        z.strictObject({ name: Name, elements: Elements }),
        ({ name, elements }) => {
          const problem =
            this.nameTaken(name, null) ?? this.unknownAmong(elements);
          if (problem !== null) return err(problem);
          const id = `view|${crypto.randomUUID()}`;
          const holds = this.elements.withSurroundings(elements);
          const many = this.tooMany(0, holds.length);
          if (many !== null) return err(many);
          this.slices.push({ id, kind: 'view', name, holds });
          this.acts.push({
            do: 'create',
            view: id,
            name,
            elements: holds,
            named: this.namesOf(elements),
          });
          return ok(`Created ${id} "${name}" with ${holds.length} elements.`);
        },
      ),
      tool(
        'add_to_view',
        'Add elements to a view, with the modules round them and everything inside them.',
        z.strictObject({ view: ViewId, elements: Elements }),
        ({ view, elements }) => {
          const unknown = this.unknownAmong(elements);
          if (unknown !== null) return err(unknown);
          return this.view(view).andThen((slice) => {
            const whole = this.elements.withSurroundings(elements);
            const holds = [...new Set([...slice.holds, ...whole])];
            const many = this.tooMany(slice.holds.length, holds.length);
            if (many !== null) return err(many);
            slice.holds = holds;
            this.acts.push({
              do: 'add',
              view,
              elements: whole,
              named: this.namesOf(elements),
            });
            return ok(
              `"${slice.name}" holds ${slice.holds.length} elements now.`,
            );
          });
        },
      ),
      tool(
        'remove_from_view',
        'Take elements out of a view, with everything inside them.',
        z.strictObject({ view: ViewId, elements: Elements }),
        ({ view, elements }) => {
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
        },
      ),
    ];
  }

  private keepingTools(): ViewTool[] {
    return [
      tool(
        'rename_view',
        'Give a view, layer or deployable unit another name here. The model itself keeps its names.',
        z.strictObject({ view: ViewId, name: Name }),
        ({ view, name }) => {
          const taken = this.nameTaken(name, view);
          if (taken !== null) return err(taken);
          return this.slice(view).map((slice) => {
            slice.name = name;
            this.acts.push({ do: 'rename', view, name });
            return `Renamed to "${name}".`;
          });
        },
      ),
      tool(
        'delete_view',
        'Delete a view. Only when the user asks for it.',
        z.strictObject({ view: ViewId }),
        ({ view }) =>
          this.view(view).map(({ name }) => {
            this.slices = this.slices.filter(({ id }) => id !== view);
            this.acts.push({ do: 'delete', view });
            return `Deleted "${name}".`;
          }),
      ),
      tool(
        'open_view',
        'Show one view, layer or deployable unit on its own.',
        z.strictObject({ view: ViewId }),
        ({ view }) =>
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
      : `The model has no ${unknown.join(', ')}. Use ids from search_elements.`;
  }

  private nameTaken(name: string, but: string | null): string | null {
    const taken = this.slices.some(
      (slice) =>
        slice.id !== but && slice.name.toLowerCase() === name.toLowerCase(),
    );
    return taken ? `The name "${name}" is taken.` : null;
  }

  private namesOf(ids: readonly string[]): string[] {
    return ids.flatMap((id) => this.elements.get(id)?.name ?? []);
  }
}

function tool<Input extends z.ZodObject>(
  name: string,
  description: string,
  input: Input,
  work: (input: z.infer<Input>) => Answer,
): ViewTool {
  return {
    name,
    description,
    input,
    run(given) {
      const parsed = input.safeParse(given);
      if (!parsed.success)
        return { text: z.prettifyError(parsed.error), refused: true };
      const answer = work(parsed.data);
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
