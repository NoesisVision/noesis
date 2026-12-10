import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import {
  CodeModelFile,
  type DeclarationNode,
  type Metadata,
  ParseManifest,
} from '#backend/app/scanners/code-parsers/code-model';
import type { ParsedCode } from '#backend/app/scanners/code-parsers/code-parser';
import { readMetadata } from '#backend/app/scanners/metadata-reader/metadata-reader';
import {
  type CodeArtifact,
  CodeIndex,
} from '#backend/app/scanners/system-model-builder/code/code-index';

/*
 * The metadata reader over the .NET parser's golden code model of the fixture
 * solution under code-parsers/dotnet/test/fixtures: what it reads of
 * ExcludeFromScan, Layer, IsNotSourceOfTruth, Library, DeployableUnit and a
 * delegate's Behavior, and how `CodeIndex` answers for it. The synthetic cases of the reader are in
 * section 2 of system-model-builder.spec.ts.
 */

const GOLDEN = join(
  import.meta.dir,
  '../../../../code-parsers/dotnet/test/Noesis.Parser.Tests/golden',
);

const MAIN = 'A:CSharpSyntax';
const OTHER = 'A:CSharpSyntax.OtherProject';
const LIBRARY_WITHOUT_BLOCKS = 'A:CSharpSyntax.LibraryWithoutBlocks';

const EXCLUSIONS = 'CSharpSyntax.Projection.Exclusions';
const LAYERS = 'CSharpSyntax.Projection.Layers';
const STATE = 'CSharpSyntax.Projection.State';
const DELEGATES = 'CSharpSyntax.Projection.Delegates';

async function golden(): Promise<ParsedCode> {
  const manifest = ParseManifest.parse(
    await Bun.file(join(GOLDEN, 'manifest.json')).json(),
  );
  const files = await Promise.all(
    manifest.artifacts.map(async ({ file }) =>
      CodeModelFile.parse(
        await Bun.file(
          join(GOLDEN, file.slice(file.lastIndexOf('/') + 1)),
        ).json(),
      ),
    ),
  );
  return { manifest, files };
}

const parsed = await golden();
const read = readMetadata(parsed);
const code = new CodeIndex(read.manifest, read.files);

function fileOf(artifact: string): CodeModelFile {
  const file = read.files.find(
    (candidate) => candidate.artifact.id === artifact,
  );
  if (file === undefined) throw new Error(`No file of ${artifact}.`);
  return file;
}

function metadataOf(id: string, artifact: string = MAIN): Metadata | null {
  return fileOf(artifact).metadata?.find((entry) => entry.node === id) ?? null;
}

function node(id: string, artifact: string = MAIN): DeclarationNode {
  const found = fileOf(artifact).nodes.find((candidate) => candidate.id === id);
  if (found === undefined) throw new Error(`No node ${id} in ${artifact}.`);
  return found;
}

describe('The metadata reader over the C# fixture', () => {
  it('writes metadata the code model schema accepts, and leaves the parsed code as it was', () => {
    for (const file of read.files) {
      expect<unknown>(CodeModelFile.safeParse(file).success).toBe(true);
    }
    expect<unknown>(parsed.files.map((file) => file.metadata)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect<unknown>(readMetadata(read)).toBe(read);
  });

  describe('ExcludeFromScan', () => {
    it('marks a type, a method, a property and a field as excluded themselves', () => {
      const holder = `${EXCLUSIONS}.BlockWithExcludedMembers`;

      expect<unknown>(metadataOf(`T:${EXCLUSIONS}.ExcludedBlock`)).toEqual({
        node: `T:${EXCLUSIONS}.ExcludedBlock`,
        roles: [
          { kind: 'buildingBlock', blockKind: 'domain_service', name: null },
        ],
        definition: null,
        excluded: 'self',
      });
      // A member whose only annotation is the exclusion has an entry with no role.
      for (const member of [
        `M:${holder}#ExcludedBehavior()`,
        `P:${holder}.ExcludedState`,
        `F:${holder}._excludedCollaborator`,
      ]) {
        expect<unknown>(metadataOf(member)).toEqual({
          node: member,
          roles: [],
          definition: null,
          excluded: 'self',
        });
      }
    });

    it('marks the type that excludes its namespace, and no other type of that namespace', () => {
      const namespace = `${EXCLUSIONS}.ExcludedByNamespace`;

      expect<unknown>(
        metadataOf(`T:${namespace}.ExcludesItsNamespace`)?.excluded,
      ).toBe('namespace');
      expect<unknown>(
        metadataOf(`T:${namespace}.BlockInExcludedNamespace`),
      ).toEqual({
        node: `T:${namespace}.BlockInExcludedNamespace`,
        roles: [
          { kind: 'buildingBlock', blockKind: 'value_object', name: null },
        ],
        definition: null,
      });
    });
  });

  /*
   * No project of the fixture is excluded as a whole. The parser writes an
   * assembly attribute as it writes one on a type, so the annotation here is
   * the one it wrote for a type, put on an artifact it parsed.
   */
  it('reads ExcludeFromScan on an assembly as the exclusion of the artifact, which then declares nothing', () => {
    const annotation = parsed.files
      .find(({ artifact }) => artifact.id === MAIN)!
      .nodes.find((n) => n.id === `T:${EXCLUSIONS}.ExcludedDataBlock`)!
      .annotations.find(
        ({ type }) =>
          type.kind === 'named' &&
          type.type === 'T:NoesisVision.Annotations.ExcludeFromScanAttribute',
      )!;
    const excluded = readMetadata({
      manifest: parsed.manifest,
      files: parsed.files.map((file) =>
        file.artifact.id === OTHER
          ? {
              ...file,
              artifact: {
                ...file.artifact,
                annotations: [...file.artifact.annotations, annotation],
              },
            }
          : file,
      ),
    });
    const other = excluded.files.find(({ artifact }) => artifact.id === OTHER);
    const index = new CodeIndex(excluded.manifest, excluded.files);

    expect<unknown>(
      other?.metadata?.find(({ node }) => node === OTHER),
    ).toMatchObject({ node: OTHER, excluded: 'self' });
    expect<unknown>(
      index.artifacts().find(({ id }) => id === OTHER),
    ).toMatchObject({
      library: null,
      deployableUnit: null,
      layer: null,
      excluded: true,
    });
    expect<unknown>(
      index.typesOf(index.artifacts().find(({ id }) => id === OTHER)!).length,
    ).toBeGreaterThan(0);
    expect<unknown>(
      index
        .typesOf(index.artifacts().find(({ id }) => id === OTHER)!)
        .every((type) => index.isExcluded(type)),
    ).toBe(true);
  });

  describe('Layer', () => {
    it('reads the name and the scope: the type itself, or its namespace with ApplyOnNamespace', () => {
      expect<unknown>(metadataOf(`T:${LAYERS}.BlockWithDirectLayer`)).toEqual({
        node: `T:${LAYERS}.BlockWithDirectLayer`,
        roles: [
          { kind: 'buildingBlock', blockKind: 'domain_service', name: null },
        ],
        definition: null,
        layer: { name: 'Direct', scope: 'self' },
      });
      expect<unknown>(
        metadataOf(`T:${LAYERS}.WithNamespaceLayer.DeclaresNamespaceLayer`)
          ?.layer,
      ).toEqual({ name: 'Namespace', scope: 'namespace' });
      expect<unknown>(
        metadataOf(`T:${LAYERS}.BlockWithDirectLayer+NestedWithOwnLayer`)
          ?.layer,
      ).toEqual({ name: 'Nested own', scope: 'self' });
    });

    it('reads a layer on a type that is no block, with no role', () => {
      expect<unknown>(
        metadataOf(`T:${LAYERS}.OuterWithLayerThatIsNoBlock`),
      ).toEqual({
        node: `T:${LAYERS}.OuterWithLayerThatIsNoBlock`,
        roles: [],
        definition: null,
        layer: { name: 'Outer that is no block', scope: 'self' },
      });
      const marker = `T:${LAYERS}.WithNamespaceLayer.WithNearerNamespaceLayer.NearerNamespaceLayerMarkerThatIsNoBlock`;
      expect<unknown>(metadataOf(marker)).toEqual({
        node: marker,
        roles: [],
        definition: null,
        layer: { name: 'Nearer namespace', scope: 'namespace' },
      });
    });

    it('writes only what the type itself says: a block a layer reaches from outside has none', () => {
      for (const id of [
        `T:${LAYERS}.BlockInNoLayer`,
        `T:${LAYERS}.BlockWithDirectLayer+NestedTakesOuterLayer`,
        `T:${LAYERS}.WithNamespaceLayer.BlockUnderNamespaceLayer`,
      ]) {
        expect<unknown>(metadataOf(id)?.roles).toHaveLength(1);
        expect<unknown>(metadataOf(id)).not.toHaveProperty('layer');
      }
    });
  });

  describe('IsNotSourceOfTruth', () => {
    it('marks a class, a struct, a property and a field', () => {
      const members = `${STATE}.NotSourceOfTruthMembers`;

      expect<unknown>(metadataOf(`T:${STATE}.NotSourceOfTruthType`)).toEqual({
        node: `T:${STATE}.NotSourceOfTruthType`,
        roles: [
          { kind: 'buildingBlock', blockKind: 'value_object', name: null },
        ],
        definition: null,
        sourceOfTruth: false,
      });
      expect<unknown>(
        metadataOf(`T:${STATE}.NotSourceOfTruthStruct`)?.sourceOfTruth,
      ).toBe(false);
      for (const member of [
        `P:${members}.CopiedProperty`,
        `F:${members}.CopiedField`,
      ]) {
        expect<unknown>(metadataOf(member)).toEqual({
          node: member,
          roles: [],
          definition: null,
          sourceOfTruth: false,
        });
      }
    });

    it('marks the property of a positional record parameter annotated [property: IsNotSourceOfTruth]', () => {
      const record = `${STATE}.NotSourceOfTruthPositional`;

      expect<unknown>(metadataOf(`P:${record}.Copied`)).toEqual({
        node: `P:${record}.Copied`,
        roles: [],
        definition: null,
        sourceOfTruth: false,
      });
      expect<unknown>(metadataOf(`P:${record}.Own`)).toBe(null);
      expect<unknown>(metadataOf(`T:${record}`)).not.toHaveProperty(
        'sourceOfTruth',
      );
    });
  });

  describe('the artifact', () => {
    it('gets the first entry of its file: a deployable unit with its name', () => {
      expect<unknown>(fileOf(MAIN).metadata?.[0]).toEqual({
        node: MAIN,
        roles: [{ kind: 'deployableUnit', name: 'Fixture unit' }],
        definition: null,
      });
    });

    it('reads an unnamed library together with the assembly layer, whose scope is the artifact itself', () => {
      expect<unknown>(fileOf(OTHER).metadata?.[0]).toEqual({
        node: OTHER,
        roles: [{ kind: 'library', name: null }],
        definition: null,
        layer: { name: 'Assembly', scope: 'self' },
      });
    });

    it('reads a named library', () => {
      expect<unknown>(fileOf(LIBRARY_WITHOUT_BLOCKS).metadata).toEqual([
        {
          node: LIBRARY_WITHOUT_BLOCKS,
          roles: [{ kind: 'library', name: 'Named library without blocks' }],
          definition: null,
        },
      ]);
    });
  });

  describe('Behavior', () => {
    it('gives a delegate type the behavior role beside its block role', () => {
      const named = `T:${DELEGATES}.DelegateBlockWithNamedBehavior`;

      expect<unknown>(metadataOf(named)).toEqual({
        node: named,
        roles: [
          { kind: 'buildingBlock', blockKind: 'in_adapter', name: null },
          { kind: 'behavior', name: 'Named delegate behavior' },
        ],
        definition: null,
      });
      expect<unknown>(
        metadataOf(`T:${DELEGATES}.DelegateBlock`)?.roles,
      ).toEqual([
        { kind: 'buildingBlock', blockKind: 'in_adapter', name: null },
      ]);
    });
  });
});

describe('CodeIndex over the metadata of the C# fixture', () => {
  const [
    libraryWithoutBlocks,
    transitiveLibrary,
    unitWithoutModules,
    unreferencedExecutable,
    other,
    main,
  ] = code.artifacts();

  it('answers what excludes a node, null for a node nothing excludes', () => {
    const holder = `${EXCLUSIONS}.BlockWithExcludedMembers`;
    const byNamespace = `${EXCLUSIONS}.ExcludedByNamespace`;
    const causeOf = (id: string, artifact?: string) =>
      code.exclusionCauseOf(node(id, artifact))?.kind ?? null;

    expect<unknown>(causeOf(`T:${EXCLUSIONS}.ExcludedDataBlock`)).toBe('own');
    expect<unknown>(causeOf(`M:${holder}#ExcludedBehavior()`)).toBe('own');
    expect<unknown>(causeOf(`P:${holder}.ExcludedState`)).toBe('own');
    expect<unknown>(causeOf(`F:${holder}._excludedCollaborator`)).toBe('own');
    expect<unknown>(causeOf(`T:${byNamespace}.ExcludesItsNamespace`)).toBe(
      'own',
    );
    expect<unknown>(
      code.exclusionCauseOf(node(`T:${byNamespace}.BlockInExcludedNamespace`)),
    ).toEqual({
      kind: 'namespace',
      marker: `T:${byNamespace}.ExcludesItsNamespace`,
    });
    expect<unknown>(
      causeOf(`T:${EXCLUSIONS}.ExcludedBlock+NestedInExcludedBlock`),
    ).toBe('enclosing');
    expect<unknown>(
      causeOf(
        `T:${byNamespace}.OtherProjectBlockInNamespaceExcludedByMainProjectIsKept`,
        OTHER,
      ),
    ).toBe(null);
    expect<unknown>(causeOf(`T:${holder}`)).toBe(null);
    expect<unknown>(causeOf(`M:${holder}#KeptBehavior()`)).toBe(null);
    expect<unknown>(causeOf(`P:${holder}.KeptState`)).toBe(null);
    expect<unknown>(causeOf(`F:${holder}._keptCollaborator`)).toBe(null);
  });

  it('answers layerOf with what the type itself says, in each artifact by its own nodes', () => {
    const layerOf = (id: string, artifact?: string) =>
      code.layerOf(node(id, artifact));

    expect<unknown>(
      layerOf(`T:${LAYERS}.WithNamespaceLayer.DirectBeatsNamespaceLayer`),
    ).toEqual({ name: 'Direct', scope: 'self' });
    expect<unknown>(
      layerOf(
        `T:${LAYERS}.ConflictingNamespaceLayers.BSecondDeclaresNamespaceLayer`,
      ),
    ).toEqual({ name: 'Second namespace layer', scope: 'namespace' });
    expect<unknown>(
      layerOf(
        `T:${LAYERS}.NamespaceLayerFromOtherProject.DeclaresNamespaceLayerForOtherProjectOnly`,
        OTHER,
      ),
    ).toEqual({ name: 'Namespace of other project', scope: 'namespace' });
    expect<unknown>(layerOf(`T:${LAYERS}.BlockInNoLayer`)).toBe(null);
    expect<unknown>(
      layerOf(`T:${LAYERS}.WithNamespaceLayer.BlockUnderNamespaceLayer`),
    ).toBe(null);
  });

  it('answers isSourceOfTruth, true for a node nothing marks', () => {
    const members = `${STATE}.NotSourceOfTruthMembers`;
    const isSourceOfTruth = (id: string) => code.isSourceOfTruth(node(id));

    expect<unknown>(isSourceOfTruth(`T:${STATE}.NotSourceOfTruthType`)).toBe(
      false,
    );
    expect<unknown>(isSourceOfTruth(`P:${members}.CopiedProperty`)).toBe(false);
    expect<unknown>(isSourceOfTruth(`F:${members}.CopiedField`)).toBe(false);
    expect<unknown>(isSourceOfTruth(`T:${members}`)).toBe(true);
    expect<unknown>(isSourceOfTruth(`P:${members}.OwnProperty`)).toBe(true);
    expect<unknown>(isSourceOfTruth(`F:${members}.OwnField`)).toBe(true);
  });

  it('answers rolesOf with the behavior role of a delegate type', () => {
    expect<unknown>(
      code.rolesOf(
        node(`T:${DELEGATES}.DelegateBlockWithNamedBehavior`),
        'behavior',
      ),
    ).toEqual([{ kind: 'behavior', name: 'Named delegate behavior' }]);
  });

  it('lists the artifacts in manifest order, each with what its own entry says', () => {
    const root = 'code-parsers/dotnet/test/fixtures';

    expect<unknown>(code.artifacts()).toEqual([
      {
        id: LIBRARY_WITHOUT_BLOCKS,
        name: 'CSharpSyntax.LibraryWithoutBlocks',
        rootDirectory: `${root}/CSharpSyntax.LibraryWithoutBlocks`,
        library: { name: 'Named library without blocks' },
        deployableUnit: null,
        layer: null,
        excluded: false,
      },
      {
        id: 'A:CSharpSyntax.TransitiveLibrary',
        name: 'CSharpSyntax.TransitiveLibrary',
        rootDirectory: `${root}/CSharpSyntax.TransitiveLibrary`,
        library: { name: 'Named library' },
        deployableUnit: null,
        layer: null,
        excluded: false,
      },
      {
        id: 'A:CSharpSyntax.UnitWithoutModules',
        name: 'CSharpSyntax.UnitWithoutModules',
        rootDirectory: `${root}/CSharpSyntax.UnitWithoutModules`,
        library: null,
        deployableUnit: { name: 'Unit without modules' },
        layer: null,
        excluded: false,
      },
      {
        id: 'A:CSharpSyntax.UnreferencedExecutable',
        name: 'CSharpSyntax.UnreferencedExecutable',
        rootDirectory: `${root}/CSharpSyntax.UnreferencedExecutable`,
        library: null,
        deployableUnit: null,
        layer: null,
        excluded: false,
      },
      {
        id: OTHER,
        name: 'CSharpSyntax.OtherProject',
        rootDirectory: `${root}/CSharpSyntax.OtherProject`,
        library: { name: null },
        deployableUnit: null,
        layer: 'Assembly',
        excluded: false,
      },
      {
        id: MAIN,
        name: 'CSharpSyntax',
        rootDirectory: `${root}/CSharpSyntax`,
        library: null,
        deployableUnit: { name: 'Fixture unit' },
        layer: null,
        excluded: false,
      },
    ]);
  });

  it('answers artifactOf with the same object artifacts() lists', () => {
    expect<unknown>(
      code.artifactOf(node(`T:${LAYERS}.BlockWithDirectLayer`)),
    ).toBe(main);
    expect<unknown>(
      code.artifactOf(
        node(
          `T:${LAYERS}.NamespaceLayerFromOtherProject.DeclaresNamespaceLayerForOtherProjectOnly`,
          OTHER,
        ),
      ),
    ).toBe(other);
    expect<unknown>(
      code.artifactIdOf(node(`T:${LAYERS}.BlockWithDirectLayer`)),
    ).toBe(MAIN);
  });

  it('answers withSourceDependenciesOf with the artifact first, then its source dependencies and theirs, each once', () => {
    const order = (artifact: CodeArtifact | undefined) =>
      code.withSourceDependenciesOf(artifact!);

    expect<unknown>(order(libraryWithoutBlocks)).toEqual([
      libraryWithoutBlocks,
    ]);
    expect<unknown>(order(unitWithoutModules)).toEqual([unitWithoutModules]);
    expect<unknown>(order(unreferencedExecutable)).toEqual([
      unreferencedExecutable,
    ]);
    expect<unknown>(order(other)).toEqual([
      other,
      libraryWithoutBlocks,
      transitiveLibrary,
    ]);
    expect<unknown>(order(main)).toEqual([
      main,
      libraryWithoutBlocks,
      other,
      transitiveLibrary,
    ]);
    expect<unknown>(order(main)[0]).toBe(main);
    expect(() => code.withSourceDependenciesOf({ ...main! })).toThrow(
      'The artifact A:CSharpSyntax is not of this scan.',
    );
  });
});
