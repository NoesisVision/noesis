import { describe, expect, it } from 'bun:test';
import { normalizeCode } from '#backend/app/scanners/code-normalizer/code-normalizer';
import {
  type Annotation,
  type AnnotationValue,
  CodeModelFile,
  type DeclarationNode,
  type Edge,
  type Language,
  type LanguageBag,
  type MethodNode,
  type Modifier,
  type ParseManifest,
  type Signature,
  type SourceSpan,
  type Specs,
  type SpecStep,
  type StubNode,
  type TypeKind,
  type TypeParameter,
  type TypeRef,
  type Visibility,
} from '#backend/app/scanners/code-parsers/code-model';
import type { ParsedCode } from '#backend/app/scanners/code-parsers/code-parser';
import { csharpLiterals } from '#backend/app/scanners/metadata-reader/csharp-literals';
import { javaLiterals } from '#backend/app/scanners/metadata-reader/java-literals';
import { readMetadata } from '#backend/app/scanners/metadata-reader/metadata-reader';
import { CodeIndex } from '#backend/app/scanners/system-model-builder/code/code-index';
import {
  NamespaceConfig,
  type NamespaceConfigInput,
} from '#backend/app/scanners/system-model-builder/shared/namespace-config';
import { byRelation } from '#backend/app/scanners/system-model-builder/shared/relation-order';
import {
  type SystemModelBuildResult,
  SystemModelBuilder,
} from '#backend/app/scanners/system-model-builder/system-model-builder';
import {
  BUILDING_BLOCK_PURPOSES,
  SystemModel,
} from '#backend/app/system-model/system-model';
import {
  blocksOfLibrary,
  modulesOfUnit,
  containedBy,
  exposedBy,
  extendsOf,
  inputOf,
  invokesOf,
  layersHolding,
  librariesEmbeddedBy,
  outputOf,
  stateOf,
} from '../support/relations';

type Nullable = Extract<TypeRef, { nullable: boolean }>;
const named = (type: string, ...typeArguments: TypeRef[]): Nullable => ({
  kind: 'named',
  type,
  typeArguments,
  unbound: false,
  nullable: false,
});
const prim = (name: string): Nullable => ({
  kind: 'primitive',
  name,
  nullable: false,
});
const nullable = (ref: Nullable): TypeRef => ({ ...ref, nullable: true });
const arr = (element: TypeRef): TypeRef => ({
  kind: 'array',
  element,
  rank: 1,
  nullable: false,
});
const tparam = (owner: string, ordinal = 0): TypeRef => ({
  kind: 'typeParameter',
  owner,
  ordinal,
  nullable: false,
});
const VOID: TypeRef = { kind: 'void' };

const SYS = {
  task: 'T:System.Threading.Tasks.Task',
  taskOf: 'T:System.Threading.Tasks.Task`1',
  valueTaskOf: 'T:System.Threading.Tasks.ValueTask`1',
  nullableOf: 'T:System.Nullable`1',
  guid: 'T:System.Guid',
  dateTime: 'T:System.DateTime',
  list: 'T:System.Collections.Generic.List`1',
  enumerable: 'T:System.Collections.Generic.IEnumerable`1',
  dictionary: 'T:System.Collections.Generic.Dictionary`2',
  func: 'T:System.Func`2',
  cancellation: 'T:System.Threading.CancellationToken',
  object: 'T:System.Object',
};

const JAVA = {
  boolean: 'T:java.lang.Boolean',
  string: 'T:java.lang.String',
  list: 'T:java.util.List`1',
  collection: 'T:java.util.Collection`1',
};

const ANNOTATIONS = 'T:NoesisVision.Annotations';
type ArgumentInput = string | boolean | null;

function attr(
  short: string,
  args: Record<string, ArgumentInput> = {},
): Annotation {
  return {
    type: named(`${ANNOTATIONS}.${short}`),
    arguments: Object.entries(args).map(([name, value]) => ({
      name,
      positional: name === 'name' || name === 'markdownText',
      value: argumentValue(value),
    })),
  };
}

function argumentValue(value: ArgumentInput): AnnotationValue {
  if (value === null) return { kind: 'literal', text: 'null' };
  return { kind: 'literal', text: JSON.stringify(value) };
}

const aggregate = (name: string | null = null) =>
  attr('Logical.AggregateAttribute', { name });
const entity = (name: string | null = null) =>
  attr('Logical.EntityAttribute', { name });
const valueObject = (name: string | null = null) =>
  attr('Logical.ValueObjectAttribute', { name });
const repository = (name: string | null = null) =>
  attr('Logical.RepositoryAttribute', { name });
const domainService = () => attr('Logical.DomainServiceAttribute');
const inAdapter = (name: string | null = null) =>
  attr('Logical.InAdapterAttribute', { name });
const behavior = (name: string | null = null) =>
  attr('Logical.BehaviorAttribute', { name });
const definition = (markdownText: string) =>
  attr('Logical.DefinitionAttribute', { markdownText });
const domainModel = () => attr('Domain.DomainModelAttribute');
const excludeFromScan = (args: Record<string, ArgumentInput> = {}) =>
  attr('ExcludeFromScanAttribute', args);
const layer = (name: string | null, args: Record<string, ArgumentInput> = {}) =>
  attr('Logical.LayerAttribute', { name, ...args });
const notSourceOfTruth = () => attr('Logical.IsNotSourceOfTruthAttribute');
const library = (name: string | null = null) =>
  attr('Logical.LibraryAttribute', { name });
const deployableUnit = (name: string | null = null) =>
  attr('Infrastructure.DeployableUnitAttribute', { name });

const javaAnnotation = (
  short: string,
  args: Record<string, ArgumentInput> = {},
): Annotation => ({
  type: named(`T:vision.noesis.annotations.${short}`),
  arguments: Object.entries(args).map(([name, value]) => ({
    name,
    positional: name === 'value',
    value: argumentValue(value),
  })),
});

interface TypeOptions {
  kind?: TypeKind;
  annotations?: Annotation[];
  visibility?: Visibility;
  modifiers?: Modifier[];
  typeParameters?: TypeParameter[];
  extends?: TypeRef[];
  implements?: TypeRef[];
  documentation?: string | null;
  file?: string;
  delegate?: SignatureInput;
}

interface ParameterInput {
  name: string;
  type: TypeRef;
  optional?: boolean;
  annotations?: Annotation[];
}

interface SignatureInput {
  parameters?: ParameterInput[];
  returns?: TypeRef;
  returnAnnotations?: Annotation[];
}

function signatureOf({
  parameters,
  returns,
  returnAnnotations,
}: SignatureInput): Signature {
  return {
    parameters: (parameters ?? []).map((parameter) => ({
      name: parameter.name,
      type: parameter.type,
      passing: 'value',
      variadic: false,
      optional: parameter.optional ?? false,
      defaultValue: parameter.optional ? 'default' : null,
      annotations: parameter.annotations ?? [],
      languageSpecific: {},
    })),
    returnType: returns ?? VOID,
    returnPassing: 'value',
    returnAnnotations: returnAnnotations ?? [],
  };
}

interface MethodOptions {
  languageSpecific?: LanguageBag;
  parameters?: ParameterInput[];
  returns?: TypeRef;
  returnAnnotations?: Annotation[];
  annotations?: Annotation[];
  visibility?: Visibility;
  modifiers?: Modifier[];
  methodKind?: MethodNode['methodKind'];
  origin?: 'declared' | 'generated';
  typeParameters?: TypeParameter[];
  overrides?: string[];
  implementsMember?: string[];
  invokes?: string[];
  documentation?: string | null;
  file?: string;
}

interface MemberOptions {
  languageSpecific?: LanguageBag;
  annotations?: Annotation[];
  visibility?: Visibility;
  modifiers?: Modifier[];
  origin?: 'declared' | 'generated';
  documentation?: string | null;
  accessors?: ('get' | 'set' | 'init' | 'add' | 'remove')[];
  indexer?: boolean;
  constantValue?: string | null;
  enumMember?: boolean;
  file?: string;
  line?: number;
}

function typeParameter(
  name: string,
  ordinal: number,
  constraints: TypeRef[] = [],
): TypeParameter {
  return {
    name,
    ordinal,
    annotations: [],
    variance: 'invariant',
    constraints: constraints.map((type) => ({ kind: 'type', type })),
    languageSpecific: {},
  };
}

class ArtifactBuilder {
  readonly id: string;
  private readonly nodes: DeclarationNode[] = [];
  private readonly edges: Edge[] = [];
  private readonly stubs: StubNode[] = [];
  private specsSection: Specs | null = null;
  private readonly annotations: Annotation[];
  private readonly dependencies: string[];
  private line = 1;

  constructor(
    readonly name: string,
    options: { annotations?: Annotation[]; dependsOn?: string[] } = {},
  ) {
    this.id = `A:${name}`;
    this.annotations = options.annotations ?? [];
    this.dependencies = options.dependsOn ?? [];
  }

  private location(file?: string, line?: number): SourceSpan {
    const startLine = line ?? this.line++;
    return {
      file: file ?? `${this.name}/${this.name}.cs`,
      startLine,
      startColumn: 1,
      endLine: startLine,
      endColumn: 1,
    };
  }

  private contains(parent: string, child: string): void {
    this.edges.push({ kind: 'CONTAINS', from: parent, to: child });
  }

  namespace(dotted: string, file?: string): this {
    const parts = dotted.split('.');
    for (let depth = 1; depth <= parts.length; depth++) {
      const id = `N:${parts.slice(0, depth).join('.')}`;
      const existing = this.nodes.find((node) => node.id === id);
      if (existing !== undefined) {
        if (file !== undefined) existing.locations.push(this.location(file));
        continue;
      }
      this.nodes.push({
        kind: 'namespace',
        id,
        name: parts[depth - 1]!,
        origin: 'declared',
        locations: [this.location(file)],
        annotations: [],
        documentation: null,
        languageSpecific: {},
      });
    }
    return this;
  }

  type(id: string, options: TypeOptions = {}): this {
    const path = id.slice(2);
    const plus = path.lastIndexOf('+');
    const dot = path.lastIndexOf('.');
    const namespace = plus === -1 && dot !== -1 ? path.slice(0, dot) : '';
    const parent = plus === -1 ? `N:${namespace}` : `T:${path.slice(0, plus)}`;
    if (plus === -1) {
      if (namespace === '') {
        if (!this.nodes.some((node) => node.id === 'N:')) {
          this.nodes.push({
            kind: 'namespace',
            id: 'N:',
            name: '',
            origin: 'declared',
            locations: [],
            annotations: [],
            documentation: null,
            languageSpecific: {},
          });
        }
      } else {
        this.namespace(namespace, options.file);
      }
    }
    const simple = path.slice(plus === -1 ? dot + 1 : plus + 1);
    this.nodes.push({
      kind: 'type',
      id,
      name: simple.replace(/`\d+$/, ''),
      origin: 'declared',
      locations: [this.location(options.file)],
      annotations: options.annotations ?? [],
      documentation: options.documentation ?? null,
      languageSpecific: {},
      typeKind: options.delegate ? 'delegate' : (options.kind ?? 'class'),
      visibility: options.visibility ?? 'public',
      modifiers: options.modifiers ?? [],
      typeParameters: options.typeParameters ?? [],
      underlyingType: null,
      delegateSignature: options.delegate
        ? signatureOf(options.delegate)
        : null,
      aliasOf: null,
    });
    this.contains(parent, id);
    for (const to of options.extends ?? []) {
      this.edges.push({ kind: 'EXTENDS', from: id, to });
    }
    for (const to of options.implements ?? []) {
      this.edges.push({ kind: 'IMPLEMENTS', from: id, to });
    }
    return this;
  }

  method(id: string, options: MethodOptions = {}): this {
    const hash = id.indexOf('#');
    const parent = `T:${id.slice(2, hash)}`;
    const name = id.slice(hash + 1, id.indexOf('(')).replace(/`\d+$/, '');
    this.nodes.push({
      kind: 'method',
      id,
      name,
      origin: options.origin ?? 'declared',
      locations: [this.location(options.file)],
      annotations: options.annotations ?? [],
      documentation: options.documentation ?? null,
      languageSpecific: options.languageSpecific ?? {},
      methodKind: options.methodKind ?? 'method',
      visibility: options.visibility ?? 'public',
      modifiers: options.modifiers ?? [],
      typeParameters: options.typeParameters ?? [],
      signature: signatureOf(options),
      extensionReceiver: null,
      bodiless: false,
    });
    this.contains(parent, id);
    for (const to of options.overrides ?? []) {
      this.edges.push({ kind: 'OVERRIDES', from: id, to });
    }
    for (const to of options.implementsMember ?? []) {
      this.edges.push({
        kind: 'IMPLEMENTS_MEMBER',
        from: id,
        to,
        interface: named(`T:${to.slice(2, to.indexOf('#'))}`),
        declaredOn: parent,
      });
    }
    for (const to of options.invokes ?? []) this.invokes(id, to);
    return this;
  }

  property(id: string, type: TypeRef, options: MemberOptions = {}): this {
    const path = id.slice(2);
    const dot = path.lastIndexOf('.');
    this.nodes.push({
      kind: 'property',
      id,
      name: path.slice(dot + 1),
      origin: options.origin ?? 'declared',
      locations: [this.location(options.file, options.line)],
      annotations: options.annotations ?? [],
      documentation: options.documentation ?? null,
      languageSpecific: options.languageSpecific ?? {},
      visibility: options.visibility ?? 'public',
      modifiers: options.modifiers ?? [],
      type,
      returnPassing: 'value',
      parameters: options.indexer
        ? [
            {
              name: 'index',
              type: prim('int'),
              passing: 'value',
              variadic: false,
              optional: false,
              defaultValue: null,
              annotations: [],
              languageSpecific: {},
            },
          ]
        : [],
      extensionReceiver: null,
      accessors: options.accessors ?? ['get', 'set'],
    });
    this.contains(`T:${path.slice(0, dot)}`, id);
    return this;
  }

  field(id: string, type: TypeRef, options: MemberOptions = {}): this {
    const path = id.slice(2);
    const dot = path.lastIndexOf('.');
    this.nodes.push({
      kind: 'field',
      id,
      name: path.slice(dot + 1),
      origin: options.origin ?? 'declared',
      locations: [this.location(options.file, options.line)],
      annotations: options.annotations ?? [],
      documentation: options.documentation ?? null,
      languageSpecific: options.languageSpecific ?? {},
      fieldKind: options.enumMember ? 'enumMember' : 'field',
      visibility: options.visibility ?? 'public',
      modifiers: options.modifiers ?? [],
      type,
      passing: 'value',
      constantValue: options.constantValue ?? null,
    });
    this.contains(`T:${path.slice(0, dot)}`, id);
    return this;
  }

  stub(
    id: string,
    kind: StubNode['kind'] = 'type',
    typeKind: TypeKind = 'class',
    name = id.slice(id.lastIndexOf('.') + 1),
  ): this {
    this.stubs.push({
      id,
      kind,
      name,
      typeKind: kind === 'type' ? typeKind : null,
      artifact: 'A:System.Runtime@10.0.0.0',
    });
    return this;
  }

  invokes(from: string, to: string): this {
    this.edges.push({
      kind: 'INVOKES',
      from,
      to,
      typeArguments: [],
      site: {
        location: this.location(),
        viaClosure: false,
        languageSpecific: {},
      },
      invocationKind: 'call',
      receiver: null,
    });
    return this;
  }

  specs(section: Partial<Specs>): this {
    this.specsSection = {
      rules: [],
      manualProcesses: [],
      actors: [],
      scenarios: [],
      ...section,
    };
    return this;
  }

  build(): CodeModelFile {
    const parts = {
      generator: { name: 'spec', version: '0' },
      artifact: {
        id: this.id,
        kind: 'source' as const,
        name: this.name,
        version: null,
        rootDirectory: this.name,
        target: 'net10.0',
        executable: false,
        dependencies: this.dependencies.map((id) => ({
          id,
          kind: 'source' as const,
          package: null,
        })),
        annotations: this.annotations,
        languageSpecific: {},
      },
      nodes: this.nodes,
      edges: this.edges,
      stubs: this.stubs,
      diagnostics: [],
    };
    return this.specsSection === null
      ? { schemaVersion: 1, ...parts }
      : { schemaVersion: 2, ...parts, specs: this.specsSection };
  }
}

const artifact = (
  name: string,
  options?: { annotations?: Annotation[]; dependsOn?: string[] },
) => new ArtifactBuilder(name, options);

function buildFrom(
  artifacts: ArtifactBuilder[],
  config: NamespaceConfigInput = {},
  language: Language = 'csharp',
): SystemModelBuildResult {
  return buildFiles(
    artifacts.map((a) => a.build()),
    config,
    language,
  );
}

function buildFiles(
  files: CodeModelFile[],
  config: NamespaceConfigInput = {},
  language: Language = 'csharp',
): SystemModelBuildResult {
  const manifest: ParseManifest = {
    schemaVersion: 1,
    generator: { name: 'spec', version: '0' },
    language,
    repository: { name: 'spec', revision: 'none' },
    root: '',
    artifacts: files.map((file) => ({
      id: file.artifact.id,
      file: `${file.artifact.name}.code-model.json`,
    })),
    diagnostics: [],
  };
  const built = new SystemModelBuilder({
    namespaces: NamespaceConfig.of(config),
  }).build(readMetadata(normalizeCode({ manifest, files })));
  SystemModel.parse({
    id: '019a0000-0000-7000-8000-000000000000',
    name: 'spec',
    scanned_at: '2026-10-21T00:00:00.000Z',
    ...built.model,
  });
  return built;
}

const ids = (items: readonly { id: string }[]) => items.map((item) => item.id);
const messages = (
  built: SystemModelBuildResult,
  level?: 'warning' | 'info' | 'debug',
) =>
  built.diagnostics
    .filter((d) => level === undefined || d.level === level)
    .map((d) => d.message);

function sales(): ArtifactBuilder {
  return artifact('Sales').type('T:Sales.Orders.Order', {
    annotations: [aggregate()],
  });
}
const ORDER = 'building_block|Sales.Orders.Order';

/**
 * Puts each Noesis stereotype `kinds` names on a type of the same name, as a
 * C# attribute in one model and as a Java annotation in another, and expects
 * each model to give every such type the kind `kinds` maps it to.
 */
function expectBothLanguagesToType(kinds: Record<string, string>): void {
  const shorts = Object.keys(kinds);
  const csharp = buildFrom([
    shorts.reduce(
      (built, short) =>
        built.type(`T:Sales.${short}`, {
          annotations: [attr(`Logical.${short}Attribute`)],
        }),
      artifact('Sales'),
    ),
  ]).model;
  const java = buildFrom(
    [
      shorts.reduce(
        (built, short) =>
          built.type(`T:com.acme.${short}`, {
            annotations: [javaAnnotation(short)],
          }),
        artifact('shop'),
      ),
    ],
    {},
    'java',
  ).model;
  for (const model of [csharp, java])
    expect<unknown>(
      Object.fromEntries(model.buildingBlocks.map((b) => [b.name, b.type])),
    ).toEqual(kinds);
}

describe('2. the annotation vocabulary', () => {
  it('reads a C# literal as the compiler spells it: quoted, verbatim, raw, or null', () => {
    expect<unknown>(csharpLiterals('"Customer order"')).toBe('Customer order');
    expect<unknown>(csharpLiterals('"Say \\"hi\\"\\n"')).toBe('Say "hi"\n');
    expect<unknown>(csharpLiterals('@"C:\\x ""quoted"""')).toBe(
      'C:\\x "quoted"',
    );
    expect<unknown>(csharpLiterals('"""  raw text  """')).toBe('raw text');
    expect<unknown>(csharpLiterals('"\\x41\\u00e9"')).toBe('Aé');
    expect<unknown>(csharpLiterals('null')).toBe(null);
    expect<unknown>(csharpLiterals('42')).toBe('42');
  });

  it('reads a Java literal as the compiler spells it: quoted, a text block, or null', () => {
    expect<unknown>(javaLiterals('"Zero total"')).toBe('Zero total');
    expect<unknown>(javaLiterals('"Caf\\u00e9\\n\\b"')).toBe('Café\n\b');
    expect<unknown>(
      javaLiterals('"""\n    Placed by the customer.\n    """'),
    ).toBe('Placed by the customer.');
    expect<unknown>(javaLiterals('null')).toBe(null);
    expect<unknown>(javaLiterals('42')).toBe('42');
  });

  const parsedIn = (language: Language, file: CodeModelFile): ParsedCode => ({
    manifest: {
      schemaVersion: 1,
      generator: { name: 'spec', version: '0' },
      language,
      repository: { name: 'spec', revision: 'none' },
      root: '',
      artifacts: [{ id: file.artifact.id, file: 'spec.code-model.json' }],
      diagnostics: [],
    },
    files: [file],
  });

  it('the metadata reader writes what the annotations of a file say as its metadata: per node, its roles and its definition', () => {
    const file = artifact('Sales')
      .type('T:Sales.Order', {
        annotations: [
          definition('*Short*'),
          entity(),
          aggregate('Customer order'),
        ],
      })
      .method('M:Sales.Order#Place()', {
        annotations: [behavior('Place order')],
      })
      .method('M:Sales.Order#Cancel()', { annotations: [domainModel()] })
      .method('M:Sales.Order#Describe()', {
        annotations: [definition('Says what it is')],
      })
      .build();
    const read = readMetadata(parsedIn('csharp', file)).files[0];

    expect<unknown>(read?.metadata).toEqual([
      {
        node: 'T:Sales.Order',
        roles: [
          { kind: 'buildingBlock', blockKind: 'entity', name: null },
          {
            kind: 'buildingBlock',
            blockKind: 'aggregate',
            name: 'Customer order',
          },
        ],
        definition: '*Short*',
      },
      {
        node: 'M:Sales.Order#Place()',
        roles: [{ kind: 'behavior', name: 'Place order' }],
        definition: null,
      },
      {
        node: 'M:Sales.Order#Describe()',
        roles: [],
        definition: 'Says what it is',
      },
    ]);
    expect<unknown>(read?.nodes).toBe(file.nodes);
    expect<unknown>(read?.edges).toBe(file.edges);
    expect<unknown>(CodeModelFile.safeParse(read).success).toBe(true);
  });

  it('the metadata reader reads each language by its own vocabulary', () => {
    const file = artifact('shop')
      .type('T:shop.Order', {
        annotations: [javaAnnotation('AggregateRoot')],
      })
      .method('M:shop.Order#place()', {
        annotations: [javaAnnotation('CommandHandler')],
      })
      .build();

    expect<unknown>(
      readMetadata(parsedIn('java', file)).files[0]?.metadata,
    ).toEqual([
      {
        node: 'T:shop.Order',
        roles: [{ kind: 'buildingBlock', blockKind: 'aggregate', name: null }],
        definition: null,
      },
      {
        node: 'M:shop.Order#place()',
        roles: [{ kind: 'behavior', name: null }],
        definition: null,
      },
    ]);
    expect<unknown>(
      readMetadata(parsedIn('csharp', file)).files[0]?.metadata,
    ).toEqual([]);
  });

  it('the metadata reader leaves a file that has its metadata as it is, so a parser may write it and reading twice changes nothing', () => {
    const file = artifact('Sales')
      .type('T:Sales.Order', { annotations: [aggregate()] })
      .build();
    const once = readMetadata(parsedIn('csharp', file));
    const byParser = parsedIn('csharp', { ...file, metadata: [] });

    expect<unknown>(readMetadata(once)).toBe(once);
    expect<unknown>(readMetadata(byParser)).toBe(byParser);
  });

  it('the metadata reader takes ApplyOnNamespace for set only when its literal reads true', () => {
    const notALiteral: Annotation = {
      type: named(`${ANNOTATIONS}.ExcludeFromScanAttribute`),
      arguments: [
        {
          name: 'ApplyOnNamespace',
          positional: false,
          value: { kind: 'other', text: 'Flags.All' },
        },
      ],
    };
    const file = artifact('Sales')
      .type('T:Sales.Absent', {
        annotations: [excludeFromScan(), layer('Domain')],
      })
      .type('T:Sales.Set', {
        annotations: [
          excludeFromScan({ ApplyOnNamespace: true }),
          layer('Domain', { ApplyOnNamespace: true }),
        ],
      })
      .type('T:Sales.Unset', {
        annotations: [
          excludeFromScan({ ApplyOnNamespace: false }),
          layer('Domain', { ApplyOnNamespace: false }),
        ],
      })
      .type('T:Sales.NotALiteral', { annotations: [notALiteral] })
      .build();

    expect<unknown>(
      readMetadata(parsedIn('csharp', file)).files[0]?.metadata,
    ).toEqual([
      {
        node: 'T:Sales.Absent',
        roles: [],
        definition: null,
        excluded: 'self',
        layer: { name: 'Domain', scope: 'self' },
      },
      {
        node: 'T:Sales.Set',
        roles: [],
        definition: null,
        excluded: 'namespace',
        layer: { name: 'Domain', scope: 'namespace' },
      },
      {
        node: 'T:Sales.Unset',
        roles: [],
        definition: null,
        excluded: 'self',
        layer: { name: 'Domain', scope: 'self' },
      },
      {
        node: 'T:Sales.NotALiteral',
        roles: [],
        definition: null,
        excluded: 'self',
      },
    ]);
  });

  it('the metadata reader reads a layer on a type alone, and no source of truth on a method; a node that says nothing has no entry', () => {
    const file = artifact('Sales')
      .type('T:Sales.Order', { annotations: [layer(null)] })
      .method('M:Sales.Order#Place()', {
        annotations: [layer('Domain'), notSourceOfTruth()],
      })
      .property('P:Sales.Order.Total', prim('int'), {
        annotations: [layer('Domain')],
      })
      .field('F:Sales.Order.total', prim('int'), {
        annotations: [layer('Domain'), domainModel()],
      })
      .build();
    const read = readMetadata(parsedIn('csharp', file)).files[0];

    expect<unknown>(read?.metadata).toEqual([]);
    expect<unknown>(CodeModelFile.safeParse(read).success).toBe(true);
  });

  it('the metadata reader writes the entry of the artifact first: its library and deployable unit roles and its layer, never by namespace', () => {
    const file = artifact('Sales', {
      annotations: [
        deployableUnit('Shop'),
        layer('Domain', { ApplyOnNamespace: true }),
        library(),
        library('Second library annotation'),
      ],
    })
      .type('T:Sales.Order', { annotations: [aggregate()] })
      .build();
    const read = readMetadata(parsedIn('csharp', file)).files[0];

    expect<unknown>(read?.metadata).toEqual([
      {
        node: 'A:Sales',
        roles: [
          { kind: 'library', name: null },
          { kind: 'deployableUnit', name: 'Shop' },
        ],
        definition: null,
        layer: { name: 'Domain', scope: 'self' },
      },
      {
        node: 'T:Sales.Order',
        roles: [{ kind: 'buildingBlock', blockKind: 'aggregate', name: null }],
        definition: null,
      },
    ]);
    expect<unknown>(read?.artifact).toBe(file.artifact);
    expect<unknown>(CodeModelFile.safeParse(read).success).toBe(true);
  });

  it('the metadata reader gives an artifact no entry for what only a node can be: a block, a defined element, a copy', () => {
    const file = artifact('Sales', {
      annotations: [
        aggregate('Sales'),
        behavior('Sell'),
        definition('The sales assembly'),
        notSourceOfTruth(),
      ],
    }).build();

    expect<unknown>(
      readMetadata(parsedIn('csharp', file)).files[0]?.metadata,
    ).toEqual([]);
  });

  it('the metadata reader reads an excluded artifact as excluded itself, whatever ApplyOnNamespace says', () => {
    const file = artifact('Sales', {
      annotations: [excludeFromScan({ ApplyOnNamespace: true })],
    }).build();

    expect<unknown>(
      readMetadata(parsedIn('csharp', file)).files[0]?.metadata,
    ).toEqual([
      { node: 'A:Sales', roles: [], definition: null, excluded: 'self' },
    ]);
  });

  it('the metadata reader takes the first layer annotation of an artifact that names a layer', () => {
    const file = artifact('Sales', {
      annotations: [
        layer(null),
        layer('Of the module'),
        layer('Of the assembly'),
      ],
    }).build();

    expect<unknown>(
      readMetadata(parsedIn('csharp', file)).files[0]?.metadata,
    ).toEqual([
      {
        node: 'A:Sales',
        roles: [],
        definition: null,
        layer: { name: 'Of the module', scope: 'self' },
      },
    ]);
  });

  it('the metadata reader takes a layer whose name is empty or blank as absent', () => {
    const file = artifact('Sales', { annotations: [layer('')] })
      .type('T:Sales.Empty', { annotations: [layer('')] })
      .type('T:Sales.Blank', {
        annotations: [layer('  ', { ApplyOnNamespace: true })],
      })
      .build();

    expect<unknown>(
      readMetadata(parsedIn('csharp', file)).files[0]?.metadata,
    ).toEqual([]);
  });

  it('the metadata reader excludes a member itself, whatever ApplyOnNamespace says: only a type speaks for its namespace', () => {
    const forNamespace = () => excludeFromScan({ ApplyOnNamespace: true });
    const file = artifact('Sales')
      .type('T:Sales.Order')
      .method('M:Sales.Order#Place()', { annotations: [forNamespace()] })
      .property('P:Sales.Order.Total', prim('int'), {
        annotations: [forNamespace()],
      })
      .field('F:Sales.Order.total', prim('int'), {
        annotations: [forNamespace()],
      })
      .build();

    expect<unknown>(
      readMetadata(parsedIn('csharp', file)).files[0]?.metadata,
    ).toEqual(
      [
        'M:Sales.Order#Place()',
        'P:Sales.Order.Total',
        'F:Sales.Order.total',
      ].map((node) => ({
        node,
        roles: [],
        definition: null,
        excluded: 'self',
      })),
    );
  });

  it('the metadata reader names the excluded parameters on the entry of their method, which needs no annotation of its own', () => {
    const file = artifact('Sales')
      .type('T:Sales.Order')
      .method('M:Sales.Order#Place(int,string,int)', {
        parameters: [
          {
            name: 'quantity',
            type: prim('int'),
            annotations: [excludeFromScan()],
          },
          { name: 'note', type: prim('string'), annotations: [domainModel()] },
          {
            name: 'trace',
            type: prim('int'),
            annotations: [excludeFromScan({ ApplyOnNamespace: true })],
          },
        ],
      })
      .method('M:Sales.Order#Cancel(int)', {
        parameters: [{ name: 'reason', type: prim('int') }],
      })
      .build();
    const read = readMetadata(parsedIn('csharp', file));

    expect<unknown>(read.files[0]?.metadata).toEqual([
      {
        node: 'M:Sales.Order#Place(int,string,int)',
        roles: [],
        definition: null,
        excludedParameters: ['quantity', 'trace'],
      },
    ]);
    expect<unknown>(CodeModelFile.safeParse(read.files[0]).success).toBe(true);

    const code = new CodeIndex(read.manifest, read.files);
    const [place, cancel] = code.methods();
    expect<unknown>(code.isParameterExcluded(place!, 'quantity')).toBe(true);
    expect<unknown>(code.isParameterExcluded(place!, 'trace')).toBe(true);
    expect<unknown>(code.isParameterExcluded(place!, 'note')).toBe(false);
    expect<unknown>(code.isParameterExcluded(cancel!, 'reason')).toBe(false);
    expect<unknown>(code.isExcluded(place!)).toBe(false);
  });

  it('the metadata reader marks an excluded return on the entry of its method, which needs no annotation of its own, and the exclusions of a delegate signature on the delegate (R9.15)', () => {
    const file = artifact('Sales')
      .type('T:Sales.Order')
      .method('M:Sales.Order#Place()', {
        returns: prim('int'),
        returnAnnotations: [excludeFromScan()],
      })
      .method('M:Sales.Order#Cancel()', {
        returns: prim('int'),
        returnAnnotations: [domainModel()],
      })
      .type('T:Sales.Handle', {
        delegate: {
          parameters: [
            {
              name: 'quantity',
              type: prim('int'),
              annotations: [excludeFromScan()],
            },
          ],
          returns: prim('int'),
          returnAnnotations: [excludeFromScan()],
        },
      })
      .build();
    const read = readMetadata(parsedIn('csharp', file));

    expect<unknown>(read.files[0]?.metadata).toEqual([
      {
        node: 'M:Sales.Order#Place()',
        roles: [],
        definition: null,
        excludedReturn: true,
      },
      {
        node: 'T:Sales.Handle',
        roles: [],
        definition: null,
        excludedParameters: ['quantity'],
        excludedReturn: true,
      },
    ]);
    expect<unknown>(CodeModelFile.safeParse(read.files[0]).success).toBe(true);

    const code = new CodeIndex(read.manifest, read.files);
    const [place, cancel] = code.methods();
    expect<unknown>(code.isReturnExcluded(place!)).toBe(true);
    expect<unknown>(code.isReturnExcluded(cancel!)).toBe(false);
    expect<unknown>(code.isExcluded(place!)).toBe(false);
  });

  it('the C# metadata reader excludes a positional property whose primary-constructor parameter is marked, and no other member of that name', () => {
    const positional = { 'csharp.positional': true };
    const file = artifact('Sales')
      .type('T:Sales.Line')
      .method('M:Sales.Line#.ctor(int,int)', {
        methodKind: 'constructor',
        languageSpecific: { 'csharp.primaryConstructor': true },
        parameters: [
          {
            name: 'Hidden',
            type: prim('int'),
            annotations: [excludeFromScan()],
          },
          { name: 'Kept', type: prim('int') },
        ],
      })
      .property('P:Sales.Line.Hidden', prim('int'), {
        languageSpecific: positional,
      })
      .property('P:Sales.Line.Kept', prim('int'), {
        languageSpecific: positional,
      })
      .type('T:Sales.Plain')
      .method('M:Sales.Plain#.ctor(int)', {
        methodKind: 'constructor',
        languageSpecific: { 'csharp.primaryConstructor': true },
        parameters: [
          {
            name: 'Hidden',
            type: prim('int'),
            annotations: [excludeFromScan()],
          },
        ],
      })
      .property('P:Sales.Plain.Hidden', prim('int'))
      .build();

    expect<unknown>(
      readMetadata(parsedIn('csharp', file)).files[0]?.metadata,
    ).toEqual([
      {
        node: 'M:Sales.Line#.ctor(int,int)',
        roles: [],
        definition: null,
        excludedParameters: ['Hidden'],
      },
      {
        node: 'P:Sales.Line.Hidden',
        roles: [],
        definition: null,
        excluded: 'self',
      },
      {
        node: 'M:Sales.Plain#.ctor(int)',
        roles: [],
        definition: null,
        excludedParameters: ['Hidden'],
      },
    ]);
  });

  it('the metadata reader gives the behavior role to a method and to a delegate type, to no other type', () => {
    const file = artifact('Sales')
      .type('T:Sales.Handle', {
        kind: 'delegate',
        annotations: [repository(), behavior('Handle order')],
      })
      .type('T:Sales.Order', { annotations: [behavior('Not a behavior')] })
      .method('M:Sales.Order#Place()', { annotations: [behavior()] })
      .build();

    expect<unknown>(
      readMetadata(parsedIn('csharp', file)).files[0]?.metadata,
    ).toEqual([
      {
        node: 'T:Sales.Handle',
        roles: [
          { kind: 'buildingBlock', blockKind: 'repository', name: null },
          { kind: 'behavior', name: 'Handle order' },
        ],
        definition: null,
      },
      {
        node: 'M:Sales.Order#Place()',
        roles: [{ kind: 'behavior', name: null }],
        definition: null,
      },
    ]);
  });

  it('CodeIndex lists an artifact whatever its metadata: none, or a list a parser wrote without an artifact entry', () => {
    const unread = artifact('Unread', { annotations: [library()] })
      .type('T:Unread.Order')
      .build();
    const byParser: CodeModelFile = {
      ...artifact('ByParser', { annotations: [library()] })
        .type('T:ByParser.Order')
        .build(),
      metadata: [{ node: 'T:ByParser.Order', roles: [], definition: null }],
    };
    const { manifest } = parsedIn('csharp', unread);
    const code = new CodeIndex(
      {
        ...manifest,
        artifacts: [
          { id: 'A:Unread', file: 'Unread.code-model.json' },
          { id: 'A:WithoutFile', file: 'WithoutFile.code-model.json' },
          { id: 'A:ByParser', file: 'ByParser.code-model.json' },
        ],
      },
      [unread, byParser],
    );
    const plain = (name: string) => ({
      id: `A:${name}`,
      name,
      rootDirectory: name,
      library: null,
      deployableUnit: null,
      layer: null,
      excluded: false,
    });

    expect<unknown>(code.artifacts()).toEqual([
      plain('Unread'),
      plain('ByParser'),
    ]);
    expect<unknown>(code.artifacts()).toBe(code.artifacts());
  });

  it('CodeIndex reads the artifact entry a parser wrote: the first role of each kind and the layer, and none of them of an excluded artifact', () => {
    const file: CodeModelFile = {
      ...artifact('Sales').type('T:Sales.Order').build(),
      metadata: [
        {
          node: 'A:Sales',
          roles: [
            { kind: 'deployableUnit', name: 'Shop' },
            { kind: 'library', name: null },
            { kind: 'library', name: 'Second' },
          ],
          definition: null,
          layer: { name: 'Domain', scope: 'self' },
        },
      ],
    };
    const excluded: CodeModelFile = {
      ...file,
      metadata: [{ ...file.metadata![0]!, excluded: 'self' }],
    };
    const { manifest } = parsedIn('csharp', file);

    expect<unknown>(new CodeIndex(manifest, [file]).artifacts()).toEqual([
      {
        id: 'A:Sales',
        name: 'Sales',
        rootDirectory: 'Sales',
        library: { name: null },
        deployableUnit: { name: 'Shop' },
        layer: 'Domain',
        excluded: false,
      },
    ]);
    expect<unknown>(new CodeIndex(manifest, [excluded]).artifacts()).toEqual([
      {
        id: 'A:Sales',
        name: 'Sales',
        rootDirectory: 'Sales',
        library: null,
        deployableUnit: null,
        layer: null,
        excluded: true,
      },
    ]);
  });

  it('CodeIndex.isExcluded answers for every node, with the cause: the artifact, the namespace marker and the enclosing type reach it, a base type does not', () => {
    const read = readMetadata({
      manifest: {
        ...parsedIn('csharp', artifact('Sales').build()).manifest,
        artifacts: ['Sales', 'Other', 'Generated'].map((name) => ({
          id: `A:${name}`,
          file: `${name}.code-model.json`,
        })),
      },
      files: [
        artifact('Sales')
          .type('T:Sales.Hidden.Marker', {
            annotations: [excludeFromScan({ ApplyOnNamespace: true })],
          })
          .type('T:Sales.Hidden.Below.Secret')
          .field('F:Sales.Hidden.Below.Secret.total', prim('int'))
          .type('T:Sales.HiddenSibling.Kept')
          .type('T:Sales.Kept', { extends: [named('T:Sales.Hidden.Marker')] })
          .method('M:Sales.Kept#Hidden()', { annotations: [excludeFromScan()] })
          .method('M:Sales.Kept#Work()')
          .type('T:Sales.Outer', { annotations: [excludeFromScan()] })
          .type('T:Sales.Outer+Nested')
          .method('M:Sales.Outer+Nested#Work()')
          .build(),
        artifact('Other').type('T:Sales.Hidden.FromOtherArtifact').build(),
        artifact('Generated', { annotations: [excludeFromScan()] })
          .type('T:Generated.Client')
          .method('M:Generated.Client#Call()')
          .build(),
      ],
    });
    const code = new CodeIndex(read.manifest, read.files);
    const node = (id: string) =>
      read.files
        .flatMap((file) => file.nodes)
        .find((candidate) => candidate.id === id)!;
    const cause = (id: string) => {
      const found = code.exclusionCauseOf(node(id));
      expect<unknown>(code.isExcluded(node(id))).toBe(found !== null);
      if (found?.kind === 'enclosing') return `in ${found.type.id}`;
      if (found?.kind === 'namespace') return `by ${found.marker}`;
      return found?.kind ?? null;
    };

    expect<unknown>(
      Object.fromEntries(
        [
          'N:Sales',
          'N:Sales.Hidden',
          'N:Sales.Hidden.Below',
          'T:Sales.Hidden.Marker',
          'T:Sales.Hidden.Below.Secret',
          'F:Sales.Hidden.Below.Secret.total',
          'N:Sales.HiddenSibling',
          'T:Sales.HiddenSibling.Kept',
          'T:Sales.Kept',
          'M:Sales.Kept#Hidden()',
          'M:Sales.Kept#Work()',
          'T:Sales.Outer',
          'T:Sales.Outer+Nested',
          'M:Sales.Outer+Nested#Work()',
          'T:Sales.Hidden.FromOtherArtifact',
          'N:Generated',
          'T:Generated.Client',
          'M:Generated.Client#Call()',
        ].map((id) => [id, cause(id)]),
      ),
    ).toEqual({
      'N:Sales': null,
      'N:Sales.Hidden': 'by T:Sales.Hidden.Marker',
      'N:Sales.Hidden.Below': 'by T:Sales.Hidden.Marker',
      'T:Sales.Hidden.Marker': 'own',
      'T:Sales.Hidden.Below.Secret': 'by T:Sales.Hidden.Marker',
      'F:Sales.Hidden.Below.Secret.total': 'in T:Sales.Hidden.Below.Secret',
      'N:Sales.HiddenSibling': null,
      'T:Sales.HiddenSibling.Kept': null,
      'T:Sales.Kept': null,
      'M:Sales.Kept#Hidden()': 'own',
      'M:Sales.Kept#Work()': null,
      'T:Sales.Outer': 'own',
      'T:Sales.Outer+Nested': 'in T:Sales.Outer',
      'M:Sales.Outer+Nested#Work()': 'in T:Sales.Outer+Nested',
      'T:Sales.Hidden.FromOtherArtifact': null,
      'N:Generated': 'artifact',
      'T:Generated.Client': 'artifact',
      'M:Generated.Client#Call()': 'artifact',
    });
  });

  it('CodeIndex answers nothing an excluded node declares: no role, layer, definition nor copy mark, while the mark itself can still be asked for', () => {
    const read = readMetadata(
      parsedIn(
        'csharp',
        artifact('Sales')
          .type('T:Sales.Secret', {
            annotations: [
              excludeFromScan(),
              aggregate(),
              layer('Domain'),
              definition('A secret.'),
              notSourceOfTruth(),
            ],
          })
          .method('M:Sales.Secret#Reveal()', { annotations: [behavior()] })
          .build(),
      ),
    );
    const code = new CodeIndex(read.manifest, read.files);
    const [secret] = code.types();
    const [reveal] = code.methods();

    expect<unknown>(code.rolesOf(secret!, 'buildingBlock')).toEqual([]);
    expect<unknown>(code.rolesOf(reveal!, 'behavior')).toEqual([]);
    expect<unknown>(code.layerOf(secret!)).toBe(null);
    expect<unknown>(code.definitionOf(secret!)).toBe(null);
    expect<unknown>(code.isSourceOfTruth(secret!)).toBe(true);
    expect<unknown>(code.markedRolesOf(secret!, 'buildingBlock')).toEqual([
      { kind: 'buildingBlock', blockKind: 'aggregate', name: null },
    ]);
  });

  it('the metadata reader leaves a file that has its metadata as it is, whatever its artifact says', () => {
    const file = artifact('Sales', { annotations: [library()] })
      .type('T:Sales.Order', { annotations: [excludeFromScan()] })
      .build();
    const byParser = parsedIn('csharp', { ...file, metadata: [] });

    expect<unknown>(readMetadata(byParser)).toBe(byParser);
  });

  it('the Java vocabulary reads exclusion, layer and source of truth by its own annotations, never for a namespace, and knows no library nor deployable unit', () => {
    const file = artifact('shop', {
      annotations: [library(), deployableUnit('Shop'), layer('Domain')],
    })
      .type('T:shop.Order', {
        annotations: [
          javaAnnotation('AggregateRoot'),
          javaAnnotation('ExcludeFromScan', { ApplyOnNamespace: true }),
          javaAnnotation('Layer', { value: 'Domain', ApplyOnNamespace: true }),
          javaAnnotation('IsNotSourceOfTruth'),
        ],
      })
      .method('M:shop.Order#place(shop.Clock)', {
        parameters: [
          {
            name: 'clock',
            type: named('T:shop.Clock'),
            annotations: [javaAnnotation('ExcludeFromScan')],
          },
        ],
      })
      .field('F:shop.Order.total', prim('decimal'), {
        annotations: [
          javaAnnotation('ExcludeFromScan'),
          javaAnnotation('IsNotSourceOfTruth'),
        ],
      })
      .type('T:shop.Legacy', {
        annotations: [
          javaAnnotation('AggregateRoot'),
          excludeFromScan(),
          layer('Domain'),
          notSourceOfTruth(),
        ],
      })
      .build();

    expect<unknown>(
      readMetadata(parsedIn('java', file)).files[0]?.metadata,
    ).toEqual([
      {
        node: 'T:shop.Order',
        roles: [{ kind: 'buildingBlock', blockKind: 'aggregate', name: null }],
        definition: null,
        excluded: 'self',
        layer: { name: 'Domain', scope: 'self' },
        sourceOfTruth: false,
      },
      {
        node: 'M:shop.Order#place(shop.Clock)',
        roles: [],
        definition: null,
        excludedParameters: ['clock'],
      },
      {
        node: 'F:shop.Order.total',
        roles: [],
        definition: null,
        excluded: 'self',
        sourceOfTruth: false,
      },
      {
        node: 'T:shop.Legacy',
        roles: [{ kind: 'buildingBlock', blockKind: 'aggregate', name: null }],
        definition: null,
      },
    ]);
  });

  it('the metadata reader leaves a language without a vocabulary as it is', () => {
    const parsed = parsedIn(
      'typescript',
      artifact('Sales')
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .build(),
    );

    expect<unknown>(readMetadata(parsed)).toBe(parsed);
  });

  it('takes metadata from the code model whatever wrote it: the builder asks no language what an annotation is', () => {
    const file = artifact('Sales')
      .type('T:Sales.Orders.Order')
      .method('M:Sales.Orders.Order#Place()', { visibility: 'private' })
      .build();
    const { model } = buildFiles([
      {
        ...file,
        metadata: [
          {
            node: 'T:Sales.Orders.Order',
            roles: [
              {
                kind: 'buildingBlock',
                blockKind: 'aggregate',
                name: 'Customer order',
              },
            ],
            definition: 'An order',
          },
          {
            node: 'M:Sales.Orders.Order#Place()',
            roles: [{ kind: 'behavior', name: null }],
            definition: 'Places it',
          },
        ],
      },
    ]);

    expect<unknown>(model.buildingBlocks).toMatchObject([
      {
        id: 'building_block|Sales.Orders.Customer order',
        type: 'aggregate',
        definition: 'An order',
      },
    ]);
    expect<unknown>(model.behaviors).toMatchObject([
      {
        id: 'behavior|Sales.Orders.Customer order.Place',
        definition: 'Places it',
      },
    ]);
  });

  it('matches an annotation by the id of its type alone: the package base type is no role', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.A', {
          annotations: [attr('Domain.DomainObjectAttribute', { name: 'A' })],
        })
        .type('T:Sales.B', { annotations: [domainModel()] })
        .type('T:Sales.C', {
          annotations: [attr('Logical.ValueObjectAttribute')],
        }),
    ]);
    expect<unknown>(ids(model.buildingBlocks)).toEqual([
      'building_block|Sales.C',
    ]);
    expect<unknown>(model.buildingBlocks[0]?.type).toBe('value_object');
  });

  it('takes an argument whose literal is null as absent', () => {
    const { model, diagnostics } = buildFrom([
      artifact('Sales').type('T:Sales.Order', {
        annotations: [aggregate(null)],
      }),
    ]);
    expect<unknown>(ids(model.buildingBlocks)).toEqual([
      'building_block|Sales.Order',
    ]);
    expect<unknown>(diagnostics).toEqual([]);
  });
});

describe('3. scope', () => {
  it('R3.2 drops a namespace .noesis/settings.json excludes, with everything in it', () => {
    const { model, diagnostics } = buildFrom(
      [
        artifact('Sales')
          .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
          .type('T:Sales.Internal.Tools.Hidden', {
            annotations: [domainService()],
          }),
      ],
      { namespacesToExclude: ['*.Internal.*'] },
    );
    expect<unknown>(ids(model.buildingBlocks)).toEqual([
      'building_block|Sales.Orders.Order',
    ]);
    expect<unknown>(ids(model.modules)).toEqual([
      'module|Sales',
      'module|Sales.Orders',
    ]);
    expect<unknown>(diagnostics.map((d) => d.message)).toEqual([
      expect.stringContaining('T:Sales.Internal.Tools.Hidden'),
    ]);
  });

  it('R3.4 never makes a generated member a behavior or a property', () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#<Clone>$()', { origin: 'generated' })
        .method('M:Sales.Orders.Order#Place()')
        .property('P:Sales.Orders.Order.EqualityContract', prim('string'), {
          origin: 'generated',
        })
        .property('P:Sales.Orders.Order.Total', prim('decimal')),
    ]);
    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Place',
    ]);
    expect<unknown>(stateOf(model, ORDER)).toEqual([
      ['Total', 'primitive|decimal', '1'],
    ]);
  });

  it('R3.5 never makes a stub an element, however it is referenced', () => {
    const { model } = buildFrom([
      sales()
        .stub('T:External.Entity')
        .type('T:Sales.Orders.Line', {
          annotations: [entity()],
          extends: [named('T:External.Entity')],
        })
        .property('P:Sales.Orders.Order.Base', named('T:External.Entity')),
    ]);
    expect<unknown>(ids(model.buildingBlocks)).toEqual([
      'building_block|Sales.Orders.Line',
      ORDER,
    ]);
    expect<unknown>(
      extendsOf(model, 'building_block|Sales.Orders.Line'),
    ).toEqual([]);
    expect<unknown>(stateOf(model, ORDER)).toEqual([]);
  });

  it('ExcludeFromScan drops a marked type with all it declares: no block, behavior, state nor relation, and no module it alone would make', () => {
    const built = buildFrom([
      sales()
        .property('P:Sales.Orders.Order.Total', prim('decimal'))
        .type('T:Sales.Hidden.Secret', {
          annotations: [excludeFromScan(), aggregate()],
          extends: [named('T:Sales.Orders.Order')],
        })
        .property('P:Sales.Hidden.Secret.Total', prim('decimal'))
        .method('M:Sales.Hidden.Secret#Reveal()', { annotations: [behavior()] })
        .type('T:Sales.Hidden.Secret+Part', { annotations: [valueObject()] })
        .type('T:Sales.Hidden.Secret+Part+Deeper', {
          annotations: [valueObject()],
        })
        .method('M:Sales.Hidden.Secret+Part+Deeper#Work()'),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([ORDER]);
    expect<unknown>(built.model.behaviors).toEqual([]);
    expect<unknown>(ids(built.model.modules)).toEqual([
      'module|Sales',
      'module|Sales.Orders',
    ]);
    expect<unknown>(
      built.model.relations.filter(
        ({ from, to }) => from.includes('Hidden') || to.includes('Hidden'),
      ),
    ).toEqual([]);
    expect<unknown>(messages(built)).toEqual([
      'T:Sales.Hidden.Secret is marked excluded from the scan; dropped',
      'T:Sales.Hidden.Secret+Part is in T:Sales.Hidden.Secret, which is excluded from the scan; dropped',
      'T:Sales.Hidden.Secret+Part+Deeper is in T:Sales.Hidden.Secret+Part, which is excluded from the scan; dropped',
    ]);
  });

  it('ExcludeFromScan for a namespace drops the types of that namespace and of those below it in the same artifact, the marked type too', () => {
    const forNamespace = () => excludeFromScan({ ApplyOnNamespace: true });
    const other = artifact('Other').type('T:Sales.Hidden.FromOtherArtifact', {
      annotations: [valueObject()],
    });
    const main = artifact('Sales', { dependsOn: ['A:Other'] })
      .type('T:Sales.Hidden.Marker', {
        annotations: [forNamespace(), aggregate()],
      })
      .type('T:Sales.Hidden.Secret', { annotations: [aggregate()] })
      .type('T:Sales.Hidden.Deep.Below.Secret', { annotations: [aggregate()] })
      .type('T:Sales.HiddenSibling.Kept', { annotations: [aggregate()] })
      .type('T:Sales.Kept', { annotations: [aggregate()] })
      .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
      .type('T:Sales.Orders.Order+Nested', {
        annotations: [forNamespace(), valueObject()],
      })
      .type('T:Sales.Orders.Order+Nested+Inner', {
        annotations: [valueObject()],
      });
    const built = buildFrom([other, main]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([
      'building_block|Sales.Hidden.FromOtherArtifact',
      'building_block|Sales.HiddenSibling.Kept',
      'building_block|Sales.Kept',
      ORDER,
      'building_block|Sales.Orders.Order Nested',
      'building_block|Sales.Orders.Order Nested Inner',
    ]);
    expect<unknown>(
      built.diagnostics.map(({ level, message }) => [level, message]),
    ).toEqual([
      [
        'warning',
        'T:Sales.Orders.Order+Nested: ExcludeFromScan(ApplyOnNamespace) on a nested type is ignored',
      ],
      [
        'info',
        'T:Sales.Hidden.Marker is marked excluded from the scan; dropped',
      ],
      [
        'info',
        'T:Sales.Hidden.Secret is in a namespace T:Sales.Hidden.Marker excludes from the scan; dropped',
      ],
      [
        'info',
        'T:Sales.Hidden.Deep.Below.Secret is in a namespace T:Sales.Hidden.Marker excludes from the scan; dropped',
      ],
    ]);
  });

  it('ExcludeFromScan for a namespace on a nested type is ignored whole, with a warning sourced at the type: it excludes neither the namespace nor the nested type, block or not', () => {
    const forNamespace = () => excludeFromScan({ ApplyOnNamespace: true });
    const built = buildFrom([
      sales()
        .type('T:Sales.Orders.Order+Marker', { annotations: [forNamespace()] })
        .method('M:Sales.Orders.Order+Marker#Work()')
        .type('T:Sales.Orders.Order+Marker+Line', {
          annotations: [forNamespace(), entity()],
        })
        .method('M:Sales.Orders.Order+Marker+Line#Add()')
        .type('T:Sales.Orders.Beside', { annotations: [valueObject()] }),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([
      'building_block|Sales.Orders.Beside',
      ORDER,
      'building_block|Sales.Orders.Order Marker Line',
    ]);
    expect<unknown>(ids(built.model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order Marker Line.Add',
    ]);
    expect<unknown>(built.diagnostics).toEqual([
      {
        level: 'warning',
        message:
          'T:Sales.Orders.Order+Marker: ExcludeFromScan(ApplyOnNamespace) on a nested type is ignored',
        source: expect.objectContaining({ path: 'Sales/Sales.cs' }),
      },
      {
        level: 'warning',
        message:
          'T:Sales.Orders.Order+Marker+Line: ExcludeFromScan(ApplyOnNamespace) on a nested type is ignored',
        source: expect.objectContaining({ path: 'Sales/Sales.cs' }),
      },
    ]);
  });

  it('ExcludeFromScan for a namespace on a nested type that another mark excludes is silent: an excluded type declares nothing', () => {
    const forNamespace = () => excludeFromScan({ ApplyOnNamespace: true });
    const built = buildFrom([
      sales()
        .type('T:Sales.Orders.Hidden', { annotations: [excludeFromScan()] })
        .type('T:Sales.Orders.Hidden+Marker', {
          annotations: [forNamespace()],
        }),
      artifact('Generated', { annotations: [excludeFromScan()] })
        .type('T:Generated.Outer')
        .type('T:Generated.Outer+Marker', { annotations: [forNamespace()] }),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([ORDER]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('ExcludeFromScan for the global namespace reaches nothing, the marked type neither, and says so', () => {
    const built = buildFrom([
      sales()
        .type('T:Marker', {
          annotations: [excludeFromScan({ ApplyOnNamespace: true })],
        })
        .type('T:Unmarked', { annotations: [valueObject()] }),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([ORDER]);
    expect<unknown>(messages(built)).toEqual([
      'T:Marker excludes the global namespace, which no exclusion reaches; ignored',
      'T:Unmarked is in the global namespace, which maps to no module; dropped',
    ]);
  });

  it('ExcludeFromScan on a type or for a namespace that marks no block is silent', () => {
    const built = buildFrom([
      sales()
        .type('T:Sales.Hidden.Marker', {
          annotations: [excludeFromScan({ ApplyOnNamespace: true })],
        })
        .type('T:Sales.Hidden.Plain')
        .method('M:Sales.Hidden.Plain#Work()')
        .type('T:Sales.Orders.Helper', { annotations: [excludeFromScan()] })
        .method('M:Sales.Orders.Helper#Work()'),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([ORDER]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('ExcludeFromScan on an artifact drops every type it declares, and no type of another artifact', () => {
    const hidden = artifact('Hidden', { annotations: [excludeFromScan()] })
      .type('T:Sales.Orders.Secret', { annotations: [aggregate()] })
      .method('M:Sales.Orders.Secret#Reveal()');
    const built = buildFrom([
      hidden.type('T:Sales.Orders.Part', { annotations: [valueObject()] }),
      artifact('Plain', { annotations: [excludeFromScan()] }).type(
        'T:Plain.Helper',
      ),
      sales(),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([ORDER]);
    expect<unknown>(built.model.behaviors).toEqual([]);
    expect<unknown>(
      built.diagnostics.map(({ message, source }) => [message, source?.path]),
    ).toEqual([
      [
        'A:Hidden is excluded from the scan; the 2 building blocks it marks are dropped',
        'Hidden',
      ],
    ]);
  });

  it('ExcludeFromScan on a member makes it no behavior and no state, without a diagnostic, whatever else marks it', () => {
    const built = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Hidden()', {
          annotations: [excludeFromScan()],
        })
        .method('M:Sales.Orders.Order#HiddenAlthoughMarked()', {
          annotations: [excludeFromScan(), behavior('Marked')],
        })
        .method('M:Sales.Orders.Order#Place()')
        .property('P:Sales.Orders.Order.HiddenTotal', prim('decimal'), {
          annotations: [excludeFromScan()],
        })
        .field('F:Sales.Orders.Order.HiddenCount', prim('int'), {
          annotations: [excludeFromScan()],
        })
        .property('P:Sales.Orders.Order.Total', prim('decimal')),
    ]);

    expect<unknown>(ids(built.model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Place',
    ]);
    expect<unknown>(stateOf(built.model, ORDER)).toEqual([
      ['Total', 'primitive|decimal', '1'],
    ]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('ExcludeFromScan lets a call pass through an excluded method, and through a method of an excluded type, to the behaviors they reach', () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Total()', { returns: prim('decimal') })
        .method('M:Sales.Orders.Order#Count()', { returns: prim('int') })
        .method('M:Sales.Orders.Order#Hidden()', {
          annotations: [excludeFromScan()],
          invokes: ['M:Sales.Orders.Order#Total()'],
        })
        .type('T:Sales.Orders.Secret', {
          annotations: [excludeFromScan(), domainService()],
        })
        .method('M:Sales.Orders.Secret#Reveal()', {
          invokes: ['M:Sales.Orders.Order#Count()'],
        })
        .method('M:Sales.Orders.Order#Place()', {
          invokes: [
            'M:Sales.Orders.Order#Hidden()',
            'M:Sales.Orders.Secret#Reveal()',
          ],
        }),
    ]);

    expect<unknown>(
      invokesOf(model, 'behavior|Sales.Orders.Order.Place'),
    ).toEqual([
      'behavior|Sales.Orders.Order.Total',
      'behavior|Sales.Orders.Order.Count',
    ]);
  });

  it('ExcludeFromScan is not inherited: a block deriving from an excluded type is kept, and extends nothing', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Base', {
          annotations: [excludeFromScan(), entity()],
        })
        .method('M:Sales.Base#Work()')
        .type('T:Sales.Derived', {
          annotations: [entity()],
          extends: [named('T:Sales.Base')],
        })
        .method('M:Sales.Derived#Work()', {
          overrides: ['M:Sales.Base#Work()'],
        }),
    ]);

    expect<unknown>(ids(model.buildingBlocks)).toEqual([
      'building_block|Sales.Derived',
    ]);
    expect<unknown>(extendsOf(model, 'building_block|Sales.Derived')).toEqual(
      [],
    );
    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Derived.Work',
    ]);
  });

  it('ExcludeFromScan makes a slot typed by an excluded block a lost slot, with a debug diagnostic', () => {
    const built = buildFrom([
      sales()
        .type('T:Sales.Orders.Secret', {
          annotations: [excludeFromScan(), valueObject()],
        })
        .property('P:Sales.Orders.Order.Secret', named('T:Sales.Orders.Secret'))
        .method('M:Sales.Orders.Order#Place(Sales.Orders.Secret)', {
          parameters: [
            { name: 'secret', type: named('T:Sales.Orders.Secret') },
          ],
          returns: named('T:Sales.Orders.Secret'),
        }),
    ]);
    const place = 'behavior|Sales.Orders.Order.Place';

    expect<unknown>(stateOf(built.model, ORDER)).toEqual([]);
    expect<unknown>(inputOf(built.model, place)).toEqual([]);
    expect<unknown>(outputOf(built.model, place)).toEqual([]);
    expect<unknown>(messages(built, 'debug')).toEqual([
      expect.stringContaining('P:Sales.Orders.Order.Secret: its type'),
      expect.stringContaining('parameter secret'),
      expect.stringContaining('its result'),
    ]);
  });

  it('ExcludeFromScan leaves an excluded member nothing to declare: its behavior name does not name the method that implements it', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Port', {
          kind: 'interface',
          annotations: [repository()],
        })
        .method('M:Sales.Port#Save()', {
          annotations: [excludeFromScan(), behavior('Store')],
        })
        .type('T:Sales.Adapter', {
          annotations: [repository()],
          implements: [named('T:Sales.Port')],
        })
        .method('M:Sales.Adapter#Save()', {
          implementsMember: ['M:Sales.Port#Save()'],
        }),
    ]);

    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Adapter.Save',
    ]);
  });

  it('ExcludeFromScan on a parameter of a behavior drops its input, and the other inputs keep their position', () => {
    const built = buildFrom([
      sales().method('M:Sales.Orders.Order#Place(int,string,bool)', {
        parameters: [
          { name: 'quantity', type: prim('int') },
          {
            name: 'traceId',
            type: prim('string'),
            annotations: [excludeFromScan()],
          },
          { name: 'express', type: prim('bool') },
        ],
      }),
    ]);

    expect<unknown>(
      built.model.relations
        .filter((relation) => relation.kind === 'has_input')
        .map(({ name, position }) => [name, position]),
    ).toEqual([
      ['quantity', 1],
      ['express', 3],
    ]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('ExcludeFromScan on an excluded parameter typed by nothing in the model raises no diagnostic for it', () => {
    const built = buildFrom([
      sales()
        .type('T:Sales.Orders.Plain')
        .method('M:Sales.Orders.Order#Place(Sales.Orders.Plain)', {
          parameters: [
            {
              name: 'plain',
              type: named('T:Sales.Orders.Plain'),
              annotations: [excludeFromScan()],
            },
          ],
        }),
    ]);

    expect<unknown>(
      inputOf(built.model, 'behavior|Sales.Orders.Order.Place'),
    ).toEqual([]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('ExcludeFromScan on a delegate type silences its block and behavior marks: nothing is said of it', () => {
    const built = buildFrom([
      sales().type('T:Sales.Orders.Handle', {
        annotations: [excludeFromScan(), inAdapter(), behavior('Handle it')],
        delegate: { parameters: [{ name: 'quantity', type: prim('int') }] },
      }),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([ORDER]);
    expect<unknown>(ids(built.model.behaviors)).toEqual([]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('ExcludeFromScan for a namespace or on an artifact silences a behavior mark there that is on no block', () => {
    const marked = { annotations: [behavior()], delegate: {} };
    const built = buildFrom([
      sales()
        .type('T:Sales.Hidden.Marker', {
          annotations: [excludeFromScan({ ApplyOnNamespace: true })],
        })
        .type('T:Sales.Hidden.Handle', marked)
        .type('T:Sales.Hidden.Plain')
        .method('M:Sales.Hidden.Plain#Work()', { annotations: [behavior()] }),
      artifact('Generated', { annotations: [excludeFromScan()] }).type(
        'T:Generated.Handle',
        marked,
      ),
    ]);

    expect<unknown>(messages(built)).toEqual([]);
  });

  it('ExcludeFromScan on the return of a behavior drops its output and keeps its inputs', () => {
    const signature = {
      parameters: [{ name: 'quantity', type: prim('int') }],
      returns: prim('decimal'),
      returnAnnotations: [excludeFromScan()],
    };
    const built = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Place(int)', signature)
        .method('M:Sales.Orders.Order#Total()', { returns: prim('decimal') }),
    ]);
    const place = 'behavior|Sales.Orders.Order.Place';

    expect<unknown>(outputOf(built.model, place)).toEqual([]);
    expect<unknown>(inputOf(built.model, place)).toEqual([
      ['quantity', 'primitive|integer', '1'],
    ]);
    expect<unknown>(
      outputOf(built.model, 'behavior|Sales.Orders.Order.Total'),
    ).toEqual([['primitive|decimal', '1']]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('ExcludeFromScan on the parameter a positional property is written as drops the state', () => {
    const positional = { 'csharp.positional': true };
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Line', { annotations: [valueObject()] })
        .method('M:Sales.Line#.ctor(int,int)', {
          methodKind: 'constructor',
          languageSpecific: { 'csharp.primaryConstructor': true },
          parameters: [
            {
              name: 'Hidden',
              type: prim('int'),
              annotations: [excludeFromScan()],
            },
            { name: 'Kept', type: prim('int') },
          ],
        })
        .property('P:Sales.Line.Hidden', prim('int'), {
          languageSpecific: positional,
        })
        .property('P:Sales.Line.Kept', prim('int'), {
          languageSpecific: positional,
        }),
    ]);

    expect<unknown>(stateOf(model, 'building_block|Sales.Line')).toEqual([
      ['Kept', 'primitive|integer', '1'],
    ]);
  });

  it("ExcludeFromScan on a method that implements a behavior of an interface: its calls are the interface behavior's, and a call to it is a call to that behavior", () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Total()', { returns: prim('decimal') })
        .type('T:Sales.Orders.Port', {
          kind: 'interface',
          annotations: [repository()],
        })
        .method('M:Sales.Orders.Port#Save()')
        .type('T:Sales.Orders.Adapter', {
          annotations: [repository()],
          implements: [named('T:Sales.Orders.Port')],
        })
        .method('M:Sales.Orders.Adapter#Save()', {
          annotations: [excludeFromScan()],
          implementsMember: ['M:Sales.Orders.Port#Save()'],
          invokes: ['M:Sales.Orders.Order#Total()'],
        })
        .method('M:Sales.Orders.Order#Place()', {
          invokes: ['M:Sales.Orders.Adapter#Save()'],
        }),
    ]);
    const save = 'behavior|Sales.Orders.Port.Save';

    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Place',
      'behavior|Sales.Orders.Order.Total',
      save,
    ]);
    expect<unknown>(invokesOf(model, save)).toEqual([
      'behavior|Sales.Orders.Order.Total',
    ]);
    expect<unknown>(
      invokesOf(model, 'behavior|Sales.Orders.Order.Place'),
    ).toEqual([save]);
  });

  it('ExcludeFromScan on a method no behavior reaches leaves its calls attributed to nothing', () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Total()', { returns: prim('decimal') })
        .method('M:Sales.Orders.Order#Hidden()', {
          annotations: [excludeFromScan()],
          invokes: ['M:Sales.Orders.Order#Total()'],
        }),
    ]);

    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Total',
    ]);
    expect<unknown>(
      model.relations.filter(
        ({ kind }) => kind === 'behavior_invokes_behavior',
      ),
    ).toEqual([]);
  });

  it('ExcludeFromScan on an interface leaves its behavior names unsaid: the method that implements one keeps its own name', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Port', {
          kind: 'interface',
          annotations: [excludeFromScan(), repository()],
        })
        .method('M:Sales.Port#Save()', { annotations: [behavior('Store')] })
        .type('T:Sales.Adapter', {
          annotations: [repository()],
          implements: [named('T:Sales.Port')],
        })
        .method('M:Sales.Adapter#Save()', {
          implementsMember: ['M:Sales.Port#Save()'],
        }),
    ]);

    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Adapter.Save',
    ]);
  });

  it('ExcludeFromScan on an override in the middle lets the behavior name above it through to the override below', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Base', { annotations: [domainService()] })
        .method('M:Sales.Base#Run()', { annotations: [behavior('Go')] })
        .type('T:Sales.Middle', {
          annotations: [domainService()],
          extends: [named('T:Sales.Base')],
        })
        .method('M:Sales.Middle#Run()', {
          annotations: [excludeFromScan(), behavior('Never')],
          overrides: ['M:Sales.Base#Run()'],
        })
        .type('T:Sales.Leaf', {
          annotations: [domainService()],
          extends: [named('T:Sales.Middle')],
        })
        .method('M:Sales.Leaf#Run()', {
          overrides: ['M:Sales.Middle#Run()'],
        }),
    ]);

    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Base.Go',
      'behavior|Sales.Leaf.Go',
    ]);
  });

  it('ExcludeFromScan on an overload leaves the others, each a behavior of its own', () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Place()')
        .method('M:Sales.Orders.Order#Place(int)', {
          parameters: [{ name: 'quantity', type: prim('int') }],
        })
        .method('M:Sales.Orders.Order#Place(int,string)', {
          annotations: [excludeFromScan()],
          parameters: [
            { name: 'quantity', type: prim('int') },
            { name: 'note', type: prim('string') },
          ],
        }),
    ]);

    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Place()',
      'behavior|Sales.Orders.Order.Place(int)',
    ]);
    expect<unknown>(
      inputOf(model, 'behavior|Sales.Orders.Order.Place(int)'),
    ).toEqual([['quantity', 'primitive|integer', '1']]);
  });

  it('ExcludeFromScan on a type leaves it no layer to declare, for itself or for its namespace', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Orders.Marker', {
          annotations: [
            excludeFromScan(),
            layer('Of the namespace', { ApplyOnNamespace: true }),
          ],
        })
        .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
        .type('T:Sales.Billing.Holder', {
          annotations: [excludeFromScan(), layer('Of the holder')],
        })
        .type('T:Sales.Billing.Holder+Inner', {
          annotations: [layer('Of the inner'), valueObject()],
        }),
    ]);

    expect<unknown>(ids(model.buildingBlocks)).toEqual([ORDER]);
    expect<unknown>(layersHolding(model, ORDER)).toEqual([]);
    expect<unknown>(model.layers).toEqual([]);
  });

  it('ExcludeFromScan on an artifact leaves no library, no deployable unit and no layer of it, and its blocks in no unit', () => {
    const built = buildFrom([
      artifact('Kernel').type('T:Shared.Kernel.Money', {
        annotations: [valueObject()],
      }),
      artifact('Generated', {
        annotations: [
          excludeFromScan(),
          library('Generated kit'),
          deployableUnit('Generated host'),
          layer('Generated layer'),
        ],
        dependsOn: ['A:Kernel'],
      }).type('T:Generated.Client', {
        annotations: [layer('Client layer'), domainService()],
      }),
      artifact('Startup', {
        annotations: [deployableUnit('Main')],
        dependsOn: ['A:Generated'],
      }).type('T:Startup.Endpoint', { annotations: [domainService()] }),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([
      'building_block|Shared.Kernel.Money',
      'building_block|Startup.Endpoint',
    ]);
    expect<unknown>(built.model.libraries).toEqual([]);
    expect<unknown>(built.model.layers).toEqual([]);
    expect<unknown>(ids(built.model.deployableUnits)).toEqual([
      'deployable_unit|Main',
    ]);
    expect<unknown>(modulesOfUnit(built.model, 'deployable_unit|Main')).toEqual(
      ['module|Shared', 'module|Shared.Kernel', 'module|Startup'],
    );
  });
});

describe('4. building blocks', () => {
  it('R4.1 takes a class, struct, interface or enum with its own annotation, never a type alias or a delegate', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.A', { kind: 'class', annotations: [aggregate()] })
        .type('T:Sales.B', { kind: 'struct', annotations: [valueObject()] })
        .type('T:Sales.C', { kind: 'interface', annotations: [repository()] })
        .type('T:Sales.D', { kind: 'enum', annotations: [valueObject()] })
        .type('T:Sales.E', { delegate: {}, annotations: [inAdapter()] })
        .type('T:Sales.F', { kind: 'class' })
        .type('T:Sales.G', { kind: 'typeAlias', annotations: [valueObject()] }),
    ]);
    expect<unknown>(model.buildingBlocks.map((b) => [b.name, b.type])).toEqual([
      ['A', 'aggregate'],
      ['B', 'value_object'],
      ['C', 'repository'],
      ['D', 'value_object'],
    ]);
  });

  it('R4.1 drops a delegate that carries a block annotation, whatever the annotation, with one diagnostic', () => {
    const built = buildFrom([
      sales()
        .type('T:Sales.Orders.Handle', {
          annotations: [inAdapter('Entry')],
          delegate: {
            parameters: [
              { name: 'order', type: named('T:Sales.Orders.Order') },
            ],
            returns: named('T:Sales.Orders.Order'),
          },
        })
        .method('M:Sales.Orders.Handle#Invoke(Sales.Orders.Order)', {
          parameters: [{ name: 'order', type: named('T:Sales.Orders.Order') }],
        })
        .type('T:Sales.Orders.Decide', {
          annotations: [domainService(), valueObject()],
          delegate: {},
        })
        .type('T:Sales.Orders.Plain', { delegate: {} }),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([ORDER]);
    expect<unknown>(built.model.behaviors).toEqual([]);
    expect<unknown>(built.model.relations.map(({ kind }) => kind)).toEqual([
      'module_contains_block',
      'module_contains_module',
    ]);
    expect<unknown>(
      built.diagnostics.map(({ level, message }) => [level, message]),
    ).toEqual([
      [
        'info',
        'T:Sales.Orders.Handle is a delegate, which is no building block; dropped',
      ],
      [
        'info',
        'T:Sales.Orders.Decide is a delegate, which is no building block; dropped',
      ],
    ]);
  });

  it('R4.1 inherits nothing: a type deriving from a block is no block without its own annotation', () => {
    const { model } = buildFrom([
      sales()
        .type('T:Sales.Orders.SpecialOrder', {
          extends: [named('T:Sales.Orders.Order')],
        })
        .type('T:Sales.Orders.IOrderRepository', {
          kind: 'interface',
          annotations: [repository()],
        })
        .type('T:Sales.Orders.SqlOrderRepository', {
          implements: [named('T:Sales.Orders.IOrderRepository')],
        }),
    ]);
    expect<unknown>(ids(model.buildingBlocks)).toEqual([
      'building_block|Sales.Orders.IOrderRepository',
      ORDER,
    ]);
  });

  it('R4.1 lets the first of two block annotations win, with a diagnostic', () => {
    const built = buildFrom([
      artifact('Sales').type('T:Sales.Order', {
        annotations: [entity(), aggregate()],
      }),
    ]);
    expect<unknown>(built.model.buildingBlocks[0]?.type).toBe('entity');
    expect<unknown>(messages(built, 'info')).toEqual([
      expect.stringContaining('2 building block annotations'),
    ]);
  });

  it('R4.1 gives each outgoing port annotation its own port kind', () => {
    expectBothLanguagesToType({
      Gateway: 'gateway',
      Provider: 'provider',
      Publisher: 'publisher',
    });
  });

  it('R4.1 makes a type with the Dto annotation a dto block: a class, a struct or an interface, with its state', () => {
    const dto = () => attr('Logical.DtoAttribute');
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.QuoteDto', { kind: 'class', annotations: [dto()] })
        .property('P:Sales.QuoteDto.Total', prim('decimal'))
        .property('P:Sales.QuoteDto.Line', named('T:Sales.LineDto'))
        .type('T:Sales.LineDto', { kind: 'struct', annotations: [dto()] })
        .type('T:Sales.ReadDto', { kind: 'interface', annotations: [dto()] }),
    ]);
    expect<unknown>(model.buildingBlocks.map((b) => [b.name, b.type])).toEqual([
      ['LineDto', 'dto'],
      ['QuoteDto', 'dto'],
      ['ReadDto', 'dto'],
    ]);
    expect<unknown>(stateOf(model, 'building_block|Sales.QuoteDto')).toEqual([
      ['Line', 'building_block|Sales.LineDto', '1'],
      ['Total', 'primitive|decimal', '1'],
    ]);
  });

  it('R4.1 takes an interface for a value object or an event like any other type', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.OrderData', {
          kind: 'interface',
          annotations: [valueObject()],
        })
        .type('T:Sales.OrderEvent', {
          kind: 'interface',
          annotations: [attr('Logical.EventAttribute')],
        }),
    ]);
    expect<unknown>(model.buildingBlocks.map((b) => [b.name, b.type])).toEqual([
      ['OrderData', 'value_object'],
      ['OrderEvent', 'event'],
    ]);
  });

  it('R4.1 gives every kind of block an annotation in Java, an identifier being a value object', () => {
    const kinds = {
      AggregateRoot: 'aggregate',
      DomainEntity: 'entity',
      ValueObject: 'value_object',
      Identifier: 'value_object',
      DomainService: 'domain_service',
      ApplicationService: 'application_service',
      Repository: 'repository',
      Factory: 'factory',
      Gateway: 'gateway',
      Provider: 'provider',
      Publisher: 'publisher',
      InAdapter: 'in_adapter',
      OutAdapter: 'out_adapter',
      TechnicalService: 'technical_service',
      Command: 'command',
      Query: 'query',
      Event: 'event',
      Dto: 'dto',
    };
    const shop = artifact('shop');
    for (const annotation of Object.keys(kinds)) {
      shop.type(`T:shop.${annotation}`, {
        annotations: [javaAnnotation(annotation)],
      });
    }
    const { model } = buildFrom([shop], {}, 'java');

    expect<unknown>(
      Object.fromEntries(model.buildingBlocks.map((b) => [b.name, b.type])),
    ).toEqual(kinds);
    expect<unknown>([...new Set(Object.values(kinds))].sort()).toEqual(
      Object.keys(BUILDING_BLOCK_PURPOSES).sort(),
    );
  });

  it('R4.1 takes IsNotSourceOfTruth for no building block', () => {
    const { model } = buildFrom([
      sales().type('T:Sales.OrderSummary', {
        annotations: [attr('Logical.IsNotSourceOfTruthAttribute')],
      }),
    ]);
    expect<unknown>(ids(model.buildingBlocks)).toEqual([
      'building_block|Sales.Orders.Order',
    ]);
  });

  it('R4.1 gives the message annotations of each language their message types', () => {
    expectBothLanguagesToType({
      Command: 'command',
      Query: 'query',
      Event: 'event',
    });
  });

  it('R4.2 names a block by its annotation, else by the code, enclosing types first', () => {
    const built = buildFrom([
      artifact('Sales')
        .type('T:Sales.Order', { annotations: [aggregate('Customer order')] })
        .type('T:Sales.Order+Repository`1', {
          kind: 'interface',
          annotations: [repository()],
        })
        .type('T:Sales.Order+Item')
        .type('T:Sales.Order+Item+Detail', { annotations: [valueObject()] })
        .type('T:Sales.Order+Line', { annotations: [entity('Order line')] })
        .type('T:Sales.Bad', { annotations: [valueObject('Sales.Bad|x')] }),
    ]);
    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([
      'building_block|Sales.Bad',
      'building_block|Sales.Customer order',
      'building_block|Sales.Order Item Detail',
      'building_block|Sales.Order Repository',
      'building_block|Sales.Order line',
    ]);
    expect<unknown>(messages(built, 'info')).toEqual([
      expect.stringContaining('"Sales.Bad|x" is no element name'),
    ]);
  });

  it('R4.2 names a Java block by the name its annotation gives', () => {
    const { model } = buildFrom(
      [
        artifact('shop')
          .type('T:shop.Order', {
            annotations: [
              javaAnnotation('AggregateRoot', { name: 'Customer order' }),
            ],
          })
          .type('T:shop.Payments', {
            kind: 'interface',
            annotations: [
              javaAnnotation('Gateway', { name: 'Payment provider' }),
            ],
          })
          .type('T:shop.Money', {
            annotations: [javaAnnotation('ValueObject')],
          }),
      ],
      {},
      'java',
    );
    expect<unknown>(ids(model.buildingBlocks)).toEqual([
      'building_block|shop.Customer order',
      'building_block|shop.Money',
      'building_block|shop.Payment provider',
    ]);
  });

  it("R4.3 places a block in the module of its namespace, the outermost type's for a nested one, and keeps the first of two with one id", () => {
    const built = buildFrom([
      artifact('Sales')
        .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
        .type('T:Sales.Orders.Order+Line', { annotations: [entity('Line')] })
        .type('T:Sales.Orders.Line', { annotations: [valueObject()] })
        .type('T:Loose', { annotations: [aggregate()] }),
    ]);
    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([
      'building_block|Sales.Orders.Line',
      ORDER,
    ]);
    expect<unknown>(built.model.buildingBlocks[0]?.type).toBe('entity');
    expect<unknown>(messages(built, 'info')).toEqual([
      expect.stringContaining(
        'T:Sales.Orders.Line in A:Sales has the id of T:Sales.Orders.Order+Line',
      ),
      expect.stringContaining('T:Loose is in the global namespace'),
    ]);
  });

  it('R4.3 keeps the first of two types with one id in two artifacts, and tells their members apart', () => {
    const sales = artifact('Sales')
      .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
      .method('M:Sales.Orders.Order#Place()');
    const shop = artifact('Shop')
      .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
      .method('M:Sales.Orders.Order#Cancel()');
    const built = buildFrom([sales, shop]);
    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([ORDER]);
    expect<unknown>(ids(built.model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Place',
    ]);
    expect<unknown>(messages(built, 'info')).toEqual([
      expect.stringContaining(
        'T:Sales.Orders.Order in A:Shop has the id of T:Sales.Orders.Order in A:Sales',
      ),
    ]);
  });

  it('refuses a node two artifact files hold: a node is known by its object', () => {
    const file = artifact('Sales')
      .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
      .build();
    const copy = { ...file, artifact: { ...file.artifact, id: 'A:Copy' } };
    expect(() => buildFiles([file, copy])).toThrow(/held by two artifacts/);
  });

  it('R4.4 lists the blocks among the direct supertypes, type arguments ignored, sorted and unique', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.IRepository`1', {
          kind: 'interface',
          annotations: [repository()],
        })
        .type('T:Sales.IAudited', { kind: 'interface' })
        .type('T:Sales.Base', { annotations: [domainService()] })
        .type('T:Sales.Derived', { extends: [named('T:Sales.Base')] })
        .type('T:Sales.Zed', { annotations: [valueObject()] })
        .type('T:Sales.OrderRepository', {
          annotations: [repository()],
          extends: [named('T:Sales.Derived')],
          implements: [
            named('T:Sales.Zed'),
            named('T:Sales.IRepository`1', named('T:Sales.Order')),
            named('T:Sales.IAudited'),
            named('T:Sales.IRepository`1', named('T:Sales.Line')),
          ],
        }),
    ]);
    expect<unknown>(
      extendsOf(model, 'building_block|Sales.OrderRepository'),
    ).toEqual(['building_block|Sales.IRepository', 'building_block|Sales.Zed']);
  });

  it('R4.5 describes a block by its ShortDescription, else its doc comment', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.A', {
          annotations: [aggregate(), definition('*Short*')],
          documentation: 'Doc',
        })
        .type('T:Sales.B', { annotations: [aggregate()], documentation: 'Doc' })
        .type('T:Sales.C', { annotations: [aggregate()] }),
    ]);
    expect<unknown>(model.buildingBlocks.map((b) => b.definition)).toEqual([
      '*Short*',
      'Doc',
      null,
    ]);
  });

  it('R4.6 points a block at its first location', () => {
    const { model } = buildFrom([
      artifact('Sales').type('T:Sales.Order', {
        annotations: [aggregate()],
        file: 'Sales/Orders/Order.cs',
      }),
    ]);
    expect<unknown>(model.buildingBlocks[0]?.source).toEqual({
      path: 'Sales/Orders/Order.cs',
      startLine: 2,
      endLine: 2,
    });
  });

  it('R4.6 spans a source from its start line to its end line; a line below 1 is unknown, and so is an end before the start', () => {
    const at = (span: Partial<SourceSpan>) => {
      const file = artifact('Sales')
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .build();
      const order = file.nodes.find((node) => node.id === 'T:Sales.Order')!;
      order.locations[0] = {
        file: 'Order.cs',
        startLine: 3,
        startColumn: 1,
        endLine: 9,
        endColumn: 2,
        ...span,
      };
      return buildFiles([file]).model.buildingBlocks[0]?.source;
    };
    expect<unknown>(at({})).toEqual({
      path: 'Order.cs',
      startLine: 3,
      endLine: 9,
    });
    expect<unknown>(at({ endLine: 2 })).toEqual({
      path: 'Order.cs',
      startLine: 3,
      endLine: null,
    });
    expect<unknown>(at({ startLine: 0 })).toEqual({
      path: 'Order.cs',
      startLine: null,
      endLine: 9,
    });
    expect<unknown>(at({ startLine: 0, endLine: 0 })).toEqual({
      path: 'Order.cs',
      startLine: null,
      endLine: null,
    });
    const file = artifact('Sales')
      .type('T:Sales.Order', { annotations: [aggregate()] })
      .build();
    file.nodes.find((node) => node.id === 'T:Sales.Order')!.locations.length =
      0;
    expect<unknown>(buildFiles([file]).model.buildingBlocks[0]?.source).toEqual(
      { path: '', startLine: null, endLine: null },
    );
  });
});

describe('5. properties', () => {
  it('R5.1 takes properties and fields of any visibility, static ones too; not event, indexer, enum member or constant ones', () => {
    const { model } = buildFrom([
      sales()
        .property('P:Sales.Orders.Order.Total', prim('decimal'))
        .field('F:Sales.Orders.Order.Count', prim('int'))
        .field('F:Sales.Orders.Order._hidden', prim('int'), {
          visibility: 'private',
        })
        .property('P:Sales.Orders.Order.Internal', prim('int'), {
          visibility: 'artifact',
        })
        .property('P:Sales.Orders.Order.Shared', prim('int'), {
          modifiers: ['static'],
        })
        .field('F:Sales.Orders.Order.SharedField', prim('int'), {
          modifiers: ['static', 'readonly'],
        })
        .field('F:Sales.Orders.Order.SharedMax', prim('int'), {
          modifiers: ['static'],
          constantValue: '10',
        })
        .property('P:Sales.Orders.Order.Placed', named('T:System.Action'), {
          accessors: ['add', 'remove'],
        })
        .property('P:Sales.Orders.Order.Item', prim('int'), { indexer: true })
        .field('F:Sales.Orders.Order.Max', prim('int'), { constantValue: '10' })
        .type('T:Sales.Orders.Status', {
          kind: 'enum',
          annotations: [valueObject()],
        })
        .field('F:Sales.Orders.Status.Open', named('T:Sales.Orders.Status'), {
          enumMember: true,
          modifiers: ['static'],
          constantValue: '0',
        }),
    ]);
    expect<unknown>(stateOf(model, ORDER)).toEqual([
      ['Total', 'primitive|decimal', '1'],
      ['Count', 'primitive|integer', '1'],
      ['Internal', 'primitive|integer', '1'],
      ['Shared', 'primitive|integer', '1'],
      ['SharedField', 'primitive|integer', '1'],
      ['_hidden', 'primitive|integer', '1'],
    ]);
    expect<unknown>(
      stateOf(model, 'building_block|Sales.Orders.Status'),
    ).toEqual([]);
  });

  it('takes a static member for state exactly as an instance one: a well-known instance of the block itself is state', () => {
    const money = 'building_block|Sales.Orders.Money';
    const { model } = buildFrom([
      sales()
        .type('T:Sales.Orders.Money', { annotations: [valueObject()] })
        .field('F:Sales.Orders.Money.Zero', named('T:Sales.Orders.Money'), {
          modifiers: ['static', 'readonly'],
        })
        .property('P:Sales.Orders.Money.Amount', prim('decimal'))
        .property('P:Sales.Orders.Order.Free', named('T:Sales.Orders.Money'), {
          modifiers: ['static'],
        }),
    ]);

    expect<unknown>(stateOf(model, money)).toEqual([
      ['Zero', money, '1'],
      ['Amount', 'primitive|decimal', '1'],
    ]);
    expect<unknown>(stateOf(model, ORDER)).toEqual([['Free', money, '1']]);
  });

  it('R5.2 makes a field and a property of one name and one type one piece of state, the property winning, and two when their types differ', () => {
    const { model } = buildFrom([
      sales()
        .field('F:Sales.Orders.Order._total', prim('decimal'), {
          visibility: 'private',
        })
        .property('P:Sales.Orders.Order.Total', prim('decimal'))
        .field('F:Sales.Orders.Order._count', prim('int'), {
          visibility: 'private',
        })
        .property('P:Sales.Orders.Order.Count', prim('decimal')),
    ]);
    expect<unknown>(
      model.relations.filter(({ kind }) => kind === 'has_state'),
    ).toEqual([
      {
        kind: 'has_state',
        from: ORDER,
        to: 'primitive|decimal',
        name: 'Count',
        cardinality: '1',
        sourceOfTruth: true,
      },
      {
        kind: 'has_state',
        from: ORDER,
        to: 'primitive|decimal',
        name: 'Total',
        cardinality: '1',
        sourceOfTruth: true,
      },
      {
        kind: 'has_state',
        from: ORDER,
        to: 'primitive|integer',
        name: '_count',
        cardinality: '1',
        sourceOfTruth: true,
      },
    ]);
  });

  it('R5.3 leaves out a member of a data block whose type has no word in the model, with a debug diagnostic', () => {
    const built = buildFrom([
      sales()
        .stub('T:Sales.Clock')
        .property('P:Sales.Orders.Order.Clock', named('T:Sales.Clock'))
        .property('P:Sales.Orders.Order.Total', prim('decimal')),
    ]);
    expect<unknown>(stateOf(built.model, ORDER)).toEqual([
      ['Total', 'primitive|decimal', '1'],
    ]);
    expect<unknown>(messages(built, 'debug')).toEqual([
      expect.stringContaining('P:Sales.Orders.Order.Clock'),
    ]);
  });

  it('R5.3 leaves out a member whose name is no element name, with a debug diagnostic', () => {
    const built = buildFrom([
      sales()
        .property('P:Sales.Orders.Order.Bad|x', prim('decimal'))
        .property('P:Sales.Orders.Order.Total', prim('decimal')),
    ]);
    expect<unknown>(stateOf(built.model, ORDER)).toEqual([
      ['Total', 'primitive|decimal', '1'],
    ]);
    expect<unknown>(messages(built, 'debug')).toEqual([
      expect.stringContaining('"Bad|x" is no element name'),
    ]);
  });

  it('R5.4 marks a nullable or Nullable<T> member 0..1, any other 1', () => {
    const { model } = buildFrom([
      sales()
        .property('P:Sales.Orders.Order.A', nullable(prim('string')))
        .property('P:Sales.Orders.Order.B', named(SYS.nullableOf, prim('int')))
        .property(
          'P:Sales.Orders.Order.C',
          nullable(named('T:Sales.Orders.Order')),
        )
        .property('P:Sales.Orders.Order.D', prim('int')),
    ]);
    expect<unknown>(stateOf(model, ORDER)).toEqual([
      ['C', ORDER, '0..1'],
      ['B', 'primitive|integer', '0..1'],
      ['D', 'primitive|integer', '1'],
      ['A', 'primitive|string', '0..1'],
    ]);
  });

  it("R5.5 orders a block's state as every relation is sorted: by the type it points at, then by name, wherever it is declared", () => {
    const { model } = buildFrom([
      sales()
        .property('P:Sales.Orders.Order.Z', prim('int'), {
          file: 'b.cs',
          line: 1,
        })
        .property('P:Sales.Orders.Order.B', prim('int'), {
          file: 'a.cs',
          line: 9,
        })
        .property('P:Sales.Orders.Order.A', prim('string'), {
          file: 'a.cs',
          line: 9,
        })
        .property('P:Sales.Orders.Order.C', prim('decimal'), {
          file: 'c.cs',
          line: 2,
        }),
    ]);
    expect<unknown>(stateOf(model, ORDER).map(([name]) => name)).toEqual([
      'C',
      'B',
      'Z',
      'A',
    ]);
  });

  it("R5.7 takes a Java record's components for state like its other fields, private as they are, and their accessors as no behaviors", () => {
    const { model } = buildFrom(
      [
        artifact('shop')
          .type('T:com.acme.Money', {
            modifiers: ['final', 'record'],
            annotations: [javaAnnotation('ValueObject')],
          })
          .field('F:com.acme.Money.amount', prim('long'), {
            visibility: 'private',
            modifiers: ['readonly'],
            languageSpecific: { 'java.isRecordComponent': true },
          })
          .field('F:com.acme.Money.cache', prim('long'), {
            visibility: 'private',
          })
          .method('M:com.acme.Money#amount()', {
            returns: prim('long'),
            languageSpecific: { 'java.isRecordComponent': true },
          })
          .method('M:com.acme.Money#negate()', {
            returns: named('T:com.acme.Money'),
          }),
      ],
      {},
      'java',
    );
    expect<unknown>(stateOf(model, 'building_block|com.acme.Money')).toEqual([
      ['amount', 'primitive|integer', '1'],
      ['cache', 'primitive|integer', '1'],
    ]);
    expect<unknown>(model.behaviors.map((b) => b.name)).toEqual(['negate']);
  });

  const offer = () =>
    artifact('shop').type('T:com.acme.Offer', {
      modifiers: ['final'],
      annotations: [javaAnnotation('ValueObject')],
    });
  const privateField: MemberOptions = {
    visibility: 'private',
    modifiers: ['readonly'],
  };
  const javaModel = (artifact: ArtifactBuilder) =>
    buildFrom([artifact], {}, 'java').model;
  const propertiesOfOffer = (model: SystemModelBuildResult['model']) =>
    stateOf(model, 'building_block|com.acme.Offer').map(([name, to]) => [
      name,
      to,
    ]);

  it('gives state to a block of any kind: a block that does the work has the state its members hold, private ones too, and nothing is said of a member of it whose type has no word in the model', () => {
    const built = buildFrom([
      artifact('Sales')
        .stub('T:Sales.Clock')
        .type('T:Sales.Money', { annotations: [valueObject()] })
        .type('T:Sales.Orders', { annotations: [repository()] })
        .property('P:Sales.Orders.Count', prim('int'))
        .field('F:Sales.Orders._limit', named('T:Sales.Money'), {
          visibility: 'private',
        })
        .property('P:Sales.Orders.Clock', named('T:Sales.Clock'))
        .type('T:Sales.Pricing', { annotations: [domainService()] })
        .field('F:Sales.Pricing._rate', prim('decimal'), {
          visibility: 'private',
          modifiers: ['static'],
        }),
    ]);

    expect<unknown>(
      stateOf(built.model, 'building_block|Sales.Orders'),
    ).toEqual([
      ['_limit', 'building_block|Sales.Money', '1'],
      ['Count', 'primitive|integer', '1'],
    ]);
    expect<unknown>(
      stateOf(built.model, 'building_block|Sales.Pricing'),
    ).toEqual([['_rate', 'primitive|decimal', '1']]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('gives state to every kind of block: the data kinds and the kinds that do the work', () => {
    const kinds = [
      'Aggregate',
      'Entity',
      'ValueObject',
      'Command',
      'Event',
      'Query',
      'Dto',
      'DomainService',
      'ApplicationService',
      'Repository',
      'Factory',
      'Gateway',
      'Provider',
      'Publisher',
      'InAdapter',
      'OutAdapter',
      'TechnicalService',
    ];
    const sales = artifact('Sales');
    for (const kind of kinds) {
      sales
        .type(`T:Sales.${kind}`, {
          annotations: [attr(`Logical.${kind}Attribute`)],
        })
        .property(`P:Sales.${kind}.Total`, prim('decimal'));
    }
    const { model } = buildFrom([sales]);

    expect<unknown>(
      model.relations
        .filter(({ kind }) => kind === 'has_state')
        .map(({ from }) => from),
    ).toEqual(kinds.map((kind) => `building_block|Sales.${kind}`).sort());
    expect<unknown>(kinds).toHaveLength(
      Object.keys(BUILDING_BLOCK_PURPOSES).length,
    );
  });

  it('takes a member typed by a block that does the work for no state, one or many, without a diagnostic', () => {
    const built = buildFrom([
      sales()
        .type('T:Sales.Orders.Pricing', { annotations: [domainService()] })
        .type('T:Sales.Orders.Line', { annotations: [entity()] })
        .property(
          'P:Sales.Orders.Order.Pricing',
          named('T:Sales.Orders.Pricing'),
        )
        .property(
          'P:Sales.Orders.Order.Pricings',
          named(SYS.list, named('T:Sales.Orders.Pricing')),
        )
        .property('P:Sales.Orders.Order.Line', named('T:Sales.Orders.Line')),
    ]);

    expect<unknown>(stateOf(built.model, ORDER)).toEqual([
      ['Line', 'building_block|Sales.Orders.Line', '1'],
    ]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('says a piece of state is no source of truth when its member or the type that declares it is marked, never by a base type', () => {
    const { model } = buildFrom([
      sales()
        .property('P:Sales.Orders.Order.Total', prim('decimal'))
        .property('P:Sales.Orders.Order.Copied', prim('decimal'), {
          annotations: [notSourceOfTruth()],
        })
        .field('F:Sales.Orders.Order.CopiedField', prim('int'), {
          annotations: [notSourceOfTruth()],
        })
        .type('T:Sales.Orders.Summary', {
          annotations: [notSourceOfTruth(), valueObject()],
        })
        .property('P:Sales.Orders.Summary.Total', prim('decimal'))
        .type('T:Sales.Orders.Detailed', {
          annotations: [valueObject()],
          extends: [named('T:Sales.Orders.Summary')],
        })
        .property('P:Sales.Orders.Detailed.Lines', prim('int')),
    ]);
    const sourceOfTruth = (block: string) =>
      model.relations.flatMap((relation) =>
        relation.kind === 'has_state' && relation.from === block
          ? [[relation.name, relation.sourceOfTruth]]
          : [],
      );

    expect<unknown>(sourceOfTruth(ORDER)).toEqual([
      ['Copied', false],
      ['Total', true],
      ['CopiedField', false],
    ]);
    expect<unknown>(
      sourceOfTruth('building_block|Sales.Orders.Summary'),
    ).toEqual([['Total', false]]);
    expect<unknown>(
      sourceOfTruth('building_block|Sales.Orders.Detailed'),
    ).toEqual([['Lines', true]]);
  });

  it('takes a static field for state in Java too: what is static is no rule of a language', () => {
    const model = javaModel(
      offer()
        .field('F:com.acme.Offer.shared', prim('long'), {
          modifiers: ['static'],
        })
        .field('F:com.acme.Offer.MAX', prim('long'), {
          modifiers: ['static', 'readonly'],
          constantValue: '10',
        }),
    );

    expect<unknown>(propertiesOfOffer(model)).toEqual([
      ['shared', 'primitive|integer'],
    ]);
  });

  it("R5.8 takes a Java field and Lombok's generated getter of it as one piece of state, the getter as no behavior", () => {
    const model = javaModel(
      offer()
        .field('F:com.acme.Offer.products', named(JAVA.list, prim('long')), {
          ...privateField,
          languageSpecific: { 'java.processorModified': true },
        })
        .field('F:com.acme.Offer.total', prim('long'), {
          ...privateField,
          documentation: 'What is owed.',
        })
        .method('M:com.acme.Offer#getProducts()', {
          returns: named(JAVA.list, prim('long')),
          origin: 'generated',
          documentation: 'The products offered.',
          languageSpecific: { 'java.engine': 'bytecode' },
        })
        .method('M:com.acme.Offer#getTotal()', {
          returns: prim('long'),
          origin: 'generated',
          documentation: 'Ignored: the field has its own.',
        })
        .method('M:com.acme.Offer#hashCode()', {
          returns: prim('int'),
          origin: 'generated',
        }),
    );
    expect<unknown>(stateOf(model, 'building_block|com.acme.Offer')).toEqual([
      ['products', 'primitive|integer', '*'],
      ['total', 'primitive|integer', '1'],
    ]);
    expect<unknown>(model.behaviors).toEqual([]);
  });

  it('R5.8 takes a Java field and the hand-written getter of it as one piece of state, the getter as no behavior, whatever the visibility of the field', () => {
    const model = javaModel(
      offer()
        .field('F:com.acme.Offer.total', prim('long'), privateField)
        .field('F:com.acme.Offer.open', prim('long'))
        .field('F:com.acme.Offer.kept', prim('long'), privateField)
        .method('M:com.acme.Offer#getTotal()', { returns: prim('long') })
        .method('M:com.acme.Offer#getOpen()', { returns: prim('long') })
        .method('M:com.acme.Offer#discount()', { returns: prim('long') }),
    );
    expect<unknown>(propertiesOfOffer(model)).toEqual([
      ['kept', 'primitive|integer'],
      ['open', 'primitive|integer'],
      ['total', 'primitive|integer'],
    ]);
    expect<unknown>(model.behaviors.map((b) => b.name)).toEqual(['discount']);
  });

  it('R5.8 takes isX() as the getter of a boolean or Boolean field, and only of one', () => {
    const model = javaModel(
      offer()
        .field('F:com.acme.Offer.paid', prim('boolean'), privateField)
        .field('F:com.acme.Offer.signed', named(JAVA.boolean), privateField)
        .field('F:com.acme.Offer.count', prim('int'), privateField)
        .method('M:com.acme.Offer#isPaid()', { returns: prim('boolean') })
        .method('M:com.acme.Offer#isSigned()', {
          returns: named(JAVA.boolean),
        })
        .method('M:com.acme.Offer#isCount()', { returns: prim('int') }),
    );
    expect<unknown>(propertiesOfOffer(model)).toEqual([
      ['paid', 'primitive|boolean'],
      ['signed', 'primitive|boolean'],
      ['count', 'primitive|integer'],
    ]);
    expect<unknown>(model.behaviors.map((b) => b.name)).toEqual(['isCount']);
  });

  it("R5.8 takes Lombok's fluent accessor x() as the getter of x", () => {
    const model = javaModel(
      offer()
        .field('F:com.acme.Offer.total', prim('long'), privateField)
        .method('M:com.acme.Offer#total()', {
          returns: prim('long'),
          origin: 'generated',
        }),
    );
    expect<unknown>(propertiesOfOffer(model)).toEqual([
      ['total', 'primitive|integer'],
    ]);
  });

  it("R5.8 takes for a getter no method whose return type is not the field's, nor one that is static, takes parameters or is not public: the field is state, the method a behavior", () => {
    const model = javaModel(
      offer()
        .field('F:com.acme.Offer.total', prim('long'), privateField)
        .field('F:com.acme.Offer.code', prim('int'), privateField)
        .field('F:com.acme.Offer.name', named(JAVA.string), privateField)
        .field('F:com.acme.Offer.note', named(JAVA.string), privateField)
        .method('M:com.acme.Offer#getTotal()', { returns: named(JAVA.string) })
        .method('M:com.acme.Offer#getCode()', {
          returns: prim('int'),
          modifiers: ['static'],
        })
        .method('M:com.acme.Offer#getName(int)', {
          returns: named(JAVA.string),
          parameters: [{ name: 'index', type: prim('int') }],
        })
        .method('M:com.acme.Offer#getNote()', {
          returns: named(JAVA.string),
          visibility: 'namespace',
        }),
    );
    expect<unknown>(propertiesOfOffer(model)).toEqual([
      ['code', 'primitive|integer'],
      ['total', 'primitive|integer'],
      ['name', 'primitive|string'],
      ['note', 'primitive|string'],
    ]);
    expect<unknown>(model.behaviors.map((b) => b.name)).toEqual([
      'getCode',
      'getName',
      'getTotal',
    ]);
  });

  it('R5.8 folds a getter into a field of its own staticness, static like instance, and into no other; a constant is no state', () => {
    const model = javaModel(
      offer()
        .field('F:com.acme.Offer.instances', prim('long'), {
          visibility: 'private',
          modifiers: ['static'],
        })
        .field('F:com.acme.Offer.shared', prim('long'), {
          visibility: 'private',
          modifiers: ['static'],
        })
        .field('F:com.acme.Offer.own', prim('long'), privateField)
        .field('F:com.acme.Offer.limit', prim('long'), {
          ...privateField,
          constantValue: '10',
        })
        .method('M:com.acme.Offer#getInstances()', {
          returns: prim('long'),
          modifiers: ['static'],
        })
        .method('M:com.acme.Offer#getShared()', { returns: prim('long') })
        .method('M:com.acme.Offer#getOwn()', {
          returns: prim('long'),
          modifiers: ['static'],
        })
        .method('M:com.acme.Offer#getLimit()', { returns: prim('long') }),
    );
    expect<unknown>(propertiesOfOffer(model)).toEqual([
      ['instances', 'primitive|integer'],
      ['own', 'primitive|integer'],
      ['shared', 'primitive|integer'],
    ]);
    expect<unknown>(model.behaviors.map((b) => b.name)).toEqual([
      'getLimit',
      'getOwn',
      'getShared',
    ]);
  });

  it('R5.8 takes for the getter of a field a method that returns its type in another collection of the platform, and none that returns one for many or many for one', () => {
    const money = () => named('T:com.acme.Money');
    const model = javaModel(
      offer()
        .type('T:com.acme.Money', {
          modifiers: ['final'],
          annotations: [javaAnnotation('ValueObject')],
        })
        .field(
          'F:com.acme.Offer.lines',
          named(JAVA.list, money()),
          privateField,
        )
        .field('F:com.acme.Offer.last', named(JAVA.list, money()), privateField)
        .field('F:com.acme.Offer.first', money(), privateField)
        .method('M:com.acme.Offer#getLines()', {
          returns: named(JAVA.collection, money()),
        })
        .method('M:com.acme.Offer#getLast()', { returns: money() })
        .method('M:com.acme.Offer#getFirst()', {
          returns: named(JAVA.list, money()),
        }),
    );

    expect<unknown>(stateOf(model, 'building_block|com.acme.Offer')).toEqual([
      ['first', 'building_block|com.acme.Money', '1'],
      ['last', 'building_block|com.acme.Money', '*'],
      ['lines', 'building_block|com.acme.Money', '*'],
    ]);
    expect<unknown>(model.behaviors.map((b) => b.name)).toEqual([
      'getFirst',
      'getLast',
    ]);
  });

  it('R5.8 leaves C# alone: a private field is state, and a getter method of it stays a behavior', () => {
    const { model } = buildFrom([
      sales()
        .field('F:Sales.Orders.Order.total', prim('decimal'), {
          visibility: 'private',
        })
        .method('M:Sales.Orders.Order#getTotal()', { returns: prim('decimal') })
        .method('M:Sales.Orders.Order#total()', { returns: prim('decimal') }),
    ]);
    expect<unknown>(stateOf(model, ORDER)).toEqual([
      ['total', 'primitive|decimal', '1'],
    ]);
    expect<unknown>(model.behaviors.map((b) => b.name)).toEqual([
      'getTotal',
      'total',
    ]);
  });

  const offerWithGetter = () =>
    offer()
      .field('F:com.acme.Offer.total', prim('long'), privateField)
      .method('M:com.acme.Offer#getTotal()', { returns: prim('long') })
      .build();
  const manifestOf = (
    files: CodeModelFile[],
    language: Language,
  ): ParseManifest => ({
    schemaVersion: 1,
    generator: { name: 'spec', version: '0' },
    language,
    repository: { name: 'spec', revision: 'none' },
    root: '',
    artifacts: files.map((file) => ({ id: file.artifact.id, file: 'f' })),
    diagnostics: [],
  });
  const stateEdges = (file: CodeModelFile | undefined) =>
    file?.edges.filter((edge) => edge.kind === 'EXPOSES_STATE');

  it('the normalizer writes the getter a field is read through as an EXPOSES_STATE edge, after the edges the parser wrote', () => {
    const file = offerWithGetter();
    const normalized = normalizeCode({
      manifest: manifestOf([file], 'java'),
      files: [file],
    });

    expect<unknown>(stateEdges(normalized.files[0])).toEqual([
      {
        kind: 'EXPOSES_STATE',
        from: 'T:com.acme.Offer',
        to: 'F:com.acme.Offer.total',
        through: 'M:com.acme.Offer#getTotal()',
      },
    ]);
    expect<unknown>(
      normalized.files[0]?.edges.slice(0, file.edges.length),
    ).toEqual(file.edges);
    expect<unknown>(normalized.files[0]?.nodes[0]).toBe(file.nodes[0]);
  });

  it('the normalizer writes no edge twice, so normalizing twice changes nothing', () => {
    const file = offerWithGetter();
    const once = normalizeCode({
      manifest: manifestOf([file], 'java'),
      files: [file],
    });
    const twice = normalizeCode(once);

    expect<unknown>(twice.files[0]).toBe(once.files[0]);
  });

  it('the normalizer leaves a language without idioms as it is', () => {
    const file = offerWithGetter();
    const parsed = {
      manifest: manifestOf([file], 'typescript'),
      files: [file],
    };

    expect<unknown>(normalizeCode(parsed)).toBe(parsed);
  });

  it('the normalizer writes what the platform types of the language are into the manifest, sorted, keeping an entry the parser wrote', () => {
    const file = offerWithGetter();
    const written = {
      type: 'T:java.util.List`1',
      kind: 'dictionary',
    } as const;
    const { manifest } = normalizeCode({
      manifest: { ...manifestOf([file], 'java'), platformTypes: [written] },
      files: [file],
    });
    const platformTypes = manifest.platformTypes ?? [];

    expect<unknown>(platformTypes.map((p) => p.type)).toEqual(
      platformTypes.map((p) => p.type).sort(),
    );
    expect<unknown>(
      platformTypes.filter((p) => p.type === written.type),
    ).toEqual([written]);
    expect<unknown>(platformTypes).toContainEqual({
      type: 'long',
      kind: 'primitive',
      name: 'integer',
    });
    expect<unknown>(platformTypes).toContainEqual({
      type: 'T:java.util.Optional`1',
      kind: 'wrapper',
      optional: true,
    });
  });

  it("resolves a type by the manifest's platformTypes, and folds a backing field by them: the builder asks no language what a platform type is", () => {
    const file = artifact('Sales')
      .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
      .property('P:Sales.Orders.Order.Total', named('T:Acme.Money'))
      .property(
        'P:Sales.Orders.Order.Lines',
        named('T:Acme.Bag`1', prim('string')),
      )
      .field('F:Sales.Orders.Order._lines', named(SYS.list, prim('string')), {
        visibility: 'private',
      })
      .build();
    const built = new SystemModelBuilder({
      namespaces: NamespaceConfig.of({}),
    }).build(
      readMetadata(
        normalizeCode({
          manifest: {
            ...manifestOf([file], 'csharp'),
            platformTypes: [
              { type: 'T:Acme.Money', kind: 'primitive', name: 'decimal' },
              { type: 'T:Acme.Bag`1', kind: 'collection' },
            ],
          },
          files: [file],
        }),
      ),
    );

    expect<unknown>(stateOf(built.model, ORDER)).toEqual([
      ['Total', 'primitive|decimal', '1'],
      ['Lines', 'primitive|string', '*'],
    ]);
  });

  it('takes the reader of a member from an EXPOSES_STATE edge whatever the language: the method is one with the member, so no behavior', () => {
    const file = artifact('Sales')
      .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
      .field('F:Sales.Orders.Order.total', prim('decimal'), privateField)
      .method('M:Sales.Orders.Order#getTotal()', { returns: prim('decimal') })
      .build();
    file.edges.push({
      kind: 'EXPOSES_STATE',
      from: 'T:Sales.Orders.Order',
      to: 'F:Sales.Orders.Order.total',
      through: 'M:Sales.Orders.Order#getTotal()',
    });
    const { model } = buildFiles([file]);

    expect<unknown>(stateOf(model, ORDER)).toEqual([
      ['total', 'primitive|decimal', '1'],
    ]);
    expect<unknown>(model.behaviors).toEqual([]);
  });
});

describe('held members', () => {
  const HANDLER = 'building_block|Sales.Handler';
  const MONEY = 'building_block|Sales.Money';
  const RATE = 'building_block|Sales.Rate';
  const money = () => named('T:Sales.Money');
  const rate = () => named('T:Sales.Rate');
  const pricing = () => named('T:Sales.Pricing');
  const orders = () => named('T:Sales.Orders');
  const privately: MemberOptions = { visibility: 'private' };

  const handler = () =>
    artifact('Sales')
      .type('T:Sales.Pricing', { annotations: [domainService()] })
      .type('T:Sales.Orders', {
        kind: 'interface',
        annotations: [repository()],
      })
      .type('T:Sales.Money', { annotations: [valueObject()] })
      .type('T:Sales.Rate', { annotations: [valueObject()] })
      .type('T:Sales.Handler', {
        annotations: [attr('Logical.ApplicationServiceAttribute')],
      });
  const accesses = (
    from: string,
    to: string,
    how: Partial<Extract<Edge, { kind: 'ACCESSES' }>> = {},
  ): Edge => ({
    kind: 'ACCESSES',
    from,
    to,
    access: 'read',
    site: {
      location: {
        file: 'Sales/Sales.cs',
        startLine: 1,
        startColumn: 1,
        endLine: 1,
        endColumn: 1,
      },
      viaClosure: false,
      languageSpecific: {},
    },
    receiver: 'this',
    ...how,
  });
  const withPrimaryConstructor = (
    file: CodeModelFile,
    captured: string[],
  ): CodeModelFile => ({
    ...file,
    nodes: file.nodes.map((node) =>
      node.kind === 'method' && node.methodKind === 'constructor'
        ? {
            ...node,
            languageSpecific: { 'csharp.primaryConstructor': true },
            signature: {
              ...node.signature,
              parameters: node.signature.parameters.map((parameter) =>
                captured.includes(parameter.name)
                  ? {
                      ...parameter,
                      languageSpecific: { 'csharp.captured': true },
                    }
                  : parameter,
              ),
            },
          }
        : node,
    ),
  });
  const CONSTRUCTOR = 'M:Sales.Handler#.ctor(Sales.Rate,Sales.Money)';
  const constructed = (annotations: Annotation[] = []) =>
    handler()
      .method(CONSTRUCTOR, {
        methodKind: 'constructor',
        parameters: [
          { name: 'rate', type: rate(), annotations },
          { name: 'limit', type: money() },
        ],
      })
      .build();
  const holdsEdges = (file: CodeModelFile | undefined) =>
    file?.edges.filter((edge) => edge.kind === 'HOLDS');
  const manifestOf = (
    files: CodeModelFile[],
    language: Language,
  ): ParseManifest => ({
    schemaVersion: 1,
    generator: { name: 'spec', version: '0' },
    language,
    repository: { name: 'spec', revision: 'none' },
    root: '',
    artifacts: files.map((file) => ({ id: file.artifact.id, file: 'f' })),
    diagnostics: [],
  });

  it('takes a member typed by a block that does the work for nothing, of a block of any kind, without a diagnostic: a field, a property or a captured parameter, in a collection or wrapper of the platform too, and of a block that does the work in a generic type of the code', () => {
    const file = withPrimaryConstructor(
      handler()
        .type('T:Sales.IValidator`1')
        .method('M:Sales.Handler#.ctor(Sales.Pricing,Sales.Orders)', {
          methodKind: 'constructor',
          parameters: [
            { name: 'pricing', type: pricing() },
            { name: 'all', type: named(SYS.enumerable, orders()) },
          ],
        })
        .field('F:Sales.Handler._pricing', pricing(), privately)
        .field('F:Sales.Handler.Shared', pricing(), {
          visibility: 'private',
          modifiers: ['static', 'readonly'],
        })
        .property('P:Sales.Handler.Orders', orders(), {
          visibility: 'protected',
        })
        .field(
          'F:Sales.Handler._next',
          nullable(named('T:Sales.Handler')),
          privately,
        )
        .field(
          'F:Sales.Handler._lazy',
          named('T:System.Lazy`1', orders()),
          privately,
        )
        .field(
          'F:Sales.Handler._validator',
          named('T:Sales.IValidator`1', pricing()),
          privately,
        )
        .property('P:Sales.Orders.Pricing', pricing())
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .method('M:Sales.Order#.ctor(Sales.Pricing)', {
          methodKind: 'constructor',
          parameters: [{ name: 'pricing', type: pricing() }],
        })
        .field('F:Sales.Order._pricing', pricing(), privately)
        .property('P:Sales.Order.Orders', named(SYS.list, orders()))
        .build(),
      ['pricing', 'all'],
    );
    const built = buildFiles([file]);

    expect<unknown>(
      built.model.relations.filter(({ kind }) => kind === 'has_state'),
    ).toEqual([]);
    expect<unknown>(messages(built)).toEqual([]);
  });

  it("resolves the type of a held member through the platform's collections and wrappers, Lazy and Func among them, with its cardinality", () => {
    const { model } = buildFrom([
      handler()
        .field('F:Sales.Handler._one', money(), privately)
        .field('F:Sales.Handler._optional', nullable(money()), privately)
        .field('F:Sales.Handler._many', named(SYS.list, rate()), privately)
        .field('F:Sales.Handler._array', arr(rate()), privately)
        .field(
          'F:Sales.Handler._lazy',
          named('T:System.Lazy`1', money()),
          privately,
        )
        .field(
          'F:Sales.Handler._factory',
          nullable(named('T:System.Func`1', rate())),
          privately,
        )
        .field(
          'F:Sales.Handler._later',
          named(SYS.taskOf, named(SYS.list, money())),
          privately,
        ),
    ]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([
      ['_later', MONEY, '*'],
      ['_lazy', MONEY, '1'],
      ['_one', MONEY, '1'],
      ['_optional', MONEY, '0..1'],
      ['_array', RATE, '*'],
      ['_factory', RATE, '0..1'],
      ['_many', RATE, '*'],
    ]);
  });

  it('lets the target decide, whatever the kind of the holder and the visibility of the member: a data block or a primitive is state, a block that does the work or no block nothing, without a diagnostic', () => {
    const built = buildFrom([
      handler()
        .stub('T:System.ILogger')
        .field('F:Sales.Handler._money', named('T:Sales.Money'), privately)
        .field('F:Sales.Handler._count', prim('int'), privately)
        .field('F:Sales.Handler._logger', named('T:System.ILogger'), privately)
        .field('F:Sales.Handler._pricing', pricing(), privately)
        .field(
          'F:Sales.Handler._counts',
          named(SYS.dictionary, prim('string'), prim('int')),
          privately,
        )
        .field(
          'F:Sales.Handler._amounts',
          named(SYS.dictionary, prim('string'), named('T:Sales.Money')),
          privately,
        )
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .field('F:Sales.Order._pricing', pricing(), privately)
        .property('P:Sales.Order.Orders', orders())
        .property('P:Sales.Order.Total', named('T:Sales.Money')),
    ]);

    expect<unknown>(stateOf(built.model, HANDLER)).toEqual([
      ['_money', 'building_block|Sales.Money', '1'],
      ['_count', 'primitive|integer', '1'],
    ]);
    expect<unknown>(stateOf(built.model, 'building_block|Sales.Order')).toEqual(
      [['Total', 'building_block|Sales.Money', '1']],
    );
    expect<unknown>(messages(built)).toEqual([]);
  });

  it('looks for state through no generic type of the code: one that names a block is no state, and a data block is told so', () => {
    const built = buildFrom([
      handler()
        .type('T:Sales.Versioned`1')
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .property(
          'P:Sales.Order.Total',
          named('T:Sales.Versioned`1', named('T:Sales.Money')),
        )
        .property(
          'P:Sales.Order.Pricing',
          named('T:Sales.Versioned`1', pricing()),
        ),
    ]);

    expect<unknown>(stateOf(built.model, 'building_block|Sales.Order')).toEqual(
      [],
    );
    expect<unknown>(
      built.diagnostics.map(({ level, message }) => [level, message]),
    ).toEqual([
      [
        'debug',
        'P:Sales.Order.Total: its type has no word in the system model; left out',
      ],
      [
        'debug',
        'P:Sales.Order.Pricing: its type has no word in the system model; left out',
      ],
    ]);
  });

  it('takes a member typed by a delegate for no state, whatever annotation the delegate carries', () => {
    const { model } = buildFrom([
      handler()
        .type('T:Sales.Amount', { annotations: [valueObject()], delegate: {} })
        .field(
          'F:Sales.Handler._amount',
          nullable(named('T:Sales.Amount')),
          privately,
        ),
    ]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([]);
  });

  it('takes the property of an interface, and an abstract one, for state', () => {
    const { model } = buildFrom([
      handler()
        .property('P:Sales.Orders.Limit', money())
        .property('P:Sales.Handler.Rate', rate(), {
          visibility: 'protected',
          modifiers: ['abstract'],
        }),
    ]);

    expect<unknown>(stateOf(model, 'building_block|Sales.Orders')).toEqual([
      ['Limit', MONEY, '1'],
    ]);
    expect<unknown>(stateOf(model, HANDLER)).toEqual([['Rate', RATE, '1']]);
  });

  it('reads a collection of collections as one, and says so once for a member', () => {
    const nested = () => named(SYS.list, arr(money()));
    const built = buildFrom([
      handler()
        .field('F:Sales.Handler._groups', nested(), privately)
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .property('P:Sales.Order.Groups', nested()),
    ]);

    expect<unknown>(stateOf(built.model, HANDLER)).toEqual([
      ['_groups', MONEY, '*'],
    ]);
    expect<unknown>(messages(built)).toEqual([
      'F:Sales.Handler._groups: a collection of collections is read as one collection of building_block|Sales.Money',
      'P:Sales.Order.Groups: a collection of collections is read as one collection of building_block|Sales.Money',
    ]);
  });

  it('takes no generated member, constant, enum member, event or indexer for state, and no member of a base type', () => {
    const { model } = buildFrom([
      handler()
        .field('F:Sales.Handler.<Limit>k__BackingField', money(), {
          visibility: 'private',
          origin: 'generated',
        })
        .field('F:Sales.Handler.Default', rate(), { constantValue: 'null' })
        .field('F:Sales.Handler.Member', rate(), { enumMember: true })
        .property('P:Sales.Handler.Changed', rate(), {
          accessors: ['add', 'remove'],
        })
        .property('P:Sales.Handler.Item', rate(), { indexer: true })
        .type('T:Sales.Derived', {
          annotations: [domainService()],
          extends: [named('T:Sales.Handler')],
        })
        .field('F:Sales.Handler._rate', rate(), privately),
    ]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([['_rate', RATE, '1']]);
    expect<unknown>(stateOf(model, 'building_block|Sales.Derived')).toEqual([]);
  });

  it('takes a primary-constructor parameter for state only when it is captured, named as the parameter', () => {
    const { model } = buildFiles([
      withPrimaryConstructor(constructed(), ['limit']),
    ]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([['limit', MONEY, '1']]);
  });

  it('takes a captured parameter typed by a collection for many of its type', () => {
    const file = withPrimaryConstructor(
      handler()
        .method('M:Sales.Handler#.ctor(Sales.Rate[])', {
          methodKind: 'constructor',
          parameters: [
            { name: 'all', type: named(SYS.enumerable, rate()) },
            { name: 'maybe', type: nullable(money()) },
          ],
        })
        .build(),
      ['all', 'maybe'],
    );

    expect<unknown>(stateOf(buildFiles([file]).model, HANDLER)).toEqual([
      ['maybe', MONEY, '0..1'],
      ['all', RATE, '*'],
    ]);
  });

  it('takes a captured parameter typed by a data block or a primitive for state, named as the parameter, of a block that does the work and of a data block alike, and says of the data block one whose type has no word', () => {
    const constructor = () => ({
      methodKind: 'constructor' as const,
      parameters: [
        { name: 'limit', type: named('T:Sales.Money') },
        { name: 'retries', type: nullable(prim('int')) },
        { name: 'clock', type: named('T:Sales.Clock') },
        { name: 'unused', type: prim('int') },
        { name: 'pricing', type: pricing() },
      ],
    });
    const file = withPrimaryConstructor(
      handler()
        .stub('T:Sales.Clock')
        .method('M:Sales.Handler#.ctor()', constructor())
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .method('M:Sales.Order#.ctor()', constructor())
        .build(),
      ['limit', 'retries', 'clock', 'pricing'],
    );
    const built = buildFiles([file]);

    for (const holder of [HANDLER, 'building_block|Sales.Order']) {
      expect<unknown>([holder, stateOf(built.model, holder)]).toEqual([
        holder,
        [
          ['limit', 'building_block|Sales.Money', '1'],
          ['retries', 'primitive|integer', '0..1'],
        ],
      ]);
    }
    expect<unknown>(
      built.diagnostics.map(({ level, message }) => [level, message]),
    ).toEqual([
      [
        'debug',
        'M:Sales.Order#.ctor(): parameter clock has no word in the system model; left out',
      ],
    ]);
  });

  it('says the state of a block that does the work is no source of truth by the same mark, on the member or on the type', () => {
    const { model } = buildFrom([
      handler()
        .field('F:Sales.Handler._own', prim('int'), privately)
        .field('F:Sales.Handler._copied', prim('int'), {
          ...privately,
          annotations: [notSourceOfTruth()],
        })
        .type('T:Sales.Cache', {
          annotations: [notSourceOfTruth(), repository()],
        })
        .field(
          'F:Sales.Cache._entries',
          named(SYS.list, named('T:Sales.Money')),
          privately,
        ),
    ]);
    const sourceOfTruth = (block: string) =>
      model.relations.flatMap((relation) =>
        relation.kind === 'has_state' && relation.from === block
          ? [[relation.name, relation.cardinality, relation.sourceOfTruth]]
          : [],
      );

    expect<unknown>(sourceOfTruth(HANDLER)).toEqual([
      ['_copied', '1', false],
      ['_own', '1', true],
    ]);
    expect<unknown>(sourceOfTruth('building_block|Sales.Cache')).toEqual([
      ['_entries', '*', false],
    ]);
  });

  it('takes no excluded member for state of a block that does the work, nor an excluded captured parameter', () => {
    const file = withPrimaryConstructor(
      handler()
        .method('M:Sales.Handler#.ctor()', {
          methodKind: 'constructor',
          parameters: [
            {
              name: 'limit',
              type: prim('int'),
              annotations: [excludeFromScan()],
            },
            { name: 'kept', type: prim('int') },
          ],
        })
        .field('F:Sales.Handler._hidden', prim('int'), {
          ...privately,
          annotations: [excludeFromScan()],
        })
        .build(),
      ['limit', 'kept'],
    );

    expect<unknown>(stateOf(buildFiles([file]).model, HANDLER)).toEqual([
      ['kept', 'primitive|integer', '1'],
    ]);
  });

  it('takes no parameter of a constructor that is not a primary one, captured or not', () => {
    const file = withPrimaryConstructor(constructed(), ['limit']);
    const plain: CodeModelFile = {
      ...file,
      nodes: file.nodes.map((node) =>
        node.kind === 'method' ? { ...node, languageSpecific: {} } : node,
      ),
    };

    expect<unknown>(stateOf(buildFiles([plain]).model, HANDLER)).toEqual([]);
  });

  it('counts a parameter that is captured and also initializes a field twice: the compiler keeps both', () => {
    const file = withPrimaryConstructor(
      handler()
        .method(CONSTRUCTOR, {
          methodKind: 'constructor',
          parameters: [
            { name: 'rate', type: rate() },
            { name: 'limit', type: money() },
          ],
        })
        .field('F:Sales.Handler._copy', rate(), privately)
        .build(),
      ['rate'],
    );

    expect<unknown>(stateOf(buildFiles([file]).model, HANDLER)).toEqual([
      ['_copy', RATE, '1'],
      ['rate', RATE, '1'],
    ]);
  });

  it('counts a property and its backing field once, through the property: a field of its name, or one of its type it accesses', () => {
    const file = handler()
      .field('F:Sales.Handler._limit', money(), privately)
      .property('P:Sales.Handler.Limit', money())
      .field('F:Sales.Handler._inner', rate(), privately)
      .property('P:Sales.Handler.Rate', nullable(rate()))
      .field('F:Sales.Handler._others', named(SYS.list, rate()), privately)
      .property('P:Sales.Handler.Count', prim('int'))
      .field('F:Sales.Handler.Default', rate(), {
        visibility: 'private',
        modifiers: ['static'],
      })
      .property('P:Sales.Handler.Current', rate())
      .build();
    file.edges.push(
      accesses('P:Sales.Handler.Rate', 'F:Sales.Handler._inner'),
      accesses('P:Sales.Handler.Count', 'F:Sales.Handler._others'),
      accesses('P:Sales.Handler.Current', 'F:Sales.Handler.Default'),
    );
    const { model } = buildFiles([file]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([
      ['Limit', MONEY, '1'],
      ['Current', RATE, '1'],
      ['Default', RATE, '1'],
      ['Rate', RATE, '0..1'],
      ['_others', RATE, '*'],
      ['Count', 'primitive|integer', '1'],
    ]);
  });

  it('counts a property and the field of its name and type once, static or not, and both when their types differ', () => {
    const { model } = buildFrom([
      handler()
        .field('F:Sales.Handler._shared', rate(), {
          visibility: 'private',
          modifiers: ['static'],
        })
        .property('P:Sales.Handler.Shared', rate())
        .field('F:Sales.Handler._current', money(), privately)
        .property('P:Sales.Handler.Current', money(), {
          modifiers: ['static'],
        })
        .field('F:Sales.Handler._gate', rate(), privately)
        .property('P:Sales.Handler.Gate', money()),
    ]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([
      ['Current', MONEY, '1'],
      ['Gate', MONEY, '1'],
      ['Shared', RATE, '1'],
      ['_gate', RATE, '1'],
    ]);
  });

  it('counts a property and the field of its name once when the two hold one type in different collections or wrappers of the platform', () => {
    const { model } = buildFrom([
      handler()
        .field('F:Sales.Handler._all', named(SYS.list, rate()), privately)
        .property('P:Sales.Handler.All', named(SYS.enumerable, rate()))
        .field('F:Sales.Handler._amounts', arr(money()), privately)
        .property('P:Sales.Handler.Amounts', named(SYS.list, money()))
        .field('F:Sales.Handler._one', money(), privately)
        .property('P:Sales.Handler.One', prim('int')),
    ]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([
      ['Amounts', MONEY, '*'],
      ['_one', MONEY, '1'],
      ['All', RATE, '*'],
      ['One', 'primitive|integer', '1'],
    ]);
  });

  it('folds no collection field into a scalar property, by name or by read, nor a scalar field into a collection property', () => {
    const money = () => named('T:Sales.Money');
    const file = handler()
      .field('F:Sales.Handler._lines', named(SYS.list, money()), privately)
      .property('P:Sales.Handler.Last', money())
      .field('F:Sales.Handler._first', money(), privately)
      .property('P:Sales.Handler.Firsts', named(SYS.list, money()))
      .field('F:Sales.Handler._line', named(SYS.list, money()), privately)
      .property('P:Sales.Handler.Line', money())
      .field('F:Sales.Handler._item', money(), privately)
      .property('P:Sales.Handler.Item', named(SYS.enumerable, money()))
      .field('F:Sales.Handler._amounts', arr(prim('decimal')), privately)
      .property('P:Sales.Handler.Amounts', prim('decimal'))
      .field(
        'F:Sales.Handler._lazy',
        named('T:System.Lazy`1', money()),
        privately,
      )
      .property('P:Sales.Handler.Lazy', money())
      .build();
    file.edges.push(
      accesses('P:Sales.Handler.Last', 'F:Sales.Handler._lines'),
      accesses('P:Sales.Handler.Firsts', 'F:Sales.Handler._first'),
    );

    expect<unknown>(stateOf(buildFiles([file]).model, HANDLER)).toEqual([
      ['Firsts', 'building_block|Sales.Money', '*'],
      ['Item', 'building_block|Sales.Money', '*'],
      ['Last', 'building_block|Sales.Money', '1'],
      ['Lazy', 'building_block|Sales.Money', '1'],
      ['Line', 'building_block|Sales.Money', '1'],
      ['_first', 'building_block|Sales.Money', '1'],
      ['_item', 'building_block|Sales.Money', '1'],
      ['_line', 'building_block|Sales.Money', '*'],
      ['_lines', 'building_block|Sales.Money', '*'],
      ['Amounts', 'primitive|decimal', '1'],
      ['_amounts', 'primitive|decimal', '*'],
    ]);
  });

  it('counts a property and the captured parameter of its name and type once, named after the property, and both when their types differ', () => {
    const file = withPrimaryConstructor(
      handler()
        .method(CONSTRUCTOR, {
          methodKind: 'constructor',
          parameters: [
            { name: 'rate', type: rate() },
            { name: 'limit', type: money() },
          ],
        })
        .property('P:Sales.Handler.Rate', nullable(rate()))
        .property('P:Sales.Handler.Limit', rate())
        .build(),
      ['rate', 'limit'],
    );

    expect<unknown>(stateOf(buildFiles([file]).model, HANDLER)).toEqual([
      ['limit', MONEY, '1'],
      ['Limit', RATE, '1'],
      ['Rate', RATE, '0..1'],
    ]);
  });

  it('folds a field into no property that keeps no value: a generated one, an event or an indexer', () => {
    const { model } = buildFrom([
      handler()
        .field('F:Sales.Handler._limit', money(), privately)
        .property('P:Sales.Handler.Limit', money(), { origin: 'generated' })
        .field('F:Sales.Handler._changed', rate(), privately)
        .property('P:Sales.Handler.Changed', rate(), {
          accessors: ['add', 'remove'],
        })
        .field('F:Sales.Handler._item', rate(), privately)
        .property('P:Sales.Handler.Item', rate(), { indexer: true }),
    ]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([
      ['_limit', MONEY, '1'],
      ['_changed', RATE, '1'],
      ['_item', RATE, '1'],
    ]);
  });

  it('folds a field into the property that reads it off its own object or type only: not one it writes, nor the field of another object', () => {
    const file = handler()
      .field('F:Sales.Handler._written', rate(), privately)
      .property('P:Sales.Handler.Writer', rate())
      .field('F:Sales.Handler._ofAnother', money(), privately)
      .property('P:Sales.Handler.Reader', money())
      .field('F:Sales.Handler.Fallback', rate(), {
        visibility: 'private',
        modifiers: ['static'],
      })
      .property('P:Sales.Handler.Default', rate(), {
        modifiers: ['static'],
      })
      .field('F:Sales.Handler._both', money(), privately)
      .property('P:Sales.Handler.Touched', money())
      .build();
    file.edges.push(
      accesses('P:Sales.Handler.Writer', 'F:Sales.Handler._written', {
        access: 'write',
      }),
      accesses('P:Sales.Handler.Reader', 'F:Sales.Handler._ofAnother', {
        receiver: 'parameter',
      }),
      accesses('P:Sales.Handler.Default', 'F:Sales.Handler.Fallback', {
        receiver: 'type',
      }),
      accesses('P:Sales.Handler.Touched', 'F:Sales.Handler._both', {
        access: 'readWrite',
      }),
    );

    expect<unknown>(stateOf(buildFiles([file]).model, HANDLER)).toEqual([
      ['Reader', MONEY, '1'],
      ['Touched', MONEY, '1'],
      ['_ofAnother', MONEY, '1'],
      ['Default', RATE, '1'],
      ['Writer', RATE, '1'],
      ['_written', RATE, '1'],
    ]);
  });

  it('folds every field of its type that a property reads, although the property may keep a value of its own', () => {
    const file = handler()
      .field('F:Sales.Handler._primary', rate(), privately)
      .field('F:Sales.Handler._fallback', rate(), privately)
      .property('P:Sales.Handler.Current', rate())
      .build();
    file.edges.push(
      accesses('P:Sales.Handler.Current', 'F:Sales.Handler._primary'),
      accesses('P:Sales.Handler.Current', 'F:Sales.Handler._fallback'),
    );

    expect<unknown>(stateOf(buildFiles([file]).model, HANDLER)).toEqual([
      ['Current', RATE, '1'],
    ]);
  });

  it('drops a field with the excluded property it is folded into', () => {
    const { model } = buildFrom([
      handler()
        .field('F:Sales.Handler._limit', money(), privately)
        .property('P:Sales.Handler.Limit', money(), {
          annotations: [excludeFromScan()],
        })
        .field('F:Sales.Handler._rate', rate(), privately),
    ]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([['_rate', RATE, '1']]);
  });

  it('takes the first in the code of two members of one name', () => {
    const file = withPrimaryConstructor(constructed(), []);
    const { model } = buildFiles([
      {
        ...handler()
          .field('F:Sales.Handler.limit', rate(), {
            visibility: 'private',
            line: 20,
          })
          .method(CONSTRUCTOR, {
            methodKind: 'constructor',
            parameters: [
              { name: 'rate', type: rate() },
              { name: 'limit', type: money() },
            ],
          })
          .build(),
        edges: [
          ...file.edges,
          {
            kind: 'CONTAINS',
            from: 'T:Sales.Handler',
            to: 'F:Sales.Handler.limit',
          },
          {
            kind: 'HOLDS',
            from: 'T:Sales.Handler',
            to: 'F:Sales.Handler.limit',
            parameter: null,
          },
          {
            kind: 'HOLDS',
            from: 'T:Sales.Handler',
            to: CONSTRUCTOR,
            parameter: 'limit',
          },
        ],
      },
    ]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([['limit', MONEY, '1']]);
  });

  it('folds a field into the property of its type that reads it of a data block as of a block that does the work: one member, one relation', () => {
    const file = sales()
      .field('F:Sales.Orders.Order.Net', prim('decimal'))
      .property('P:Sales.Orders.Order.Total', prim('decimal'))
      .build();
    file.edges.push(
      accesses('P:Sales.Orders.Order.Total', 'F:Sales.Orders.Order.Net'),
    );

    expect<unknown>(stateOf(buildFiles([file]).model, ORDER)).toEqual([
      ['Total', 'primitive|decimal', '1'],
    ]);
  });

  it('takes no excluded field, property or captured parameter for state, none typed by an excluded block, and none of an excluded holder', () => {
    const file = withPrimaryConstructor(constructed([excludeFromScan()]), [
      'rate',
      'limit',
    ]);
    const members = handler()
      .field('F:Sales.Handler._hidden', rate(), {
        visibility: 'private',
        annotations: [excludeFromScan()],
      })
      .property('P:Sales.Handler.Hidden', rate(), {
        annotations: [excludeFromScan()],
      })
      .type('T:Sales.Secret', {
        annotations: [excludeFromScan(), valueObject()],
      })
      .field('F:Sales.Secret._rate', rate(), privately)
      .field('F:Sales.Handler._secret', named('T:Sales.Secret'), privately)
      .field('F:Sales.Handler._kept', rate(), privately);

    expect<unknown>(stateOf(buildFiles([file]).model, HANDLER)).toEqual([
      ['limit', MONEY, '1'],
    ]);
    expect<unknown>(
      buildFrom([members]).model.relations.filter(
        ({ kind }) => kind === 'has_state',
      ),
    ).toEqual([
      {
        kind: 'has_state',
        from: HANDLER,
        to: RATE,
        name: '_kept',
        cardinality: '1',
        sourceOfTruth: true,
      },
    ]);
  });

  it('the normalizer writes what a type holds as HOLDS edges after the edges the parser wrote, and no other edge in C#: its fields, its properties and its captured parameters, a backing field folded', () => {
    const file = withPrimaryConstructor(
      handler()
        .method(CONSTRUCTOR, {
          methodKind: 'constructor',
          parameters: [
            { name: 'rate', type: rate() },
            { name: 'limit', type: money() },
          ],
        })
        .field('F:Sales.Handler._limit', money(), privately)
        .property('P:Sales.Handler.Limit', money())
        .field('F:Sales.Handler._count', prim('int'), privately)
        .build(),
      ['rate'],
    );
    const normalized = normalizeCode({
      manifest: manifestOf([file], 'csharp'),
      files: [file],
    });
    const edges = normalized.files[0]?.edges ?? [];

    expect<unknown>(edges.slice(0, file.edges.length)).toEqual(file.edges);
    expect<unknown>(edges.slice(file.edges.length)).toEqual([
      {
        kind: 'HOLDS',
        from: 'T:Sales.Handler',
        to: 'F:Sales.Handler._count',
        parameter: null,
      },
      {
        kind: 'HOLDS',
        from: 'T:Sales.Handler',
        to: 'P:Sales.Handler.Limit',
        parameter: null,
      },
      {
        kind: 'HOLDS',
        from: 'T:Sales.Handler',
        to: CONSTRUCTOR,
        parameter: 'rate',
      },
    ]);
    expect<unknown>(normalized.files[0]?.nodes[0]).toBe(file.nodes[0]);
    expect<unknown>(CodeModelFile.safeParse(normalized.files[0]).success).toBe(
      true,
    );
  });

  it('the normalizer writes no HOLDS edge twice: normalizing twice changes nothing, and an edge a parser wrote is kept as the only one', () => {
    const file = handler().field('F:Sales.Handler._rate', rate()).build();
    const once = normalizeCode({
      manifest: manifestOf([file], 'csharp'),
      files: [file],
    });
    expect<unknown>(holdsEdges(once.files[0])).toHaveLength(1);
    expect<unknown>(normalizeCode(once).files[0]).toBe(once.files[0]);

    const written: Edge = {
      kind: 'HOLDS',
      from: 'T:Sales.Handler',
      to: 'F:Sales.Handler._rate',
      parameter: null,
    };
    const byParser = handler()
      .field('F:Sales.Handler._rate', rate(), privately)
      .build();
    byParser.edges.push(written);
    const normalized = normalizeCode({
      manifest: manifestOf([byParser], 'csharp'),
      files: [byParser],
    });

    expect<unknown>(holdsEdges(normalized.files[0])).toEqual([written]);
  });

  it('the normalizer writes no HOLDS edge for a language without idioms', () => {
    const file = handler().field('F:Sales.Handler._rate', rate()).build();
    const parsed = {
      manifest: manifestOf([file], 'typescript'),
      files: [file],
    };

    expect<unknown>(normalizeCode(parsed)).toBe(parsed);
    expect<unknown>(holdsEdges(parsed.files[0])).toEqual([]);
  });

  it('takes state from a HOLDS edge whatever wrote it: the builder asks no language what a type holds, and skips an edge that names no member', () => {
    const file = withPrimaryConstructor(constructed(), []);
    file.edges.push(
      {
        kind: 'HOLDS',
        from: 'T:Sales.Handler',
        to: CONSTRUCTOR,
        parameter: 'limit',
      },
      {
        kind: 'HOLDS',
        from: 'T:Sales.Handler',
        to: CONSTRUCTOR,
        parameter: 'missing',
      },
      {
        kind: 'HOLDS',
        from: 'T:Sales.Handler',
        to: 'T:Sales.Rate',
        parameter: null,
      },
    );
    const { model } = buildFiles([file]);

    expect<unknown>(stateOf(model, HANDLER)).toEqual([['limit', MONEY, '1']]);
  });
});

describe('6. modules', () => {
  it('R6.1 maps a namespace through .noesis/settings.json: skipped parts wherever they occur', () => {
    const { model } = buildFrom(
      [
        artifact('Sales')
          .type('T:MyCompany.Sales.Orders.Order', {
            annotations: [aggregate()],
          })
          .type('T:Shared.MyCompany.Pricing.Quote', {
            annotations: [valueObject()],
          }),
      ],
      { namespacePartsToSkip: ['MyCompany'] },
    );
    expect<unknown>(ids(model.modules)).toEqual([
      'module|Sales',
      'module|Sales.Orders',
      'module|Shared',
      'module|Shared.Pricing',
    ]);
  });

  it('R6.1 drops a block whose namespace is skipped to nothing, with a diagnostic', () => {
    const built = buildFrom(
      [
        artifact('Sales').type('T:MyCompany.Order', {
          annotations: [aggregate()],
        }),
      ],
      { namespacePartsToSkip: ['MyCompany'] },
    );
    expect<unknown>(built.model.buildingBlocks).toEqual([]);
    expect<unknown>(messages(built, 'info')).toEqual([
      expect.stringContaining('maps to no module'),
    ]);
  });

  it("R6.2 makes a module per prefix of a block's module path and none for an empty namespace", () => {
    const { model } = buildFrom([
      artifact('Sales')
        .namespace('Sales.Empty.Deep')
        .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
        .type('T:Sales.Orders.Draft.Helper'),
    ]);
    expect<unknown>(ids(model.modules)).toEqual([
      'module|Sales',
      'module|Sales.Orders',
    ]);
    expect<unknown>(containedBy(model, 'module|Sales')).toEqual([
      'module|Sales.Orders',
    ]);
    expect<unknown>(containedBy(model, 'module|Sales.Orders')).toEqual([ORDER]);
  });

  it('R6.3 names a module by the last segment of its path', () => {
    const { model } = buildFrom([
      artifact('Sales').type('T:Sales.Orders.Order', {
        annotations: [aggregate()],
      }),
    ]);
    expect<unknown>(model.modules.map((m) => m.name)).toEqual([
      'Sales',
      'Orders',
    ]);
  });

  it('R6.1 puts the blocks of a namespace two artifacts declare into one module', () => {
    const { model } = buildFrom([
      artifact('Sales').type('T:Sales.Orders.Order', {
        annotations: [aggregate()],
      }),
      artifact('Billing').type('T:Sales.Orders.Invoice', {
        annotations: [aggregate()],
      }),
    ]);
    expect<unknown>(ids(model.modules)).toEqual([
      'module|Sales',
      'module|Sales.Orders',
    ]);
    expect<unknown>(
      model.relations
        .filter((r) => r.kind === 'module_contains_block')
        .map((r) => [r.from, r.to]),
    ).toEqual([
      ['module|Sales.Orders', 'building_block|Sales.Orders.Invoice'],
      ['module|Sales.Orders', ORDER],
    ]);
  });

  it('R6.4 makes one module of a namespace several artifacts declare, sourced at the first declaring it in scan order; else at a directory above its descendant', () => {
    const technical = artifact('Technical').namespace(
      'Sales.Orders',
      'Technical/T.cs',
    );
    const sales = artifact('Sales', { dependsOn: ['A:Technical'] }).type(
      'T:MyCompany.Sales.Orders.Deep.Order',
      { annotations: [aggregate()], file: 'Sales/Orders/Deep/Order.cs' },
    );
    const { model } = buildFrom([technical, sales], {
      namespacePartsToSkip: ['MyCompany'],
    });
    expect<unknown>(model.modules.map((m) => [m.id, m.source])).toEqual([
      ['module|Sales', { path: 'Technical/T.cs', startLine: 1, endLine: 1 }],
      [
        'module|Sales.Orders',
        { path: 'Technical/T.cs', startLine: 2, endLine: 2 },
      ],
      [
        'module|Sales.Orders.Deep',
        { path: 'Sales/Orders/Deep/Order.cs', startLine: 4, endLine: 4 },
      ],
    ]);
    const { model: skipped } = buildFrom(
      [
        artifact('Sales').type('T:Sales.Skip.Orders.Order', {
          annotations: [aggregate()],
          file: 'Sales/Orders/Order.cs',
        }),
      ],
      { namespacePartsToSkip: ['Sales.Skip'] },
    );
    expect<unknown>(skipped.modules.map((m) => [m.id, m.source])).toEqual([
      [
        'module|Orders',
        { path: 'Sales/Orders/Order.cs', startLine: 3, endLine: 3 },
      ],
    ]);
    const file = artifact('Sales')
      .type('T:Sales.Orders.Order', {
        annotations: [aggregate()],
        file: 'src/Sales/Orders/Order.cs',
      })
      .build();
    for (const node of file.nodes) {
      if (node.kind === 'namespace') node.locations.length = 0;
    }
    expect<unknown>(
      buildFiles([file]).model.modules.map((m) => [m.id, m.source]),
    ).toEqual([
      ['module|Sales', { path: 'src/Sales', startLine: null, endLine: null }],
      [
        'module|Sales.Orders',
        { path: 'src/Sales/Orders', startLine: null, endLine: null },
      ],
    ]);
  });

  it('R6.5 gives a module no definition', () => {
    const { model } = buildFrom([
      artifact('Sales').type('T:Sales.Order', { annotations: [aggregate()] }),
    ]);
    expect<unknown>(model.modules[0]).toMatchObject({
      definition: null,
    });
  });
});

function resolved(
  type: TypeRef,
  extend: (builder: ArtifactBuilder) => ArtifactBuilder = (b) => b,
): { to: string; cardinality: string } | undefined {
  const builder = extend(
    artifact('Sales').type('T:Sales.Order', { annotations: [aggregate()] }),
  ).property('P:Sales.Order.Probe', type);
  const { model } = buildFrom([builder]);
  const probe = stateOf(model, 'building_block|Sales.Order').find(
    ([name]) => name === 'Probe',
  );
  return probe === undefined
    ? undefined
    : { to: probe[1], cardinality: probe[2] };
}

describe('7. resolving a type reference', () => {
  it('R7.1 looks through Task<T> and ValueTask<T>, makes Nullable<T> 0..1, and gives Task, void and dynamic nothing', () => {
    expect<unknown>(resolved(named(SYS.taskOf, prim('int')))).toEqual({
      to: 'primitive|integer',
      cardinality: '1',
    });
    expect<unknown>(
      resolved(named(SYS.valueTaskOf, named('T:Sales.Order'))),
    ).toEqual({
      to: 'building_block|Sales.Order',
      cardinality: '1',
    });
    expect<unknown>(resolved(named(SYS.nullableOf, named(SYS.guid)))).toEqual({
      to: 'primitive|uuid',
      cardinality: '0..1',
    });
    expect<unknown>(resolved(named(SYS.task))).toBeUndefined();
    expect<unknown>(resolved({ kind: 'dynamic' })).toBeUndefined();
  });

  it('R7.2 maps the primitives by keyword and by platform type id; object is nothing', () => {
    expect<unknown>(resolved(prim('bool'))?.to).toBe('primitive|boolean');
    expect<unknown>(resolved(prim('long'))?.to).toBe('primitive|integer');
    expect<unknown>(resolved(prim('double'))?.to).toBe('primitive|decimal');
    expect<unknown>(resolved(prim('char'))?.to).toBe('primitive|string');
    expect<unknown>(resolved(prim('object'))).toBeUndefined();
    expect<unknown>(resolved(named(SYS.guid))?.to).toBe('primitive|uuid');
    expect<unknown>(resolved(named(SYS.dateTime))?.to).toBe(
      'primitive|datetime',
    );
    expect<unknown>(resolved(named('T:System.DateOnly'))?.to).toBe(
      'primitive|date',
    );
    expect<unknown>(resolved(named('T:NodaTime.Period'))?.to).toBe(
      'primitive|duration',
    );
    expect<unknown>(resolved(nullable(prim('string')))).toEqual({
      to: 'primitive|string',
      cardinality: '0..1',
    });
  });

  it("R7.3 makes arrays and the collection types '*' of their element, nullable or not; a collection of collections '*' of the innermost element, with a diagnostic; a dictionary is nothing, with a diagnostic", () => {
    expect<unknown>(resolved(arr(prim('int')))).toEqual({
      to: 'primitive|integer',
      cardinality: '*',
    });
    expect<unknown>(resolved(named(SYS.list, named('T:Sales.Order')))).toEqual({
      to: 'building_block|Sales.Order',
      cardinality: '*',
    });
    expect<unknown>(
      resolved(nullable(named(SYS.list, nullable(prim('string'))))),
    ).toEqual({ to: 'primitive|string', cardinality: '*' });
    expect<unknown>(
      resolved(named(SYS.list, named(SYS.cancellation))),
    ).toBeUndefined();
    const nested = buildFrom([
      artifact('Sales')
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .property(
          'P:Sales.Order.Grid',
          named(SYS.enumerable, arr(prim('string'))),
        ),
    ]);
    expect<unknown>(
      stateOf(nested.model, 'building_block|Sales.Order'),
    ).toEqual([['Grid', 'primitive|string', '*']]);
    expect<unknown>(messages(nested, 'info')).toEqual([
      'P:Sales.Order.Grid: a collection of collections is read as one collection of primitive|string',
    ]);
    const built = buildFrom([
      artifact('Sales')
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .property(
          'P:Sales.Order.Tags',
          named(SYS.dictionary, prim('string'), prim('int')),
        ),
    ]);
    expect<unknown>(stateOf(built.model, 'building_block|Sales.Order')).toEqual(
      [],
    );
    expect<unknown>(messages(built, 'debug')).toEqual([
      expect.stringMatching(/^P:Sales\.Order\.Tags: .*key-value pairs/),
    ]);
  });

  it('R7.4 resolves a block by its type id, type arguments ignored, across artifacts', () => {
    const shared = artifact('Shared').type('T:Shared.IVersioned`1', {
      kind: 'interface',
      annotations: [entity()],
    });
    const sales = artifact('Sales', { dependsOn: ['A:Shared'] })
      .type('T:Sales.Order', { annotations: [aggregate()] })
      .property(
        'P:Sales.Order.Previous',
        named('T:Shared.IVersioned`1', named('T:Sales.Order')),
      );
    const { model } = buildFrom([shared, sales]);
    expect<unknown>(stateOf(model, 'building_block|Sales.Order')[0]).toEqual([
      'Previous',
      'building_block|Shared.IVersioned',
      '1',
    ]);
  });

  it('R7.5 resolves a type parameter through its one resolving constraint; two, none or a cycle give nothing', () => {
    const constrained = (constraints: TypeRef[]) =>
      resolved(tparam('T:Sales.Order+Box`1'), (b) =>
        b.type('T:Sales.Order+Box`1', {
          typeParameters: [typeParameter('T', 0, constraints)],
        }),
      );
    expect<unknown>(constrained([named('T:Sales.Order')])?.to).toBe(
      'building_block|Sales.Order',
    );
    expect<unknown>(
      constrained([named('T:System.IDisposable'), named('T:Sales.Order')])?.to,
    ).toBe('building_block|Sales.Order');
    expect<unknown>(
      constrained([named('T:Sales.Order'), named(SYS.guid)]),
    ).toBeUndefined();
    expect<unknown>(constrained([])).toBeUndefined();
    expect<unknown>(
      constrained([
        named('T:System.IComparable`1', tparam('T:Sales.Order+Box`1')),
      ]),
    ).toBeUndefined();
  });

  it('R7.5 says why a type parameter resolved to nothing when its constraint can', () => {
    const built = buildFrom([
      artifact('Sales')
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .type('T:Sales.Order+Box`1', {
          typeParameters: [
            typeParameter('T', 0, [
              named(SYS.dictionary, prim('string'), prim('int')),
            ]),
          ],
        })
        .property('P:Sales.Order.Probe', tparam('T:Sales.Order+Box`1')),
    ]);
    expect<unknown>(messages(built, 'debug')).toEqual([
      expect.stringMatching(/^P:Sales\.Order\.Probe: .*key-value pairs/),
    ]);
  });

  it('R7.6 looks through an unmapped generic with exactly one resolving argument for an input and an output, not for a member', () => {
    const returned = (type: TypeRef) => {
      const { model } = buildFrom([
        artifact('Sales')
          .type('T:Sales.Order', { annotations: [aggregate()] })
          .method('M:Sales.Order#Probe()', { returns: type }),
      ]);
      return outputOf(model, 'behavior|Sales.Order.Probe');
    };

    expect<unknown>(
      returned(named('T:Sales.Result`1', named('T:Sales.Order'))),
    ).toEqual([['building_block|Sales.Order', '1']]);
    expect<unknown>(
      returned(named(SYS.func, prim('decimal'), prim('decimal'))),
    ).toEqual([]);
    expect<unknown>(
      returned(named('T:Sales.Pair`2', named(SYS.cancellation), prim('int'))),
    ).toEqual([['primitive|integer', '1']]);
    expect<unknown>(
      returned(named('T:Sales.Result`1', named(SYS.cancellation))),
    ).toEqual([]);
    expect<unknown>(
      resolved(named('T:Sales.Result`1', named('T:Sales.Order'))),
    ).toBeUndefined();
  });

  it('R7.7 gives everything else nothing: tuples, functions, unresolved names, an unannotated type', () => {
    expect<unknown>(
      resolved({
        kind: 'tuple',
        elements: [{ name: null, type: prim('int') }],
      }),
    ).toBeUndefined();
    expect<unknown>(
      resolved({ kind: 'unresolved', text: 'Missing' }),
    ).toBeUndefined();
    expect<unknown>(
      resolved(named('T:Sales.Plain'), (b) => b.type('T:Sales.Plain')),
    ).toBeUndefined();
    expect<unknown>(resolved(named(SYS.object))).toBeUndefined();
  });
});

describe('8. resolving ids across artifacts', () => {
  it('looks an id up in the referencing artifact, then its source dependencies in order, never the other way', () => {
    const shared = artifact('Shared').type('T:Common.Money', {
      annotations: [valueObject('Shared money')],
    });
    const sales = artifact('Sales', { dependsOn: ['A:Shared'] })
      .type('T:Common.Money', { annotations: [valueObject('Sales money')] })
      .type('T:Sales.Order', { annotations: [aggregate()] })
      .property('P:Sales.Order.Total', named('T:Common.Money'));
    const billing = artifact('Billing', { dependsOn: ['A:Shared'] })
      .type('T:Billing.Invoice', { annotations: [aggregate()] })
      .property('P:Billing.Invoice.Total', named('T:Common.Money'));
    const { model } = buildFrom([shared, sales, billing]);
    expect<unknown>(stateOf(model, 'building_block|Sales.Order')).toEqual([
      ['Total', 'building_block|Common.Sales money', '1'],
    ]);
    expect<unknown>(stateOf(model, 'building_block|Billing.Invoice')).toEqual([
      ['Total', 'building_block|Common.Shared money', '1'],
    ]);
  });

  it('merges namespaces across artifacts into one module', () => {
    const a = artifact('A').type('T:Sales.Orders.Order', {
      annotations: [aggregate()],
    });
    const b = artifact('B').type('T:Sales.Orders.Line', {
      annotations: [entity()],
    });
    const { model } = buildFrom([a, b]);
    expect<unknown>(ids(model.modules)).toEqual([
      'module|Sales',
      'module|Sales.Orders',
    ]);
    expect<unknown>(model.modules[1]?.source.path).toBe('A/A.cs');
  });
});

describe('9. behaviors', () => {
  it('R9.1 takes the public methods of a block, static ones and operators too; not constructors, equality operators, technical or non-public ones', () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#.ctor()', { methodKind: 'constructor' })
        .method(
          'M:Sales.Orders.Order#op_Addition(Sales.Orders.Order,Sales.Orders.Order)',
          {
            methodKind: 'operator',
            modifiers: ['static'],
          },
        )
        .method(
          'M:Sales.Orders.Order#op_Equality(Sales.Orders.Order,Sales.Orders.Order)',
          { methodKind: 'operator', modifiers: ['static'] },
        )
        .method(
          'M:Sales.Orders.Order#op_Inequality(Sales.Orders.Order,Sales.Orders.Order)',
          { methodKind: 'operator', modifiers: ['static'] },
        )
        .method(
          'M:Sales.Orders.Order#op_Subtraction(Sales.Orders.Order,Sales.Orders.Order)',
          {
            methodKind: 'operator',
            modifiers: ['static'],
            origin: 'generated',
          },
        )
        .method('M:Sales.Orders.Order#Place()')
        .method('M:Sales.Orders.Order#Create()', { modifiers: ['static'] })
        .method('M:Sales.Orders.Order#ToString()')
        .method('M:Sales.Orders.Order#Equals(object)')
        .method('M:Sales.Orders.Order#Recalculate()', {
          visibility: 'artifact',
        })
        .method('M:Sales.Orders.Order#Audit()', { visibility: 'private' })
        .method('M:Sales.Orders.Order#Guarded()', { visibility: 'protected' }),
    ]);
    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Create',
      'behavior|Sales.Orders.Order.Place',
      'behavior|Sales.Orders.Order.operator +',
    ]);
  });

  it('R9.1 takes a method with a behavior annotation whatever its visibility or name', () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Audit()', {
          visibility: 'private',
          annotations: [behavior()],
        })
        .method('M:Sales.Orders.Order#ToString()', {
          annotations: [behavior('Describe')],
        }),
    ]);
    expect<unknown>(model.behaviors.map((b) => b.name)).toEqual([
      'Audit',
      'Describe',
    ]);
  });

  it('R9.1 takes a Java method with the Behavior annotation whatever its visibility, named by it even beside a handler annotation', () => {
    const { model } = buildFrom(
      [
        artifact('shop')
          .type('T:shop.Orders', {
            annotations: [javaAnnotation('ApplicationService')],
          })
          .method('M:shop.Orders#audit()', {
            visibility: 'private',
            annotations: [javaAnnotation('Behavior')],
          })
          .method('M:shop.Orders#handle()', {
            annotations: [
              javaAnnotation('CommandHandler'),
              javaAnnotation('Behavior', { name: 'Place order' }),
            ],
          })
          .method('M:shop.Orders#helper()', { visibility: 'private' }),
      ],
      {},
      'java',
    );
    expect<unknown>(model.behaviors.map((b) => b.name)).toEqual([
      'Place order',
      'audit',
    ]);
  });

  it('R9.2 names a behavior by the annotation on the method, else on the member it implements or overrides, else the code', () => {
    const built = buildFrom([
      sales()
        .type('T:Sales.Orders.IOrder', {
          kind: 'interface',
          annotations: [repository()],
        })
        .method('M:Sales.Orders.IOrder#Place()', {
          annotations: [behavior('Place order')],
        })
        .method('M:Sales.Orders.IOrder#Cancel()', {
          annotations: [behavior('Sales.Cancel')],
        })
        .method('M:Sales.Orders.Order#Place()', {
          implementsMember: ['M:Sales.Orders.IOrder#Place()'],
        })
        .method('M:Sales.Orders.Order#Cancel()', {
          implementsMember: ['M:Sales.Orders.IOrder#Cancel()'],
        })
        .method('M:Sales.Orders.Order#Ship()', {
          annotations: [behavior('Ship it')],
        }),
    ]);
    expect<unknown>(ids(built.model.behaviors)).toEqual([
      'behavior|Sales.Orders.IOrder.Cancel',
      'behavior|Sales.Orders.IOrder.Place order',
      'behavior|Sales.Orders.Order.Cancel',
      'behavior|Sales.Orders.Order.Place order',
      'behavior|Sales.Orders.Order.Ship it',
    ]);
    expect<unknown>(messages(built, 'info')).toEqual([
      expect.stringContaining('"Sales.Cancel" is no element name'),
      expect.stringContaining('"Sales.Cancel" is no element name'),
    ]);
  });

  it('R9.3 makes each overload a behavior of its own, named by its method and the simple names of its parameter types', () => {
    const { model } = buildFrom([
      sales()
        .type('T:Sales.Orders.Order+Line', { annotations: [valueObject()] })
        .method('M:Sales.Orders.Order#Add(int)', {
          parameters: [{ name: 'quantity', type: prim('int') }],
        })
        .method('M:Sales.Orders.Order#Add(int,string)', {
          parameters: [
            { name: 'quantity', type: prim('int') },
            { name: 'note', type: prim('string') },
          ],
        })
        .method('M:Sales.Orders.Order#Add(Sales.Orders.Order.Line[])', {
          parameters: [
            {
              name: 'lines',
              type: {
                kind: 'array',
                element: named('T:Sales.Orders.Order+Line'),
                rank: 1,
                nullable: false,
              },
            },
          ],
        })
        .method('M:Sales.Orders.Order#Pay()'),
    ]);
    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Add(Line[])',
      'behavior|Sales.Orders.Order.Add(int)',
      'behavior|Sales.Orders.Order.Add(int, string)',
      'behavior|Sales.Orders.Order.Pay',
    ]);
    expect<unknown>(exposedBy(model, ORDER)).toEqual(ids(model.behaviors));
    expect<unknown>(
      inputOf(model, 'behavior|Sales.Orders.Order.Add(int, string)'),
    ).toEqual([
      ['quantity', 'primitive|integer', '1'],
      ['note', 'primitive|string', '1'],
    ]);
    expect<unknown>(
      inputOf(model, 'behavior|Sales.Orders.Order.Add(int)'),
    ).toEqual([['quantity', 'primitive|integer', '1']]);
  });

  it('R9.3 names a C# operator as the code declares it, with its parameter types when its symbol is overloaded', () => {
    const order = named('T:Sales.Orders.Order');
    const operator = (
      name: string,
      parameters: TypeRef[],
      options: MethodOptions = {},
    ): [string, MethodOptions] => [
      `M:Sales.Orders.Order#${name}(${parameters.length})`,
      {
        methodKind: 'operator',
        modifiers: ['static'],
        parameters: parameters.map((type, index) => ({
          name: `p${index}`,
          type,
        })),
        returns: order,
        ...options,
      },
    ];
    const { model } = buildFrom([
      sales()
        .method(...operator('op_UnaryNegation', [order]))
        .method(...operator('op_Subtraction', [order, order]))
        .method(...operator('op_Division', [order, prim('int')]))
        .method(...operator('op_CheckedAddition', [order, order]))
        .method(...operator('op_BitwiseOr', [order, order]))
        .method(
          ...operator('op_AdditionAssignment', [order], { modifiers: [] }),
        )
        .method(
          ...operator('op_Implicit', [order], {
            returns: prim('decimal'),
            languageSpecific: { 'csharp.conversion': 'implicit' },
          }),
        )
        .method(
          ...operator('op_CheckedExplicit', [prim('int')], {
            languageSpecific: { 'csharp.conversion': 'explicit' },
          }),
        )
        .method(
          ...operator('op_Multiply', [order, order], {
            annotations: [behavior('Combine')],
          }),
        ),
    ]);
    expect<unknown>(model.behaviors.map(({ name }) => name)).toEqual([
      'Combine',
      'explicit operator checked Order',
      'implicit operator decimal',
      'op_BitwiseOr',
      'operator +=',
      'operator -(Order)',
      'operator -(Order, Order)',
      'operator /',
      'operator checked +',
    ]);
  });

  it('R9.3 names an annotated overload by its annotation, and numbers a name two behaviors of a block still share', () => {
    const built = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Add(int)', {
          annotations: [behavior('Add a line')],
          parameters: [{ name: 'quantity', type: prim('int') }],
        })
        .method('M:Sales.Orders.Order#Add(string)', {
          annotations: [behavior('Add a line')],
          parameters: [{ name: 'note', type: prim('string') }],
        })
        .method('M:Sales.Orders.Order#Add()'),
    ]);
    expect<unknown>(ids(built.model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Add a line',
      'behavior|Sales.Orders.Order.Add a line 2',
      'behavior|Sales.Orders.Order.Add()',
    ]);
    expect<unknown>(messages(built, 'info')).toEqual([
      expect.stringContaining(
        'M:Sales.Orders.Order#Add(string): another behavior of its block is named "Add a line"; it is named "Add a line 2"',
      ),
    ]);
  });

  it('R9.3 names the parameter types of an overload as a signature shows them: type arguments, nullable, type parameters, tuples, and a type outside the scan by its stub or id', () => {
    const find = (
      signature: string,
      type: TypeRef,
      options: MethodOptions = {},
    ): [string, MethodOptions] => [
      `M:Sales.Orders.Order#Find${signature}`,
      { parameters: [{ name: 'by', type }], ...options },
    ];
    const { model } = buildFrom([
      sales()
        .method(...find('(List{int?})', named(SYS.list, nullable(prim('int')))))
        .method(
          ...find('`1(TKey)', tparam('M:Sales.Orders.Order#Find`1(TKey)'), {
            typeParameters: [typeParameter('TKey', 0)],
          }),
        )
        .method(...find('(T2)', tparam('T:Sales.Orders.Gone', 1)))
        .method(
          ...find('((int,Order))', {
            kind: 'tuple',
            elements: [
              { name: 'count', type: prim('int') },
              { name: null, type: nullable(named('T:Sales.Orders.Order')) },
            ],
          }),
        )
        .method(...find('(Acme.Money)', named('T:Acme.Money')))
        .method(
          ...find(
            '(com.acme.Outer.Inner)',
            named('T:com.acme.Outer+Inner`1', prim('int')),
          ),
        )
        .method(
          ...find('(Box)', {
            kind: 'unresolved',
            text: 'Acme.Box<Acme.Item, Acme.Pair<int, Acme.Item>>',
          }),
        )
        .stub('T:Acme.Money', 'type', 'class', 'Cash'),
    ]);
    expect<unknown>(ids(model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Find((int, Order?))',
      'behavior|Sales.Orders.Order.Find(Box<Item, Pair<int, Item>>)',
      'behavior|Sales.Orders.Order.Find(Cash)',
      'behavior|Sales.Orders.Order.Find(Inner<int>)',
      'behavior|Sales.Orders.Order.Find(List<int?>)',
      'behavior|Sales.Orders.Order.Find(T2)',
      'behavior|Sales.Orders.Order.Find(TKey)',
    ]);
  });

  it('R9.3 numbers a shared name past every name a behavior of the block wants, the first in node id order keeping it', () => {
    const built = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Add(string)', {
          annotations: [behavior('Add a line')],
          parameters: [{ name: 'note', type: prim('string') }],
        })
        .method('M:Sales.Orders.Order#Add(int)', {
          annotations: [behavior('Add a line')],
          parameters: [{ name: 'quantity', type: prim('int') }],
        })
        .method('M:Sales.Orders.Order#Put()', {
          annotations: [behavior('Add a line 2')],
        }),
    ]);
    expect<unknown>(
      built.model.behaviors.map(({ id, source }) => [id, source]),
    ).toEqual([
      ['behavior|Sales.Orders.Order.Add a line', expect.anything()],
      ['behavior|Sales.Orders.Order.Add a line 2', expect.anything()],
      ['behavior|Sales.Orders.Order.Add a line 3', expect.anything()],
    ]);
    expect<unknown>(messages(built, 'info')).toEqual([
      expect.stringContaining(
        'M:Sales.Orders.Order#Add(string): another behavior of its block is named "Add a line"; it is named "Add a line 3"',
      ),
    ]);
  });

  it('R9.1 takes a method with a handler annotation for a behavior, and reads nothing more from it', () => {
    const csharp = buildFrom([
      sales()
        .type('T:Sales.Orders.Orders', { annotations: [domainService()] })
        .method('M:Sales.Orders.Orders#Place()', {
          annotations: [behavior()],
          visibility: 'artifact',
        }),
    ]).model;
    const java = buildFrom(
      [
        artifact('shop')
          .type('T:com.acme.Orders', {
            annotations: [javaAnnotation('ApplicationService')],
          })
          .method('M:com.acme.Orders#place()', {
            annotations: [javaAnnotation('CommandHandler')],
            visibility: 'namespace',
          })
          .method('M:com.acme.Orders#total()', {
            returns: prim('long'),
            annotations: [javaAnnotation('QueryHandler')],
            visibility: 'namespace',
          })
          .method('M:com.acme.Orders#onPlaced()', {
            annotations: [javaAnnotation('EventHandler')],
            visibility: 'namespace',
          }),
      ],
      {},
      'java',
    ).model;
    expect<unknown>(
      [...csharp.behaviors, ...java.behaviors].map((b) => [
        b.name,
        'type' in b,
      ]),
    ).toEqual([
      ['Place', false],
      ['onPlaced', false],
      ['place', false],
      ['total', false],
    ]);
  });

  it("R9.6 gives each parameter a has_input at its position in the signature, counting from 1; 0..1 for a default or a nullable type, a collection '*' even with a default; what has no word is left out, its position with it", () => {
    const built = buildFrom([
      sales()
        .stub(SYS.cancellation)
        .method(
          'M:Sales.Orders.Order#Place(Sales.Orders.Order,System.Threading.CancellationToken,string,int,System.Collections.Generic.List{Sales.Orders.Order})',
          {
            parameters: [
              { name: 'other', type: named('T:Sales.Orders.Order') },
              { name: 'token', type: named(SYS.cancellation) },
              { name: 'note', type: nullable(prim('string')) },
              { name: 'count', type: prim('int'), optional: true },
              {
                name: 'lines',
                type: named(SYS.list, named('T:Sales.Orders.Order')),
                optional: true,
              },
            ],
          },
        ),
    ]);
    const place = 'behavior|Sales.Orders.Order.Place';
    expect<unknown>(
      built.model.relations.filter(({ kind }) => kind === 'has_input'),
    ).toEqual([
      {
        kind: 'has_input',
        from: place,
        to: ORDER,
        name: 'other',
        cardinality: '1',
        position: 1,
      },
      {
        kind: 'has_input',
        from: place,
        to: 'primitive|string',
        name: 'note',
        cardinality: '0..1',
        position: 3,
      },
      {
        kind: 'has_input',
        from: place,
        to: 'primitive|integer',
        name: 'count',
        cardinality: '0..1',
        position: 4,
      },
      {
        kind: 'has_input',
        from: place,
        to: ORDER,
        name: 'lines',
        cardinality: '*',
        position: 5,
      },
    ]);
    expect<unknown>(messages(built, 'debug')).toEqual([
      expect.stringContaining('parameter token'),
    ]);
  });

  it("R9.7 gives no output for void, Task and ValueTask, and otherwise one has_output named 'result', 0..1 when nullable", () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#A()')
        .method('M:Sales.Orders.Order#B()', { returns: named(SYS.task) })
        .method('M:Sales.Orders.Order#C()', {
          returns: named(SYS.taskOf, named('T:Sales.Orders.Order')),
        })
        .method('M:Sales.Orders.Order#D()', {
          returns: nullable(prim('string')),
        })
        .method('M:Sales.Orders.Order#E()', {
          returns: named(SYS.func, prim('int'), prim('int')),
        })
        .method('M:Sales.Orders.Order#F()', {
          returns: arr(named('T:Sales.Orders.Order')),
        }),
    ]);
    expect<unknown>(
      model.behaviors.map((b) => [b.name, outputOf(model, b.id)]),
    ).toEqual([
      ['A', []],
      ['B', []],
      ['C', [[ORDER, '1']]],
      ['D', [['primitive|string', '0..1']]],
      ['E', []],
      ['F', [[ORDER, '*']]],
    ]);
    expect<unknown>(
      model.relations.find(
        (r) =>
          r.kind === 'has_output' && r.from === 'behavior|Sales.Orders.Order.C',
      ),
    ).toEqual({
      kind: 'has_output',
      from: 'behavior|Sales.Orders.Order.C',
      to: ORDER,
      name: 'result',
      cardinality: '1',
    });
  });

  it('R9.8 describes a behavior by its ShortDescription or its doc comment, not by those of its overloads', () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#A()', {
          annotations: [definition('Short')],
          documentation: 'Doc',
        })
        .method('M:Sales.Orders.Order#B()', { documentation: 'Doc' })
        .method('M:Sales.Orders.Order#C(int)', {
          parameters: [{ name: 'n', type: prim('int') }],
        })
        .method('M:Sales.Orders.Order#C()', {
          documentation: 'From the shorter overload',
        })
        .method('M:Sales.Orders.Order#D()'),
    ]);
    expect<unknown>(model.behaviors.map((b) => b.definition)).toEqual([
      'Short',
      'Doc',
      'From the shorter overload',
      null,
      null,
    ]);
  });

  it('R9.10 points each overload at its own method', () => {
    const { model } = buildFrom([
      sales()
        .method('M:Sales.Orders.Order#Place()', { file: 'a.cs' })
        .method('M:Sales.Orders.Order#Place(int)', {
          parameters: [{ name: 'n', type: prim('int') }],
          file: 'b.cs',
        }),
    ]);
    expect<unknown>(model.behaviors.map((b) => b.source.path)).toEqual([
      'a.cs',
      'b.cs',
    ]);
  });

  it('R9.15 takes the inputs and output of a public static method of an application service that returns a delegate from the delegate, not from its own parameters', () => {
    const USE_CASE = 'T:NoesisVision.TechToolkit.Application.UseCase`2';
    const VERDICT = 'T:Sales.Orders.Verdict`1';
    const dependency = {
      parameters: [{ name: 'orders', type: named('T:Sales.Orders.Order') }],
    };
    const built = buildFrom([
      sales()
        .type('T:Sales.Orders.Orders', {
          annotations: [attr('Logical.ApplicationServiceAttribute')],
          modifiers: ['static'],
        })
        .method('M:Sales.Orders.Orders#Place(Sales.Orders.Order)', {
          ...dependency,
          modifiers: ['static'],
          returns: named(USE_CASE, prim('int'), named('T:Sales.Orders.Order')),
        })
        .method('M:Sales.Orders.Orders#Accepts(Sales.Orders.Order)', {
          ...dependency,
          modifiers: ['static'],
          returns: named(VERDICT, named('T:Sales.Orders.Order')),
        })
        .method('M:Sales.Orders.Orders#Doubles(Sales.Orders.Order)', {
          ...dependency,
          modifiers: ['static'],
          returns: named('T:System.Func`2', prim('int'), prim('int')),
        })
        .stub(USE_CASE, 'type', 'delegate')
        .stub('T:System.Func`2', 'type', 'delegate')
        .type(VERDICT, {
          delegate: {
            parameters: [{ name: 'candidate', type: tparam(VERDICT) }],
            returns: prim('bool'),
          },
        })
        .type('T:Sales.Orders.Pricing', { annotations: [domainService()] })
        .method('M:Sales.Orders.Pricing#Rule(Sales.Orders.Order)', {
          ...dependency,
          modifiers: ['static'],
          returns: named(VERDICT, named('T:Sales.Orders.Order')),
        }),
    ]);
    const { model } = built;
    expect<unknown>(
      model.behaviors.map(({ id }) => [
        id,
        inputOf(model, id),
        outputOf(model, id),
      ]),
    ).toEqual([
      [
        'behavior|Sales.Orders.Orders.Accepts',
        [['candidate', ORDER, '1']],
        [['primitive|boolean', '1']],
      ],
      ['behavior|Sales.Orders.Orders.Doubles', [], []],
      [
        'behavior|Sales.Orders.Orders.Place',
        [['input', 'primitive|integer', '1']],
        [[ORDER, '1']],
      ],
      [
        'behavior|Sales.Orders.Pricing.Rule',
        [['orders', ORDER, '1']],
        [[ORDER, '1']],
      ],
    ]);
    expect<unknown>(messages(built, 'info')).toContain(
      'M:Sales.Orders.Orders#Doubles(Sales.Orders.Order): returns the delegate T:System.Func`2, which is not in the scan; the behavior has no inputs or output',
    );
  });

  it('R9.15 keeps the own signature of a method that is not static; puts a nullable type parameter in as nullable; leaves out what the delegate excludes; and reads a delegate of an excluded artifact with its exclusions', () => {
    const CHECK = 'T:Sales.Orders.Check`1';
    const JUDGE = 'T:Contracts.Judge`1';
    const orderInput = {
      parameters: [{ name: 'orders', type: named('T:Sales.Orders.Order') }],
      returns: named(CHECK, named('T:Sales.Orders.Order')),
    };
    const contracts = artifact('Contracts', {
      annotations: [excludeFromScan()],
    }).type(JUDGE, {
      delegate: {
        parameters: [
          {
            name: 'subject',
            type: tparam(JUDGE),
            annotations: [excludeFromScan()],
          },
          { name: 'weight', type: prim('int') },
        ],
        returns: prim('bool'),
      },
    });
    const { model } = buildFrom([
      contracts,
      artifact('Sales', { dependsOn: ['A:Contracts'] })
        .type('T:Sales.Orders.Order', { annotations: [aggregate()] })
        .type('T:Sales.Orders.Orders', {
          annotations: [attr('Logical.ApplicationServiceAttribute')],
        })
        .method('M:Sales.Orders.Orders#Own(Sales.Orders.Order)', orderInput)
        .method('M:Sales.Orders.Orders#Checks(Sales.Orders.Order)', {
          ...orderInput,
          modifiers: ['static'],
        })
        .method('M:Sales.Orders.Orders#Judges(Sales.Orders.Order)', {
          ...orderInput,
          modifiers: ['static'],
          returns: named(JUDGE, named('T:Sales.Orders.Order')),
        })
        .type(CHECK, {
          delegate: {
            parameters: [
              { name: 'candidate', type: prim('int') },
              {
                name: 'trace',
                type: prim('string'),
                annotations: [excludeFromScan()],
              },
            ],
            returns: { ...tparam(CHECK), nullable: true } as TypeRef,
          },
        }),
    ]);
    expect<unknown>(
      model.behaviors.map(({ id }) => [
        id,
        inputOf(model, id),
        outputOf(model, id),
      ]),
    ).toEqual([
      [
        'behavior|Sales.Orders.Orders.Checks',
        [['candidate', 'primitive|integer', '1']],
        [[ORDER, '0..1']],
      ],
      [
        'behavior|Sales.Orders.Orders.Judges',
        [['weight', 'primitive|integer', '1']],
        [['primitive|boolean', '1']],
      ],
      [
        'behavior|Sales.Orders.Orders.Own',
        [['orders', ORDER, '1']],
        [[ORDER, '1']],
      ],
    ]);
  });

  it('R9.11 drops a behavior annotation on a method of a type that is no block, with a diagnostic', () => {
    const built = buildFrom([
      artifact('Sales')
        .type('T:Sales.Helpers', { modifiers: ['static'] })
        .method('M:Sales.Helpers#Count()', {
          annotations: [behavior('Count things')],
        }),
    ]);
    expect<unknown>(built.model.behaviors).toEqual([]);
    expect<unknown>(messages(built, 'info')).toEqual([
      expect.stringContaining(
        'M:Sales.Helpers#Count() is marked a behavior but its type is no building block',
      ),
    ]);
  });

  it('takes a delegate for no behavior: a parameter typed by one is no input, and a behavior annotation on it is dropped with a diagnostic', () => {
    const built = buildFrom([
      sales()
        .type('T:Sales.Orders.Handle', {
          annotations: [behavior('Handle order')],
          delegate: { parameters: [{ name: 'quantity', type: prim('int') }] },
        })
        .method('M:Sales.Orders.Order#Place(Sales.Orders.Handle)', {
          parameters: [
            { name: 'handle', type: named('T:Sales.Orders.Handle') },
          ],
        }),
    ]);

    expect<unknown>(ids(built.model.behaviors)).toEqual([
      'behavior|Sales.Orders.Order.Place',
    ]);
    expect<unknown>(
      inputOf(built.model, 'behavior|Sales.Orders.Order.Place'),
    ).toEqual([]);
    expect<unknown>(messages(built, 'info')).toEqual([
      'T:Sales.Orders.Handle is marked a behavior but is no building block; dropped',
    ]);
  });

  it('says both of a delegate that carries a block annotation and a behavior annotation: no block, and a behavior on no block', () => {
    const built = buildFrom([
      artifact('Sales').type('T:Sales.Handle', {
        annotations: [inAdapter(), behavior('Handle order')],
        delegate: {},
      }),
    ]);

    expect<unknown>(built.model.buildingBlocks).toEqual([]);
    expect<unknown>(built.model.behaviors).toEqual([]);
    expect<unknown>(messages(built)).toEqual([
      'T:Sales.Handle is a delegate, which is no building block; dropped',
      'T:Sales.Handle is marked a behavior but is no building block; dropped',
    ]);
  });

  it('writes no layer a delegate alone names: it reaches no block', () => {
    const { model } = buildFrom([
      artifact('Sales').type('T:Sales.Handle', {
        annotations: [layer('Entry points'), inAdapter()],
        delegate: {},
      }),
    ]);

    expect<unknown>(model.layers).toEqual([]);
  });
});

describe('10. order and determinism', () => {
  it('R10.1 sorts modules, blocks and behaviors by id, and the relations by kind, holder, position, target, name and order, and gives one output for one input', () => {
    const build = () => [
      artifact('Sales')
        .type('T:Sales.Zed', { annotations: [valueObject()] })
        .type('T:Sales.Alpha', {
          annotations: [aggregate()],
        })
        .method('M:Sales.Alpha#Zip()', {
          invokes: ['M:Sales.Zed#Make()', 'M:Sales.Alpha#Act()'],
        })
        .method('M:Sales.Alpha#Act()')
        .method('M:Sales.Zed#Make()'),
    ];
    const first = buildFrom(build());
    const second = buildFrom(build());
    expect<unknown>(first).toEqual(second);
    expect<unknown>(ids(first.model.buildingBlocks)).toEqual([
      'building_block|Sales.Alpha',
      'building_block|Sales.Zed',
    ]);
    expect<unknown>(ids(first.model.behaviors)).toEqual([
      'behavior|Sales.Alpha.Act',
      'behavior|Sales.Alpha.Zip',
      'behavior|Sales.Zed.Make',
    ]);
    expect<unknown>(first.model.relations).toEqual(
      [...first.model.relations].sort(byRelation),
    );
    expect<unknown>(first.model.relations).toEqual([
      {
        kind: 'behavior_invokes_behavior',
        from: 'behavior|Sales.Alpha.Zip',
        to: 'behavior|Sales.Alpha.Act',
        order: 2,
      },
      {
        kind: 'behavior_invokes_behavior',
        from: 'behavior|Sales.Alpha.Zip',
        to: 'behavior|Sales.Zed.Make',
        order: 1,
      },
      {
        kind: 'exposes',
        from: 'building_block|Sales.Alpha',
        to: 'behavior|Sales.Alpha.Act',
      },
      {
        kind: 'exposes',
        from: 'building_block|Sales.Alpha',
        to: 'behavior|Sales.Alpha.Zip',
      },
      {
        kind: 'exposes',
        from: 'building_block|Sales.Zed',
        to: 'behavior|Sales.Zed.Make',
      },
      {
        kind: 'module_contains_block',
        from: 'module|Sales',
        to: 'building_block|Sales.Alpha',
      },
      {
        kind: 'module_contains_block',
        from: 'module|Sales',
        to: 'building_block|Sales.Zed',
      },
    ]);
  });
});

describe('11. relations derived from invocations', () => {
  it("R11.1 attributes a call to the behaviors of the calling method and of the members it implements or overrides; an initialiser's call to nothing", () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.IOrderRepository', {
          kind: 'interface',
          annotations: [repository()],
        })
        .method('M:Sales.IOrderRepository#Save(Sales.Order)', {
          parameters: [{ name: 'order', type: named('T:Sales.Order') }],
        })
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .method('M:Sales.Order#Total()', { returns: prim('decimal') })
        .method('M:Sales.Order#Place()', { invokes: ['M:Sales.Order#Total()'] })
        .method('M:Sales.Order#Place(int)', {
          parameters: [{ name: 'n', type: prim('int') }],
          invokes: ['M:Sales.IOrderRepository#Save(Sales.Order)'],
        })
        .property('P:Sales.Order.Cached', prim('decimal'))
        .invokes('P:Sales.Order.Cached', 'M:Sales.Order#Total()')
        .type('T:Sales.SqlOrderRepository', {
          implements: [named('T:Sales.IOrderRepository')],
        })
        .method('M:Sales.SqlOrderRepository#Save(Sales.Order)', {
          parameters: [{ name: 'order', type: named('T:Sales.Order') }],
          implementsMember: ['M:Sales.IOrderRepository#Save(Sales.Order)'],
          invokes: ['M:Sales.Order#Total()'],
        }),
    ]);
    expect<unknown>(
      model.behaviors.map((b) => [b.id, invokesOf(model, b.id)]),
    ).toEqual([
      ['behavior|Sales.IOrderRepository.Save', ['behavior|Sales.Order.Total']],
      ['behavior|Sales.Order.Place()', ['behavior|Sales.Order.Total']],
      [
        'behavior|Sales.Order.Place(int)',
        ['behavior|Sales.IOrderRepository.Save'],
      ],
      ['behavior|Sales.Order.Total', []],
    ]);
  });

  it('R11.2 walks through methods that are no behavior, across artifacts, to the behaviors they reach, and stops at stubs, constructors and cycles', () => {
    const technical = artifact('Technical')
      .type('T:Technical.Guard', { modifiers: ['static'] })
      .method('M:Technical.Guard#NotNull(object)', { modifiers: ['static'] });
    const sales = artifact('Sales', { dependsOn: ['A:Technical'] })
      .stub('M:System.Console#WriteLine(string)', 'method')
      .type('T:Sales.Order', { annotations: [aggregate()] })
      .method('M:Sales.Order#.ctor()', {
        methodKind: 'constructor',
        invokes: ['M:Sales.Order#Total()'],
      })
      .method('M:Sales.Order#Total()', { returns: prim('decimal') })
      .method('M:Sales.Order#Place()', {
        invokes: [
          'M:Sales.Order#Audit()',
          'M:Technical.Guard#NotNull(object)',
          'M:System.Console#WriteLine(string)',
          'M:Sales.Order#.ctor()',
          'M:Sales.Order#Loop()',
        ],
      })
      .method('M:Sales.Order#Audit()', {
        visibility: 'private',
        invokes: ['M:Sales.Order#Recalculate()'],
      })
      .method('M:Sales.Order#Recalculate()', {
        visibility: 'artifact',
        invokes: ['M:Sales.Order#Total()', 'M:Sales.Order#Audit()'],
      })
      .method('M:Sales.Order#Loop()', {
        visibility: 'private',
        invokes: ['M:Sales.Order#Loop()'],
      });
    const { model } = buildFrom([technical, sales]);
    expect<unknown>(invokesOf(model, 'behavior|Sales.Order.Place')).toEqual([
      'behavior|Sales.Order.Total',
    ]);
  });

  it('R11.2 resolves the target through the members it implements: a call to the implementation reaches the interface behavior', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.IOrderRepository', {
          kind: 'interface',
          annotations: [repository()],
        })
        .method('M:Sales.IOrderRepository#Save()')
        .type('T:Sales.SqlOrderRepository', {
          implements: [named('T:Sales.IOrderRepository')],
        })
        .method('M:Sales.SqlOrderRepository#Save()', {
          implementsMember: ['M:Sales.IOrderRepository#Save()'],
        })
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .method('M:Sales.Order#Persist()', {
          invokes: ['M:Sales.SqlOrderRepository#Save()'],
        }),
    ]);
    expect<unknown>(invokesOf(model, 'behavior|Sales.Order.Persist')).toEqual([
      'behavior|Sales.IOrderRepository.Save',
    ]);
  });

  it('R11.3 orders the invoked behaviors by the call that first reaches each, counting from 1; unique, and never the behavior itself', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .method('M:Sales.Order#Place()', {
          invokes: [
            'M:Sales.Order#Place()',
            'M:Sales.Order#Total()',
            'M:Sales.Order#Total()',
            'M:Sales.Order#Audit()',
          ],
        })
        .method('M:Sales.Order#Total()', { returns: prim('decimal') })
        .method('M:Sales.Order#Audit()'),
    ]);
    expect<unknown>(
      model.relations.filter(
        ({ kind }) => kind === 'behavior_invokes_behavior',
      ),
    ).toEqual([
      {
        kind: 'behavior_invokes_behavior',
        from: 'behavior|Sales.Order.Place',
        to: 'behavior|Sales.Order.Audit',
        order: 2,
      },
      {
        kind: 'behavior_invokes_behavior',
        from: 'behavior|Sales.Order.Place',
        to: 'behavior|Sales.Order.Total',
        order: 1,
      },
    ]);
  });

  it('R11.3 puts the behaviors reached through a method that is no behavior at the position of the call to it, by id, each at its first call', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .method('M:Sales.Order#Place()', {
          invokes: [
            'M:Sales.Order#Zed()',
            'M:Sales.Order#Helper()',
            'M:Sales.Order#Alpha()',
            'M:Sales.Order#Last()',
            'M:Sales.Order#Zed()',
          ],
        })
        .method('M:Sales.Order#Helper()', {
          visibility: 'private',
          invokes: ['M:Sales.Order#Mid()', 'M:Sales.Order#Alpha()'],
        })
        .method('M:Sales.Order#Zed()')
        .method('M:Sales.Order#Mid()')
        .method('M:Sales.Order#Alpha()')
        .method('M:Sales.Order#Last()'),
    ]);
    expect<unknown>(invokesOf(model, 'behavior|Sales.Order.Place')).toEqual([
      'behavior|Sales.Order.Zed',
      'behavior|Sales.Order.Alpha',
      'behavior|Sales.Order.Mid',
      'behavior|Sales.Order.Last',
    ]);
  });
});

const SPEC_AT: SourceSpan = {
  file: 'Sales.Specs/Scenarios.cs',
  startLine: 1,
  startColumn: 1,
  endLine: 1,
  endColumn: 1,
};
const specField = (name: string) => `F:Sales.Specs.Declarations.${name}`;
const specTest = (name: string) => `M:Sales.Specs.Scenarios#${name}()`;
const PLACE = 'M:Sales.Orders.Order#Place()';
const step = (
  kind: SpecStep['kind'],
  text: string,
  actor: string | null = null,
  behavior: string | null = null,
): SpecStep => ({ kind, text, actor, behavior, location: SPEC_AT });
const ruleEntry = (
  field: string,
  name: string,
  behavior: string | null = PLACE,
  kind: Specs['rules'][number]['kind'] = 'validation',
) => ({ node: specField(field), name, kind, behavior });
const ruleScenario = (
  test: string,
  name: string,
  rule: string,
  steps: SpecStep[] = [step('when', 'it is placed')],
): Specs['scenarios'][number] => ({
  node: specTest(test),
  name,
  illustrates: { element: 'rule', node: specField(rule) },
  steps,
  examples: null,
});
const processScenario = (
  test: string,
  name: string,
  process: string,
  steps: SpecStep[],
): Specs['scenarios'][number] => ({
  node: specTest(test),
  name,
  illustrates: { element: 'manualProcess', node: specField(process) },
  steps,
  examples: null,
});

function specsOf(
  section: Partial<Specs>,
  excluded: readonly string[] = [],
): ArtifactBuilder {
  const specs = artifact('Sales.Specs', { dependsOn: ['A:Sales'] })
    .type('T:Sales.Specs.Declarations', { modifiers: ['static'] })
    .type('T:Sales.Specs.Scenarios');
  const fields = new Set(
    [
      ...(section.rules ?? []),
      ...(section.manualProcesses ?? []),
      ...(section.actors ?? []),
    ].map(({ node }) => node),
  );
  for (const field of fields) {
    specs.field(field, named('T:NoesisVision.BddToolkit.Rule`2'), {
      annotations: excluded.includes(field) ? [excludeFromScan()] : [],
    });
  }
  for (const { node } of section.scenarios ?? []) {
    if (!node.startsWith('M:Sales.Specs.')) continue;
    specs.method(node, { returns: named(SYS.task) });
  }
  return specs.specs(section);
}

function salesWithBehaviors(): ArtifactBuilder {
  return sales()
    .method(PLACE)
    .method('M:Sales.Orders.Order#Place(int)', {
      parameters: [{ name: 'quantity', type: prim('int') }],
    })
    .method('M:Sales.Orders.Order#Cancel()');
}

const specRelations = (
  model: Pick<SystemModel, 'relations'>,
  ...kinds: string[]
) =>
  model.relations
    .filter(({ kind }) => kinds.includes(kind))
    .map(({ kind, from, to }) => `${kind} ${from} -> ${to}`);

describe('12. rules, scenarios, manual processes and actors', () => {
  it('R12.1 builds none of a code model of schema 1, which has no specs, nor of an excluded artifact', () => {
    const { model } = buildFrom([
      sales().method('M:Sales.Orders.Order#Place()'),
    ]);
    expect<unknown>(model.rules).toEqual([]);
    expect<unknown>(model.scenarios).toEqual([]);
    expect<unknown>(model.manualProcesses).toEqual([]);
    expect<unknown>(model.actors).toEqual([]);

    const excluded = artifact('Sales.Specs', {
      annotations: [excludeFromScan()],
    })
      .type('T:Sales.Specs.Declarations', { modifiers: ['static'] })
      .field(specField('Client'), named('T:NoesisVision.BddToolkit.Actor'))
      .specs({ actors: [{ node: specField('Client'), name: 'Client' }] });
    expect<unknown>(buildFrom([sales(), excluded]).model.actors).toEqual([]);
  });

  it('R12.2 finds the behavior of a spec by its method: two declarations of one method give one behavior, two overloads two', () => {
    const { model } = buildFrom([
      salesWithBehaviors(),
      specsOf({
        rules: [
          ruleEntry('OrdersArePlaced', 'Orders are placed'),
          ruleEntry('OrdersArePlacedToo', 'Orders are placed'),
          ruleEntry(
            'QuantitiesArePositive',
            'Quantities are positive',
            'M:Sales.Orders.Order#Place(int)',
          ),
        ],
      }),
    ]);
    expect<unknown>(ids(model.rules)).toEqual([
      'rule|Sales.Orders.Orders are placed',
      'rule|Sales.Orders.Quantities are positive',
    ]);
    expect<unknown>(specRelations(model, 'behavior_governs_rule')).toEqual([
      'behavior_governs_rule behavior|Sales.Orders.Order.Place() -> rule|Sales.Orders.Orders are placed',
      'behavior_governs_rule behavior|Sales.Orders.Order.Place(int) -> rule|Sales.Orders.Quantities are positive',
    ]);
  });

  it('R12.2 drops a rule whose method is no behavior of the scan, with its scenarios, and a step it names gives no relation; reported once', () => {
    const built = buildFrom([
      salesWithBehaviors().method('M:Sales.Orders.Order#Hidden()', {
        annotations: [excludeFromScan()],
      }),
      specsOf({
        rules: [
          ruleEntry(
            'HiddenRule',
            'Hidden rule',
            'M:Sales.Orders.Order#Hidden()',
          ),
        ],
        manualProcesses: [{ node: specField('Ordering'), name: 'Ordering' }],
        scenarios: [
          ruleScenario('HiddenIsRun', 'Hidden is run', 'HiddenRule'),
          processScenario('ItIsHidden', 'It is hidden', 'Ordering', [
            step(
              'when',
              'the hidden one runs',
              null,
              'M:Sales.Orders.Order#Hidden()',
            ),
          ]),
        ],
      }),
    ]);
    expect<unknown>(built.model.rules).toEqual([]);
    expect<unknown>(ids(built.model.scenarios)).toEqual([
      'scenario|Ordering.It is hidden',
    ]);
    expect<unknown>(built.model.scenarios[0]?.steps).toEqual([
      { kind: 'when', text: 'the hidden one runs' },
    ]);
    expect<unknown>(
      specRelations(built.model, 'manual_process_invokes_behavior'),
    ).toEqual([]);
    expect<unknown>(
      messages(built, 'info').filter((m) => m.includes('Hidden()')),
    ).toEqual([
      'M:Sales.Orders.Order#Hidden() is named as a behavior by a spec but is no behavior of the scan; what names it is dropped',
    ]);
  });

  it('R12.3 names an element as the parser read it, and a given name that is no element name by its identifier as a sentence', () => {
    const built = buildFrom([
      salesWithBehaviors(),
      specsOf({
        actors: [{ node: specField('SalesRepresentative'), name: 'Sales.rep' }],
        rules: [ruleEntry('OrdersArePlaced', 'Orders are placed')],
      }),
    ]);
    expect<unknown>(ids(built.model.actors)).toEqual([
      'actor|Sales representative',
    ]);
    expect<unknown>(messages(built, 'info')).toContain(
      `${specField('SalesRepresentative')}: the actor name "Sales.rep" is no element name; "Sales representative" is used`,
    );
  });

  it('R12.4 builds a rule in the module of its behavior, with its kind and field; the first of two disagreeing fields wins, a rule without a behavior is dropped, and one without a scenario reported', () => {
    const built = buildFrom([
      salesWithBehaviors(),
      specsOf({
        rules: [
          ruleEntry('A', 'Orders are placed', PLACE, 'state_change'),
          ruleEntry('B', 'Orders are placed', PLACE, 'post'),
          ruleEntry('C', 'Unread', null),
        ],
        scenarios: [ruleScenario('ItIsPlaced', 'It is placed', 'A')],
      }),
    ]);
    expect<unknown>(built.model.rules).toEqual([
      {
        id: 'rule|Sales.Orders.Orders are placed',
        name: 'Orders are placed',
        kind: 'state_change',
        description: null,
        source: {
          path: 'Sales.Specs/Sales.Specs.cs',
          startLine: 5,
          endLine: 5,
        },
      },
    ]);
    expect<unknown>(messages(built, 'info')).toEqual(
      expect.arrayContaining([
        `${specField('B')}: the rule rule|Sales.Orders.Orders are placed is declared before with another kind or behavior; dropped`,
        `${specField('C')}: the rule has no behavior; dropped`,
      ]),
    );

    const lonely = buildFrom([
      salesWithBehaviors(),
      specsOf({ rules: [ruleEntry('A', 'Orders are placed')] }),
    ]);
    expect<unknown>(messages(lonely, 'info')).toContain(
      'rule|Sales.Orders.Orders are placed has no scenario',
    );
  });

  it('R12.5 builds a manual process and R12.6 an actor by name: two fields of one name are one element, at the first field', () => {
    const { model } = buildFrom([
      salesWithBehaviors(),
      specsOf({
        manualProcesses: [
          { node: specField('Ordering'), name: 'Wholesale ordering' },
          { node: specField('Wholesale'), name: 'Wholesale ordering' },
        ],
        actors: [
          { node: specField('Client'), name: 'Client' },
          { node: specField('TheClient'), name: 'Client' },
        ],
      }),
    ]);
    expect<unknown>(model.manualProcesses).toEqual([
      {
        id: 'manual_process|Wholesale ordering',
        name: 'Wholesale ordering',
        definition: null,
        source: {
          path: 'Sales.Specs/Sales.Specs.cs',
          startLine: 5,
          endLine: 5,
        },
      },
    ]);
    expect<unknown>(ids(model.actors)).toEqual(['actor|Client']);
  });

  it('R12.7 builds a scenario under what it illustrates, with its steps and examples; a second of one id, one without steps, one of nothing known and a ragged table are not taken', () => {
    const built = buildFrom([
      salesWithBehaviors(),
      specsOf({
        rules: [ruleEntry('OrdersArePlaced', 'Orders are placed')],
        manualProcesses: [{ node: specField('Ordering'), name: 'Ordering' }],
        scenarios: [
          {
            ...ruleScenario(
              'APlacedOrder',
              'A placed order',
              'OrdersArePlaced',
              [
                step('given', 'an order of <quantity>'),
                step('when', 'it is placed'),
                step('then', 'it is placed'),
              ],
            ),
            examples: { header: ['quantity'], rows: [['1'], ['2']] },
          },
          ruleScenario(
            'APlacedOrderAgain',
            'A placed order',
            'OrdersArePlaced',
          ),
          ruleScenario('NoSteps', 'No steps', 'OrdersArePlaced', []),
          ruleScenario('OfNothing', 'Of nothing', 'Unknown'),
          {
            ...ruleScenario('Ragged', 'Ragged', 'OrdersArePlaced'),
            examples: { header: ['a', 'b'], rows: [['1']] },
          },
          processScenario('ByHand', 'By hand', 'Ordering', [
            step('when', 'the clerk places it'),
          ]),
        ],
      }),
    ]);
    expect<unknown>(built.model.scenarios).toEqual([
      {
        id: 'scenario|Ordering.By hand',
        name: 'By hand',
        description: null,
        source: expect.anything(),
        steps: [{ kind: 'when', text: 'the clerk places it' }],
        examples: null,
      },
      {
        id: 'scenario|Sales.Orders.Orders are placed.A placed order',
        name: 'A placed order',
        description: null,
        source: expect.anything(),
        steps: [
          { kind: 'given', text: 'an order of <quantity>' },
          { kind: 'when', text: 'it is placed' },
          { kind: 'then', text: 'it is placed' },
        ],
        examples: { header: ['quantity'], rows: [['1'], ['2']] },
      },
      {
        id: 'scenario|Sales.Orders.Orders are placed.Ragged',
        name: 'Ragged',
        description: null,
        source: expect.anything(),
        steps: [{ kind: 'when', text: 'it is placed' }],
        examples: null,
      },
    ]);
    expect<unknown>(
      specRelations(
        built.model,
        'scenario_illustrates_rule',
        'scenario_illustrates_manual_process',
      ),
    ).toEqual([
      'scenario_illustrates_manual_process scenario|Ordering.By hand -> manual_process|Ordering',
      'scenario_illustrates_rule scenario|Sales.Orders.Orders are placed.A placed order -> rule|Sales.Orders.Orders are placed',
      'scenario_illustrates_rule scenario|Sales.Orders.Orders are placed.Ragged -> rule|Sales.Orders.Orders are placed',
    ]);
    expect<unknown>(messages(built, 'info')).toEqual(
      expect.arrayContaining([
        `${specTest('APlacedOrderAgain')}: the scenario scenario|Sales.Orders.Orders are placed.A placed order is declared before; dropped`,
        `${specTest('NoSteps')}: the scenario has no step; dropped`,
        `${specTest('OfNothing')}: the scenario illustrates ${specField('Unknown')}, which no spec of the scan declares; dropped`,
        `${specTest('Ragged')}: the examples of the scenario are no table of rows as long as the header; left out`,
      ]),
    );
  });

  it('R12.8 lets a step of a process scenario invoke its behavior for the process and its actor, once for each pair; a step of a rule scenario invokes nothing', () => {
    const { model } = buildFrom([
      salesWithBehaviors(),
      specsOf({
        rules: [ruleEntry('OrdersArePlaced', 'Orders are placed')],
        manualProcesses: [{ node: specField('Ordering'), name: 'Ordering' }],
        actors: [
          { node: specField('Clerk'), name: 'Clerk' },
          { node: specField('Client'), name: 'Client' },
        ],
        scenarios: [
          processScenario('One', 'One', 'Ordering', [
            step('given', 'the clerk places', specField('Clerk'), PLACE),
            step('when', 'the clerk places again', specField('Clerk'), PLACE),
            step(
              'then',
              'the client cancels',
              specField('Client'),
              'M:Sales.Orders.Order#Cancel()',
            ),
          ]),
          processScenario('Two', 'Two', 'Ordering', [
            step(
              'when',
              'someone places',
              null,
              'M:Sales.Orders.Order#Place(int)',
            ),
          ]),
          ruleScenario('Three', 'Three', 'OrdersArePlaced', [
            step(
              'given',
              'the client cancels',
              specField('Client'),
              'M:Sales.Orders.Order#Cancel()',
            ),
            step('when', 'it is placed'),
          ]),
        ],
      }),
    ]);
    expect<unknown>(
      specRelations(
        model,
        'manual_process_invokes_behavior',
        'actor_invokes_behavior',
      ),
    ).toEqual([
      'actor_invokes_behavior actor|Clerk -> behavior|Sales.Orders.Order.Place()',
      'actor_invokes_behavior actor|Client -> behavior|Sales.Orders.Order.Cancel',
      'manual_process_invokes_behavior manual_process|Ordering -> behavior|Sales.Orders.Order.Cancel',
      'manual_process_invokes_behavior manual_process|Ordering -> behavior|Sales.Orders.Order.Place()',
      'manual_process_invokes_behavior manual_process|Ordering -> behavior|Sales.Orders.Order.Place(int)',
    ]);
  });

  it('R12.4 and R12.5 take the first field in node id order, not in the order the specs list them', () => {
    const section: Partial<Specs> = {
      rules: [
        ruleEntry('B', 'Orders are placed', PLACE, 'post'),
        ruleEntry('A', 'Orders are placed', PLACE, 'state_change'),
      ],
      manualProcesses: [
        { node: specField('Wholesale'), name: 'Ordering' },
        { node: specField('Ordering'), name: 'Ordering' },
      ],
    };
    const lineOf = (field: string) => {
      const node = specsOf(section)
        .build()
        .nodes.find(({ id }) => id === specField(field));
      return node?.locations[0]?.startLine;
    };
    const { model } = buildFrom([salesWithBehaviors(), specsOf(section)]);
    expect<unknown>(lineOf('A')).not.toBe(lineOf('B'));
    expect<unknown>(
      model.rules.map(({ kind, source }) => [kind, source.startLine]),
    ).toEqual([['state_change', lineOf('A')]]);
    expect<unknown>(
      model.manualProcesses.map(({ source }) => source.startLine),
    ).toEqual([lineOf('Ordering')]);
  });

  it('R12.2 and R12.7 join specs across artifacts: a scenario of one names the rule of another, whose behavior is of a third', () => {
    const rules = artifact('Sales.Rules', { dependsOn: ['A:Sales'] })
      .type('T:Sales.Rules.Declarations', { modifiers: ['static'] })
      .field(
        'F:Sales.Rules.Declarations.Placed',
        named('T:NoesisVision.BddToolkit.Rule`2'),
      )
      .specs({
        rules: [
          {
            node: 'F:Sales.Rules.Declarations.Placed',
            name: 'Orders are placed',
            kind: 'validation',
            behavior: PLACE,
          },
        ],
      });
    const scenarios = artifact('Sales.Specs', {
      dependsOn: ['A:Sales.Rules', 'A:Sales'],
    })
      .type('T:Sales.Specs.Scenarios')
      .method(specTest('APlacedOrder'), { returns: named(SYS.task) })
      .specs({
        scenarios: [
          {
            ...ruleScenario('APlacedOrder', 'A placed order', 'Unused'),
            illustrates: {
              element: 'rule',
              node: 'F:Sales.Rules.Declarations.Placed',
            },
          },
        ],
      });
    const built = buildFrom([salesWithBehaviors(), rules, scenarios]);
    expect<unknown>(
      specRelations(
        built.model,
        'behavior_governs_rule',
        'scenario_illustrates_rule',
      ),
    ).toEqual([
      'behavior_governs_rule behavior|Sales.Orders.Order.Place() -> rule|Sales.Orders.Orders are placed',
      'scenario_illustrates_rule scenario|Sales.Orders.Orders are placed.A placed order -> rule|Sales.Orders.Orders are placed',
    ]);
    expect<unknown>(messages(built, 'info')).toEqual([]);
  });

  it('R12.1 drops what an excluded field declares, and says why where it is named; R12.8 lets a step whose actor is no actor invoke for its process alone', () => {
    const built = buildFrom([
      salesWithBehaviors(),
      specsOf(
        {
          rules: [ruleEntry('OrdersArePlaced', 'Orders are placed')],
          manualProcesses: [{ node: specField('Ordering'), name: 'Ordering' }],
          actors: [{ node: specField('Clerk'), name: 'Clerk' }],
          scenarios: [
            ruleScenario('APlacedOrder', 'A placed order', 'OrdersArePlaced'),
            processScenario('ByHand', 'By hand', 'Ordering', [
              step('when', 'the clerk places', specField('Clerk'), PLACE),
            ]),
          ],
        },
        [specField('OrdersArePlaced'), specField('Clerk')],
      ),
    ]);
    expect<unknown>(built.model.rules).toEqual([]);
    expect<unknown>(built.model.actors).toEqual([]);
    expect<unknown>(ids(built.model.scenarios)).toEqual([
      'scenario|Ordering.By hand',
    ]);
    expect<unknown>(
      specRelations(
        built.model,
        'manual_process_invokes_behavior',
        'actor_invokes_behavior',
      ),
    ).toEqual([
      'manual_process_invokes_behavior manual_process|Ordering -> behavior|Sales.Orders.Order.Place()',
    ]);
    expect<unknown>(messages(built, 'debug')).toEqual(
      expect.arrayContaining([
        `${specField('Clerk')} is excluded from the scan; its actor is dropped`,
        `${specField('OrdersArePlaced')} is excluded from the scan; its rule is dropped`,
      ]),
    );
    expect<unknown>(messages(built, 'info')).toEqual([
      `${specTest('APlacedOrder')}: the scenario illustrates ${specField('OrdersArePlaced')}, which is excluded from the scan; dropped`,
      `${specTest('ByHand')}: the step "the clerk places" names the actor ${specField('Clerk')}, which is excluded from the scan; no actor invokes its behavior`,
    ]);
  });

  it('R12.1 drops the specs of a namespace the settings exclude (R3.2), and says why where they are named', () => {
    const built = buildFrom(
      [
        salesWithBehaviors(),
        specsOf({
          rules: [ruleEntry('OrdersArePlaced', 'Orders are placed')],
          scenarios: [
            ruleScenario('APlacedOrder', 'A placed order', 'OrdersArePlaced'),
          ],
        }),
      ],
      { namespacesToExclude: ['*.Specs'] },
    );
    expect<unknown>(built.model.rules).toEqual([]);
    expect<unknown>(built.model.scenarios).toEqual([]);
    expect<unknown>(messages(built, 'debug')).toEqual(
      expect.arrayContaining([
        `${specField('OrdersArePlaced')} is excluded from the scan; its rule is dropped`,
        `${specTest('APlacedOrder')} is excluded from the scan; its scenario is dropped`,
      ]),
    );
  });

  it('R10.1 builds the same specs whatever order they are listed in', () => {
    const section: Specs = {
      rules: [
        ruleEntry('OrdersArePlaced', 'Orders are placed'),
        ruleEntry('QuantitiesCount', 'Quantities count', PLACE, 'post'),
      ],
      manualProcesses: [
        { node: specField('Ordering'), name: 'Ordering' },
        { node: specField('Returns'), name: 'Returns' },
      ],
      actors: [
        { node: specField('Clerk'), name: 'Clerk' },
        { node: specField('Client'), name: 'Client' },
      ],
      scenarios: [
        ruleScenario('APlacedOrder', 'A placed order', 'OrdersArePlaced'),
        ruleScenario('ACount', 'A count', 'QuantitiesCount'),
        processScenario('ByHand', 'By hand', 'Ordering', [
          step('when', 'the clerk places', specField('Clerk'), PLACE),
        ]),
        processScenario('Back', 'Back', 'Returns', [
          step(
            'when',
            'the client cancels',
            specField('Client'),
            'M:Sales.Orders.Order#Cancel()',
          ),
        ]),
      ],
    };
    const reversed: Specs = {
      rules: section.rules.toReversed(),
      manualProcesses: section.manualProcesses.toReversed(),
      actors: section.actors.toReversed(),
      scenarios: section.scenarios.toReversed(),
    };
    const first = buildFrom([salesWithBehaviors(), specsOf(section)]);
    const second = buildFrom([
      salesWithBehaviors(),
      specsOf(section).specs(reversed),
    ]);
    expect<unknown>(second.model).toEqual(first.model);
    expect<unknown>(ids(first.model.scenarios)).toEqual([
      'scenario|Ordering.By hand',
      'scenario|Returns.Back',
      'scenario|Sales.Orders.Orders are placed.A placed order',
      'scenario|Sales.Orders.Quantities count.A count',
    ]);
  });
});

const directory = (path: string) => ({ path, startLine: null, endLine: null });
const rootedAt = (
  rootDirectory: string | null,
  file: CodeModelFile,
): CodeModelFile => ({
  ...file,
  artifact: { ...file.artifact, rootDirectory },
});

describe('13. layers', () => {
  const onNamespace = (name: string) => layer(name, { ApplyOnNamespace: true });
  const block = (path: string) => `building_block|${path}`;
  const layerNames = (built: SystemModelBuildResult) =>
    built.model.layers.map((l) => l.name);

  it('puts a block in the layer its own type names, else the nearest enclosing type that names one, and inherits none from a base type', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Order', { annotations: [layer('Domain'), aggregate()] })
        .type('T:Sales.Order+Line', { annotations: [entity()] })
        .type('T:Sales.Order+Note', {
          annotations: [layer('Notes'), entity()],
        })
        .type('T:Sales.Order+Note+Author', { annotations: [valueObject()] })
        .type('T:Sales.Order+Parts')
        .type('T:Sales.Order+Parts+Part', { annotations: [valueObject()] })
        .type('T:Sales.SpecialOrder', {
          annotations: [aggregate()],
          extends: [named('T:Sales.Order')],
        })
        .type('T:Sales.Holder', { annotations: [layer('Held')] })
        .type('T:Sales.Holder+Inner', { annotations: [valueObject()] }),
    ]);

    expect<unknown>(layersHolding(model, block('Sales.Order'))).toEqual([
      'layer|Domain',
    ]);
    expect<unknown>(layersHolding(model, block('Sales.Order Line'))).toEqual([
      'layer|Domain',
    ]);
    expect<unknown>(layersHolding(model, block('Sales.Order Note'))).toEqual([
      'layer|Notes',
    ]);
    expect<unknown>(
      layersHolding(model, block('Sales.Order Note Author')),
    ).toEqual(['layer|Notes']);
    expect<unknown>(
      layersHolding(model, block('Sales.Order Parts Part')),
    ).toEqual(['layer|Domain']);
    expect<unknown>(layersHolding(model, block('Sales.SpecialOrder'))).toEqual(
      [],
    );
    expect<unknown>(layersHolding(model, block('Sales.Holder Inner'))).toEqual([
      'layer|Held',
    ]);
    expect<unknown>(ids(model.layers)).toEqual([
      'layer|Domain',
      'layer|Held',
      'layer|Notes',
    ]);
  });

  it('gives the blocks of a namespace and of the namespaces below it the layer a type names for the namespace, the nearest namespace up the tree winning', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Marker', { annotations: [onNamespace('Domain')] })
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .type('T:Sales.Orders.Lines.Line', { annotations: [entity()] })
        .type('T:Sales.Pricing.Quote', {
          annotations: [onNamespace('Pricing'), valueObject()],
        })
        .type('T:Sales.Pricing.Quote+Row', { annotations: [valueObject()] })
        .type('T:Sales.Pricing.Rules.Rule', { annotations: [valueObject()] })
        .type('T:SalesReports.Report', { annotations: [valueObject()] }),
    ]);

    expect<unknown>(layersHolding(model, block('Sales.Order'))).toEqual([
      'layer|Domain',
    ]);
    expect<unknown>(
      layersHolding(model, block('Sales.Orders.Lines.Line')),
    ).toEqual(['layer|Domain']);
    expect<unknown>(layersHolding(model, block('Sales.Pricing.Quote'))).toEqual(
      ['layer|Pricing'],
    );
    expect<unknown>(
      layersHolding(model, block('Sales.Pricing.Quote Row')),
    ).toEqual(['layer|Pricing']);
    expect<unknown>(
      layersHolding(model, block('Sales.Pricing.Rules.Rule')),
    ).toEqual(['layer|Pricing']);
    expect<unknown>(layersHolding(model, block('SalesReports.Report'))).toEqual(
      [],
    );
  });

  it('takes a namespace layer for no direct layer of the type that names it: its nested blocks take a direct layer above them first', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Marker', {
          annotations: [onNamespace('Namespace'), aggregate()],
        })
        .type('T:Sales.Marker+Middle', {
          annotations: [layer('Direct'), entity()],
        })
        .type('T:Sales.Marker+Middle+Inner', { annotations: [valueObject()] })
        .type('T:Sales.Marker+Plain', { annotations: [valueObject()] })
        .type('T:Sales.Other', { annotations: [valueObject()] }),
    ]);

    expect<unknown>(layersHolding(model, block('Sales.Other'))).toEqual([
      'layer|Namespace',
    ]);
    expect<unknown>(layersHolding(model, block('Sales.Marker'))).toEqual([
      'layer|Namespace',
    ]);
    expect<unknown>(layersHolding(model, block('Sales.Marker Plain'))).toEqual([
      'layer|Namespace',
    ]);
    expect<unknown>(
      layersHolding(model, block('Sales.Marker Middle Inner')),
    ).toEqual(['layer|Direct']);
  });

  it('ignores a namespace layer on a nested type whole, with a warning sourced at the type: it names no layer for the namespace nor for the nested type, which takes what the other levels give', () => {
    const built = buildFrom([
      artifact('Sales')
        .type('T:Sales.Outer', { annotations: [layer('Direct'), aggregate()] })
        .type('T:Sales.Outer+Marker', {
          annotations: [onNamespace('Nested namespace'), entity()],
        })
        .type('T:Sales.Outer+Marker+Inner', { annotations: [valueObject()] })
        .type('T:Sales.Plain', { annotations: [aggregate()] })
        .type('T:Sales.Plain+Marker', {
          annotations: [onNamespace('Other nested namespace'), entity()],
        })
        .type('T:Sales.Other', { annotations: [valueObject()] }),
    ]);
    const { model } = built;

    expect<unknown>(ids(model.layers)).toEqual(['layer|Direct']);
    expect<unknown>(layersHolding(model, block('Sales.Other'))).toEqual([]);
    expect<unknown>(layersHolding(model, block('Sales.Plain'))).toEqual([]);
    expect<unknown>(layersHolding(model, block('Sales.Plain Marker'))).toEqual(
      [],
    );
    expect<unknown>(layersHolding(model, block('Sales.Outer Marker'))).toEqual([
      'layer|Direct',
    ]);
    expect<unknown>(
      layersHolding(model, block('Sales.Outer Marker Inner')),
    ).toEqual(['layer|Direct']);
    expect<unknown>(built.diagnostics).toEqual([
      {
        level: 'warning',
        message:
          'T:Sales.Outer+Marker: Layer("Nested namespace", ApplyOnNamespace) on a nested type is ignored',
        source: expect.objectContaining({ path: 'Sales/Sales.cs' }),
      },
      {
        level: 'warning',
        message:
          'T:Sales.Plain+Marker: Layer("Other nested namespace", ApplyOnNamespace) on a nested type is ignored',
        source: expect.objectContaining({ path: 'Sales/Sales.cs' }),
      },
    ]);
  });

  it('says nothing of a namespace layer on a nested type an exclusion reaches, nor checks the name of one it ignores', () => {
    const built = buildFrom([
      artifact('Sales')
        .type('T:Sales.Hidden', { annotations: [excludeFromScan()] })
        .type('T:Sales.Hidden+Marker', {
          annotations: [onNamespace('Hidden namespace')],
        })
        .type('T:Sales.Outer', { annotations: [aggregate()] })
        .type('T:Sales.Outer+Marker', {
          annotations: [onNamespace('No.Element|name')],
        }),
    ]);

    expect<unknown>(built.model.layers).toEqual([]);
    expect<unknown>(
      built.diagnostics.map(({ level, message }) => [level, message]),
    ).toEqual([
      [
        'warning',
        'T:Sales.Outer+Marker: Layer("No.Element|name", ApplyOnNamespace) on a nested type is ignored',
      ],
    ]);
  });

  it('keeps a namespace layer within the artifact that names it, and gives the rest of an artifact its own layer: direct, then namespace, then artifact', () => {
    const { model } = buildFrom([
      artifact('Sales.Domain', { annotations: [layer('Domain')] })
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .type('T:Sales.Pricing.Marker', {
          annotations: [onNamespace('Pricing')],
        })
        .type('T:Sales.Pricing.Quote', { annotations: [valueObject()] })
        .type('T:Sales.Pricing.Special', {
          annotations: [layer('Special'), valueObject()],
        }),
      artifact('Sales.Adapters', { dependsOn: ['A:Sales.Domain'] })
        .type('T:Sales.Pricing.SqlQuotes', { annotations: [repository()] })
        .type('T:Sales.Pricing.Sub.SqlRules', { annotations: [repository()] }),
    ]);

    expect<unknown>(layersHolding(model, block('Sales.Order'))).toEqual([
      'layer|Domain',
    ]);
    expect<unknown>(layersHolding(model, block('Sales.Pricing.Quote'))).toEqual(
      ['layer|Pricing'],
    );
    expect<unknown>(
      layersHolding(model, block('Sales.Pricing.Special')),
    ).toEqual(['layer|Special']);
    expect<unknown>(
      layersHolding(model, block('Sales.Pricing.SqlQuotes')),
    ).toEqual([]);
    expect<unknown>(
      layersHolding(model, block('Sales.Pricing.Sub.SqlRules')),
    ).toEqual([]);
  });

  it('lets the first of two types naming different layers for one namespace win, with one diagnostic; the same layer named twice is no conflict', () => {
    const built = buildFrom([
      artifact('Sales')
        .type('T:Sales.Orders.First', {
          annotations: [onNamespace('Domain'), aggregate()],
        })
        .type('T:Sales.Orders.Second', {
          annotations: [onNamespace('Application'), entity()],
        })
        .type('T:Sales.Orders.Second+Inner', { annotations: [valueObject()] })
        .type('T:Sales.Orders.Third', {
          annotations: [onNamespace('Application'), entity()],
        })
        .type('T:Sales.Pricing.Quote', {
          annotations: [onNamespace('Pricing'), valueObject()],
        })
        .type('T:Sales.Pricing.Rule', {
          annotations: [onNamespace('Pricing'), valueObject()],
        }),
    ]);

    for (const name of ['First', 'Second', 'Second Inner', 'Third'])
      expect<unknown>([
        name,
        layersHolding(built.model, block(`Sales.Orders.${name}`)),
      ]).toEqual([name, ['layer|Domain']]);
    expect<unknown>(layerNames(built)).toEqual(['Domain', 'Pricing']);
    expect<unknown>(messages(built, 'info')).toEqual([
      'T:Sales.Orders.Second names the layer "Application" for the namespace Sales.Orders, which has the layer "Domain" of T:Sales.Orders.First, which came first; ignored',
      'T:Sales.Orders.Third names the layer "Application" for the namespace Sales.Orders, which has the layer "Domain" of T:Sales.Orders.First, which came first; ignored',
    ]);
  });

  it('writes one layer per name, whatever names it, sourced at the first annotation naming it in scan order: the artifact before its types, artifacts as the manifest lists them', () => {
    const { model } = buildFrom([
      artifact('Sales.Domain', { annotations: [layer('Domain')] })
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .type('T:Sales.Quote', {
          annotations: [layer('Pricing'), valueObject()],
          file: 'Sales.Domain/Quote.cs',
        }),
      artifact('Sales.More')
        .type('T:Sales.More.Line', {
          annotations: [layer('Domain'), entity()],
        })
        .type('T:Sales.More.Pricing.Marker', {
          annotations: [onNamespace('Pricing')],
        })
        .type('T:Sales.More.Pricing.Rule', { annotations: [valueObject()] }),
    ]);

    expect<unknown>(model.layers).toEqual([
      {
        id: 'layer|Domain',
        name: 'Domain',
        definition: null,
        source: { path: 'Sales.Domain', startLine: null, endLine: null },
      },
      {
        id: 'layer|Pricing',
        name: 'Pricing',
        definition: null,
        source: { path: 'Sales.Domain/Quote.cs', startLine: 4, endLine: 4 },
      },
    ]);
    expect<unknown>(
      model.relations.filter((r) => r.kind === 'layer_contains_block'),
    ).toEqual([
      {
        kind: 'layer_contains_block',
        from: 'layer|Domain',
        to: block('Sales.More.Line'),
      },
      {
        kind: 'layer_contains_block',
        from: 'layer|Domain',
        to: block('Sales.Order'),
      },
      {
        kind: 'layer_contains_block',
        from: 'layer|Pricing',
        to: block('Sales.More.Pricing.Rule'),
      },
      {
        kind: 'layer_contains_block',
        from: 'layer|Pricing',
        to: block('Sales.Quote'),
      },
    ]);
  });

  it('sources a layer at the first annotation naming it even when that one reaches no block, and writes no layer that reaches none', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Marker', {
          annotations: [layer('Domain')],
          file: 'Sales/Marker.cs',
        })
        .type('T:Sales.Unused', { annotations: [layer('Unused')] })
        .type('T:Sales.Empty.Marker', { annotations: [onNamespace('Empty')] })
        .type('T:Sales.Order', {
          annotations: [layer('Domain'), aggregate()],
          file: 'Sales/Order.cs',
        })
        .type('T:Sales.Plain', { annotations: [valueObject()] }),
    ]);

    expect<unknown>(model.layers.map((l) => [l.name, l.source.path])).toEqual([
      ['Domain', 'Sales/Marker.cs'],
    ]);
    expect<unknown>(layersHolding(model, block('Sales.Plain'))).toEqual([]);
  });

  it('sources the layer of an artifact at its root directory, the repository root as a dot, and nowhere when the artifact has none: never at a block, its own or of another artifact', () => {
    const layered = (name: string, layerName: string) =>
      artifact(name, { annotations: [layer(layerName)] })
        .type(`T:${name}.Order`, {
          annotations: [aggregate()],
          file: `src/${name}/Orders/Order.cs`,
        })
        .build();
    const marker = artifact('Marker', {
      annotations: [layer('Shared')],
    }).build();
    const other = artifact('Other')
      .type('T:Other.Thing', {
        annotations: [layer('Shared'), valueObject()],
        file: 'src/Other/Thing.cs',
      })
      .build();
    const { model } = buildFiles([
      rootedAt(null, layered('Unrooted', 'Unknown place')),
      rootedAt('.', layered('Dotted', 'Root as the C# parser says it')),
      rootedAt('', layered('Empty', 'Root as the Java parser says it')),
      rootedAt(null, marker),
      other,
    ]);

    expect<unknown>(model.layers.map((l) => [l.name, l.source])).toEqual([
      ['Root as the C# parser says it', directory('.')],
      ['Root as the Java parser says it', directory('.')],
      ['Shared', directory('')],
      ['Unknown place', directory('')],
    ]);
  });

  it('ignores a layer whose name is no element name, with a diagnostic, and looks further: on a type, for a namespace and on the artifact', () => {
    const built = buildFrom([
      artifact('Sales', { annotations: [layer('Of.Artifact')] })
        .type('T:Sales.Order', {
          annotations: [layer('Domain.Core'), aggregate()],
        })
        .type('T:Sales.Orders.Marker', { annotations: [onNamespace('A|B')] })
        .type('T:Sales.Orders.Line', { annotations: [entity()] })
        .type('T:Sales.Orders.Note', {
          annotations: [layer(' Padded'), entity()],
        })
        .type('T:Sales.Marker', { annotations: [onNamespace('Namespace')] }),
    ]);

    expect<unknown>(layersHolding(built.model, block('Sales.Order'))).toEqual([
      'layer|Namespace',
    ]);
    expect<unknown>(
      layersHolding(built.model, block('Sales.Orders.Line')),
    ).toEqual(['layer|Namespace']);
    expect<unknown>(
      layersHolding(built.model, block('Sales.Orders.Note')),
    ).toEqual(['layer|Namespace']);
    expect<unknown>(layerNames(built)).toEqual(['Namespace']);
    expect<unknown>(
      built.diagnostics.filter((d) => d.level === 'info'),
    ).toEqual([
      {
        level: 'info',
        message:
          "A:Sales: the layer name \"Of.Artifact\" is no element name (padded, or with '.' or '|'); ignored",
        source: { path: 'Sales', startLine: null, endLine: null },
      },
      expect.objectContaining({
        message:
          "T:Sales.Order: the layer name \"Domain.Core\" is no element name (padded, or with '.' or '|'); ignored",
      }),
      expect.objectContaining({
        message:
          "T:Sales.Orders.Marker: the layer name \"A|B\" is no element name (padded, or with '.' or '|'); ignored",
      }),
      expect.objectContaining({
        message:
          "T:Sales.Orders.Note: the layer name \" Padded\" is no element name (padded, or with '.' or '|'); ignored",
      }),
    ]);
  });

  it('ignores a namespace layer named in the global namespace, with a diagnostic: it reaches no block and is no source of the layer', () => {
    const built = buildFrom([
      artifact('Sales')
        .type('T:Marker', { annotations: [onNamespace('Everything')] })
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .type('T:Sales.Quote', {
          annotations: [layer('Everything'), valueObject()],
          file: 'Sales/Quote.cs',
        }),
    ]);

    expect<unknown>(layersHolding(built.model, block('Sales.Order'))).toEqual(
      [],
    );
    expect<unknown>(
      built.model.layers.map((l) => [l.name, l.source.path]),
    ).toEqual([['Everything', 'Sales/Quote.cs']]);
    expect<unknown>(messages(built, 'info')).toEqual([
      'T:Marker names the layer "Everything" for the global namespace, which no layer reaches; ignored',
    ]);
  });

  it('takes an annotation that loses a namespace conflict for no source of the layer it names', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Orders.First', { annotations: [onNamespace('Domain')] })
        .type('T:Sales.Orders.Loser', {
          annotations: [onNamespace('Application')],
          file: 'Sales/Loser.cs',
        })
        .type('T:Sales.Handlers.Handler', {
          annotations: [layer('Application'), domainService()],
          file: 'Sales/Handler.cs',
        }),
    ]);

    expect<unknown>(model.layers.map((l) => [l.name, l.source.path])).toEqual([
      ['Application', 'Sales/Handler.cs'],
    ]);
  });

  it('lets each of two artifacts name its own layer for a namespace both declare, with no diagnostic', () => {
    const built = buildFrom([
      artifact('Sales.Domain')
        .type('T:Sales.Orders.Marker', { annotations: [onNamespace('Domain')] })
        .type('T:Sales.Orders.Order', { annotations: [aggregate()] }),
      artifact('Sales.Adapters')
        .type('T:Sales.Orders.AdapterMarker', {
          annotations: [onNamespace('Adapters')],
        })
        .type('T:Sales.Orders.SqlOrders', { annotations: [repository()] }),
    ]);

    expect<unknown>(
      layersHolding(built.model, block('Sales.Orders.Order')),
    ).toEqual(['layer|Domain']);
    expect<unknown>(
      layersHolding(built.model, block('Sales.Orders.SqlOrders')),
    ).toEqual(['layer|Adapters']);
    expect<unknown>(built.diagnostics).toEqual([]);
  });

  it('gives a generic nested block the layer of its outer type', () => {
    const { model } = buildFrom([
      artifact('Sales')
        .type('T:Sales.Outer`1', {
          annotations: [layer('Domain')],
          typeParameters: [typeParameter('T', 0)],
        })
        .type('T:Sales.Outer`1+Box`1', {
          annotations: [valueObject()],
          typeParameters: [typeParameter('U', 0)],
        }),
    ]);

    expect<unknown>(layersHolding(model, block('Sales.Outer Box'))).toEqual([
      'layer|Domain',
    ]);
  });

  it('puts a Java block in the layer its own type names, and no other block of its package: the Java annotation speaks for no namespace', () => {
    const { model } = buildFrom(
      [
        artifact('shop')
          .type('T:shop.Order', {
            annotations: [
              javaAnnotation('AggregateRoot'),
              javaAnnotation('Layer', {
                value: 'Domain',
                ApplyOnNamespace: true,
              }),
            ],
          })
          .type('T:shop.Money', {
            annotations: [javaAnnotation('ValueObject')],
          }),
      ],
      {},
      'java',
    );

    expect<unknown>(ids(model.layers)).toEqual(['layer|Domain']);
    expect<unknown>(layersHolding(model, block('shop.Order'))).toEqual([
      'layer|Domain',
    ]);
    expect<unknown>(layersHolding(model, block('shop.Money'))).toEqual([]);
  });

  it('gives one output for one input, the layers sorted by id', () => {
    const build = () => [
      artifact('Sales')
        .type('T:Sales.Zed', { annotations: [layer('Zed'), valueObject()] })
        .type('T:Sales.Alpha', { annotations: [layer('Alpha'), aggregate()] })
        .type('T:Sales.Beta', { annotations: [layer('Alpha'), entity()] }),
    ];
    const first = buildFrom(build());

    expect<unknown>(first).toEqual(buildFrom(build()));
    expect<unknown>(ids(first.model.layers)).toEqual([
      'layer|Alpha',
      'layer|Zed',
    ]);
    expect<unknown>(first.model.relations).toEqual(
      [...first.model.relations].sort(byRelation),
    );
  });
});

describe('14. libraries and deployable units', () => {
  it('makes a library of an artifact with the library annotation alone, named by it, else as the build names the artifact, holding the blocks the artifact declares', () => {
    const { model } = buildFrom([
      artifact('MyCompany.Sales.Domain', { annotations: [library()] })
        .type('T:Sales.Order', { annotations: [aggregate()] })
        .type('T:Sales.Order+Line', { annotations: [entity()] })
        .type('T:Sales.Plain'),
      artifact('MyCompany.Sales.Pricing', {
        annotations: [library('Pricing kit')],
        dependsOn: ['A:MyCompany.Sales.Domain'],
      }).type('T:Sales.Pricing.Quote', { annotations: [valueObject()] }),
      artifact('MyCompany.Sales.Plain').type('T:Sales.Other.Thing', {
        annotations: [valueObject()],
      }),
    ]);

    expect<unknown>(model.libraries).toEqual([
      {
        id: 'library|MyCompany.Sales.Domain',
        name: 'MyCompany.Sales.Domain',
        definition: null,
        source: directory('MyCompany.Sales.Domain'),
      },
      {
        id: 'library|Pricing kit',
        name: 'Pricing kit',
        definition: null,
        source: directory('MyCompany.Sales.Pricing'),
      },
    ]);
    expect<unknown>(
      blocksOfLibrary(model, 'library|MyCompany.Sales.Domain'),
    ).toEqual([
      'building_block|Sales.Order',
      'building_block|Sales.Order Line',
    ]);
    expect<unknown>(blocksOfLibrary(model, 'library|Pricing kit')).toEqual([
      'building_block|Sales.Pricing.Quote',
    ]);
    expect<unknown>(model.deployableUnits).toEqual([]);
  });

  it('has a module embed each library a project that declares its blocks depends on, once, whether it uses it or not, and no parent module', () => {
    const { model } = buildFrom([
      artifact('Kit', { annotations: [library()] }).type('T:Kit.Money', {
        annotations: [valueObject()],
      }),
      artifact('Audit', {
        annotations: [library()],
        dependsOn: ['A:Kit'],
      }).type('T:Audit.Entry', { annotations: [entity()] }),
      artifact('Plain').type('T:Plain.Thing', {
        annotations: [valueObject()],
      }),
      artifact('Shop', { dependsOn: ['A:Audit', 'A:Plain', 'A:Outside'] })
        .type('T:Shop.Orders.Order', { annotations: [aggregate()] })
        .type('T:Shop.Orders.Line', { annotations: [entity()] })
        .type('T:Shop.Stock.Item', { annotations: [entity()] }),
      artifact('Shop.Sql', { dependsOn: ['A:Kit', 'A:Audit'] }).type(
        'T:Shop.Orders.SqlOrders',
        { annotations: [repository()] },
      ),
    ]);

    expect<unknown>(
      model.modules.map(({ id }) => [id, librariesEmbeddedBy(model, id)]),
    ).toEqual([
      ['module|Audit', ['library|Kit']],
      ['module|Kit', []],
      ['module|Plain', []],
      ['module|Shop', []],
      ['module|Shop.Orders', ['library|Audit', 'library|Kit']],
      ['module|Shop.Stock', ['library|Audit']],
    ]);
  });

  it('has no module embed a library that is not written', () => {
    const { model } = buildFrom([
      artifact('Empty', { annotations: [library()] }).type('T:Empty.Plain'),
      artifact('Excluded', {
        annotations: [library(), excludeFromScan()],
      }).type('T:Excluded.Money', { annotations: [valueObject()] }),
      artifact('Shop', { dependsOn: ['A:Empty', 'A:Excluded'] }).type(
        'T:Shop.Order',
        { annotations: [aggregate()] },
      ),
    ]);

    expect<unknown>(librariesEmbeddedBy(model, 'module|Shop')).toEqual([]);
  });

  it('writes no library that holds no block, whether it declares none or the settings drop them all, and such a one takes no id', () => {
    const built = buildFrom(
      [
        artifact('Empty', { annotations: [library('Kit')] }).type(
          'T:Sales.Plain',
        ),
        artifact('Technical', { annotations: [library('Kit')] }).type(
          'T:Technical.Bus',
          { annotations: [domainService()] },
        ),
        artifact('Sales', { annotations: [library('Kit')] }).type(
          'T:Sales.Order',
          { annotations: [aggregate()] },
        ),
      ],
      { namespacesToExclude: ['Technical'] },
    );

    expect<unknown>(
      built.model.libraries.map((l) => [l.id, l.source.path]),
    ).toEqual([['library|Kit', 'Sales']]);
    expect<unknown>(blocksOfLibrary(built.model, 'library|Kit')).toEqual([
      'building_block|Sales.Order',
    ]);
    expect<unknown>(built.diagnostics).toEqual([
      {
        level: 'info',
        message:
          'T:Technical.Bus is in namespace Technical, which maps to no module; dropped',
        source: { path: 'Technical/Technical.cs', startLine: 2, endLine: 2 },
      },
      {
        level: 'debug',
        message: 'A:Empty: library with no building block; not written',
        source: directory('Empty'),
      },
      {
        level: 'debug',
        message: 'A:Technical: library with no building block; not written',
        source: directory('Technical'),
      },
    ]);
  });

  it('writes no library whose only block lost its id to an earlier one', () => {
    const built = buildFrom([
      artifact('First').type('T:Sales.Order', { annotations: [aggregate()] }),
      artifact('Second', { annotations: [library()] }).type('T:Sales.Order', {
        annotations: [aggregate()],
      }),
    ]);

    expect<unknown>(ids(built.model.buildingBlocks)).toEqual([
      'building_block|Sales.Order',
    ]);
    expect<unknown>(built.model.libraries).toEqual([]);
    expect<unknown>(messages(built, 'debug')).toEqual([
      'A:Second: library with no building block; not written',
    ]);
  });

  it('makes a deployable unit of an artifact with the deployable unit annotation alone, holding the modules of its own blocks and of every artifact it depends on, with the modules above them', () => {
    const { model } = buildFrom([
      artifact('Transitive').type('T:Shared.Kernel.Money', {
        annotations: [valueObject()],
      }),
      artifact('Domain', { dependsOn: ['A:Transitive'] }).type(
        'T:Sales.Orders.Order',
        { annotations: [aggregate()] },
      ),
      artifact('Unreferenced').type('T:Reports.Report', {
        annotations: [valueObject()],
      }),
      artifact('Startup', {
        annotations: [deployableUnit('Main Monolith')],
        dependsOn: ['A:Domain'],
      }).type('T:Startup.Hosting.Endpoint', { annotations: [domainService()] }),
      artifact('Tests', { dependsOn: ['A:Startup'] }).type('T:Tests.Fake', {
        annotations: [valueObject()],
      }),
    ]);

    expect<unknown>(model.deployableUnits).toEqual([
      {
        id: 'deployable_unit|Main Monolith',
        name: 'Main Monolith',
        definition: null,
        source: directory('Startup'),
      },
    ]);
    expect<unknown>(
      modulesOfUnit(model, 'deployable_unit|Main Monolith'),
    ).toEqual([
      'module|Sales',
      'module|Sales.Orders',
      'module|Shared',
      'module|Shared.Kernel',
      'module|Startup',
      'module|Startup.Hosting',
    ]);
    expect<unknown>(model.libraries).toEqual([]);
  });

  it('builds into a deployable unit the modules of a unit it depends on', () => {
    const { model } = buildFrom([
      artifact('Billing', { annotations: [deployableUnit()] }).type(
        'T:Billing.Invoice',
        { annotations: [aggregate()] },
      ),
      artifact('Shop', {
        annotations: [deployableUnit()],
        dependsOn: ['A:Billing'],
      }).type('T:Shop.Cart', { annotations: [aggregate()] }),
    ]);

    expect<unknown>(modulesOfUnit(model, 'deployable_unit|Billing')).toEqual([
      'module|Billing',
    ]);
    expect<unknown>(modulesOfUnit(model, 'deployable_unit|Shop')).toEqual([
      'module|Billing',
      'module|Shop',
    ]);
  });

  it('builds into each of two units that depend on one another the modules of both', () => {
    const { model } = buildFrom([
      artifact('Billing', {
        annotations: [deployableUnit()],
        dependsOn: ['A:Shop'],
      }).type('T:Billing.Invoice', { annotations: [aggregate()] }),
      artifact('Shop', {
        annotations: [deployableUnit()],
        dependsOn: ['A:Billing'],
      }).type('T:Shop.Cart', { annotations: [aggregate()] }),
    ]);

    expect<unknown>(modulesOfUnit(model, 'deployable_unit|Billing')).toEqual([
      'module|Billing',
      'module|Shop',
    ]);
    expect<unknown>(modulesOfUnit(model, 'deployable_unit|Shop')).toEqual([
      'module|Billing',
      'module|Shop',
    ]);
  });

  it('leaves an excluded artifact no id to take', () => {
    const built = buildFrom([
      artifact('Generated', {
        annotations: [excludeFromScan(), deployableUnit('Shop')],
      }),
      artifact('Startup', { annotations: [deployableUnit('Shop')] }),
    ]);

    expect<unknown>(
      built.model.deployableUnits.map((u) => [u.id, u.source.path]),
    ).toEqual([['deployable_unit|Shop', 'Startup']]);
    expect<unknown>(built.diagnostics).toEqual([]);
  });

  it('takes the first of two library or two deployable unit annotations on one artifact', () => {
    const built = buildFrom([
      artifact('Sales', {
        annotations: [
          library('First kit'),
          library('Second kit'),
          deployableUnit('First host'),
          deployableUnit('Second host'),
        ],
      }).type('T:Sales.Order', { annotations: [aggregate()] }),
    ]);

    expect<unknown>(ids(built.model.libraries)).toEqual(['library|First kit']);
    expect<unknown>(ids(built.model.deployableUnits)).toEqual([
      'deployable_unit|First host',
    ]);
    expect<unknown>(built.diagnostics).toEqual([]);
  });

  it('writes a deployable unit that holds no module, named as the build names the artifact when the annotation names none', () => {
    const { model } = buildFrom([
      artifact('MyCompany.Startup', { annotations: [deployableUnit()] }).type(
        'T:Startup.Program',
      ),
    ]);

    expect<unknown>(model.deployableUnits).toEqual([
      {
        id: 'deployable_unit|MyCompany.Startup',
        name: 'MyCompany.Startup',
        definition: null,
        source: directory('MyCompany.Startup'),
      },
    ]);
    expect<unknown>(model.relations).toEqual([]);
  });

  it('makes an artifact with both annotations a library and a deployable unit', () => {
    const { model } = buildFrom([
      artifact('Sales', {
        annotations: [library(), deployableUnit('Shop')],
      }).type('T:Sales.Order', { annotations: [aggregate()] }),
    ]);

    expect<unknown>(ids(model.libraries)).toEqual(['library|Sales']);
    expect<unknown>(ids(model.deployableUnits)).toEqual([
      'deployable_unit|Shop',
    ]);
    expect<unknown>(blocksOfLibrary(model, 'library|Sales')).toEqual([
      'building_block|Sales.Order',
    ]);
    expect<unknown>(modulesOfUnit(model, 'deployable_unit|Shop')).toEqual([
      'module|Sales',
    ]);
  });

  it('keeps the first of two artifacts with one library or unit id, in manifest order, with a diagnostic', () => {
    const built = buildFrom([
      artifact('First', {
        annotations: [library('Kit'), deployableUnit('Shop')],
      }).type('T:First.Order', { annotations: [aggregate()] }),
      artifact('Second', {
        annotations: [library('Kit'), deployableUnit('Shop')],
      }).type('T:Second.Quote', { annotations: [valueObject()] }),
    ]);

    expect<unknown>(built.model.libraries.map((l) => l.source.path)).toEqual([
      'First',
    ]);
    expect<unknown>(
      built.model.deployableUnits.map((u) => u.source.path),
    ).toEqual(['First']);
    expect<unknown>(blocksOfLibrary(built.model, 'library|Kit')).toEqual([
      'building_block|First.Order',
    ]);
    expect<unknown>(modulesOfUnit(built.model, 'deployable_unit|Shop')).toEqual(
      ['module|First'],
    );
    expect<unknown>(built.diagnostics).toEqual([
      {
        level: 'info',
        message:
          'A:Second has the id library|Kit of A:First, which came first; dropped',
        source: directory('Second'),
      },
      {
        level: 'info',
        message:
          'A:Second has the id deployable_unit|Shop of A:First, which came first; dropped',
        source: directory('Second'),
      },
    ]);
  });

  it("gives way to the artifact's name when the annotation's is no artifact name, with a diagnostic", () => {
    const built = buildFrom([
      artifact('Sales', {
        annotations: [library('Kit|One'), deployableUnit(' Shop')],
      }).type('T:Sales.Order', { annotations: [aggregate()] }),
    ]);

    expect<unknown>(ids(built.model.libraries)).toEqual(['library|Sales']);
    expect<unknown>(ids(built.model.deployableUnits)).toEqual([
      'deployable_unit|Sales',
    ]);
    expect<unknown>(built.diagnostics).toEqual([
      {
        level: 'info',
        message:
          "A:Sales: the library name \"Kit|One\" is no artifact name (empty, padded, or with '|'); the artifact's name is used",
        source: directory('Sales'),
      },
      {
        level: 'info',
        message:
          "A:Sales: the deployable unit name \" Shop\" is no artifact name (empty, padded, or with '|'); the artifact's name is used",
        source: directory('Sales'),
      },
    ]);
  });

  it('drops a library or unit whose artifact has no artifact name either, with a diagnostic', () => {
    const built = buildFrom([
      artifact('Sales|Api', {
        annotations: [library('Kit|One'), deployableUnit()],
      }).type('T:Sales.Order', { annotations: [aggregate()] }),
    ]);

    expect<unknown>(built.model.libraries).toEqual([]);
    expect<unknown>(built.model.deployableUnits).toEqual([]);
    expect<unknown>(built.diagnostics).toEqual([
      {
        level: 'info',
        message:
          "A:Sales|Api: the library name \"Kit|One\" is no artifact name (empty, padded, or with '|'); the artifact's name is used",
        source: directory('Sales|Api'),
      },
      {
        level: 'info',
        message:
          'A:Sales|Api: its name "Sales|Api" is no artifact name (empty, padded, or with \'|\'); the library is dropped',
        source: directory('Sales|Api'),
      },
      {
        level: 'info',
        message:
          'A:Sales|Api: its name "Sales|Api" is no artifact name (empty, padded, or with \'|\'); the deployable unit is dropped',
        source: directory('Sales|Api'),
      },
    ]);
  });

  it('sources a library or unit at the root directory of its artifact, nowhere when the artifact has none', () => {
    const sales = artifact('Sales', {
      annotations: [library(), deployableUnit()],
    })
      .type('T:Sales.Orders.Order', {
        annotations: [aggregate()],
        file: 'src/Sales/Orders/Order.cs',
      })
      .build();
    const startup = artifact('Startup', {
      annotations: [deployableUnit()],
    }).build();
    const { model } = buildFiles([
      rootedAt(null, sales),
      rootedAt('.', startup),
    ]);

    expect<unknown>(model.libraries.map((l) => l.source)).toEqual([
      directory(''),
    ]);
    expect<unknown>(
      model.deployableUnits.map((u) => [u.name, u.source]),
    ).toEqual([
      ['Sales', directory('')],
      ['Startup', directory('.')],
    ]);
  });

  it('gives one output for one input, libraries and units sorted by id and their relations by target', () => {
    const build = () => [
      artifact('Zed', { annotations: [library(), deployableUnit()] })
        .type('T:Zed.Last', { annotations: [valueObject()] })
        .type('T:Alpha.First', { annotations: [valueObject()] }),
      artifact('Alpha', { annotations: [library(), deployableUnit()] }).type(
        'T:Alpha.Other',
        { annotations: [valueObject()] },
      ),
    ];
    const first = buildFrom(build());

    expect<unknown>(first).toEqual(buildFrom(build()));
    expect<unknown>(ids(first.model.libraries)).toEqual([
      'library|Alpha',
      'library|Zed',
    ]);
    expect<unknown>(ids(first.model.deployableUnits)).toEqual([
      'deployable_unit|Alpha',
      'deployable_unit|Zed',
    ]);
    expect<unknown>(blocksOfLibrary(first.model, 'library|Zed')).toEqual([
      'building_block|Alpha.First',
      'building_block|Zed.Last',
    ]);
    expect<unknown>(modulesOfUnit(first.model, 'deployable_unit|Zed')).toEqual([
      'module|Alpha',
      'module|Zed',
    ]);
    expect<unknown>(first.model.relations).toEqual(
      [...first.model.relations].sort(byRelation),
    );
  });
});
