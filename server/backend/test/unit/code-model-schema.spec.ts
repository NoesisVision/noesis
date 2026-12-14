import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { checkCodeModelSchema } from '#backend/app/scanners/code-parsers/check-code-model-schema';
import {
  CODE_MODEL_SCHEMA_VERSION,
  CodeModelFile,
  READ_CODE_MODEL_SCHEMA_VERSIONS,
  Edge,
  type Language,
  Metadata,
  ParseManifest,
  ParseManifestHeader,
  specsOf,
} from '#backend/app/scanners/code-parsers/code-model';

const parsers = join(import.meta.dir, '../../../../code-parsers');

/** Each parser's committed golden files: the model it writes for its syntax fixture, and the schema it writes. */
const GOLDENS: Record<
  string,
  {
    language: Language;
    schema: number;
    directory: string;
    artifacts: string[];
  }
> = {
  '.NET': {
    language: 'csharp',
    schema: 2,
    directory: join(parsers, 'dotnet/test/Noesis.Parser.Tests/golden'),
    artifacts: [
      'A:CSharpSyntax.LibraryWithoutBlocks',
      'A:CSharpSyntax.TransitiveLibrary',
      'A:CSharpSyntax.UnitWithoutModules',
      'A:CSharpSyntax.UnreferencedExecutable',
      'A:CSharpSyntax.OtherProject',
      'A:CSharpSyntax',
    ],
  },
  'Java (source engine)': {
    language: 'java',
    schema: 1,
    directory: join(parsers, 'java/core/src/test/resources/golden/source'),
    artifacts: ['A:java-syntax-other', 'A:java-syntax'],
  },
};

async function readJson(file: string): Promise<unknown> {
  return (await Bun.file(file).json()) as unknown;
}

describe.each(Object.entries(GOLDENS))(
  'the code model schema and the %s parser',
  (_parser, golden) => {
    test('accepts the manifest', async () => {
      const manifest = ParseManifest.parse(
        await readJson(join(golden.directory, 'manifest.json')),
      );
      expect(manifest.language).toBe(golden.language);
      expect(manifest.artifacts.map((artifact) => artifact.id)).toEqual(
        golden.artifacts,
      );
    });

    test('round-trips every model file the manifest lists', async () => {
      const manifest = ParseManifest.parse(
        await readJson(join(golden.directory, 'manifest.json')),
      );
      for (const artifact of manifest.artifacts) {
        const file = artifact.file.slice(artifact.file.lastIndexOf('/') + 1);
        const raw = await readJson(join(golden.directory, file));
        const model = CodeModelFile.parse(raw);
        expect<number>(model.schemaVersion).toBe(golden.schema);
        expect(model.artifact.id).toBe(artifact.id);
        expect(model.nodes.length).toBeGreaterThan(0);
        expect(model).toEqual(raw as typeof model);
      }
    });

    // What a type exposes and holds is derived by the server, never parsed.
    test('holds no EXPOSES_STATE and no HOLDS edge', async () => {
      const manifest = ParseManifest.parse(
        await readJson(join(golden.directory, 'manifest.json')),
      );
      for (const artifact of manifest.artifacts) {
        const file = artifact.file.slice(artifact.file.lastIndexOf('/') + 1);
        const model = CodeModelFile.parse(
          await readJson(join(golden.directory, file)),
        );
        expect(
          model.edges.filter(
            ({ kind }) => kind === 'EXPOSES_STATE' || kind === 'HOLDS',
          ),
        ).toEqual([]);
      }
    });

    test('refuses a field the schema does not know', async () => {
      const manifest = ParseManifest.parse(
        await readJson(join(golden.directory, 'manifest.json')),
      );
      const first = manifest.artifacts[0]!.file;
      const raw = (await readJson(
        join(golden.directory, first.slice(first.lastIndexOf('/') + 1)),
      )) as { nodes: Record<string, unknown>[] };
      raw.nodes[0] = { ...raw.nodes[0], extra: true };
      expect(() => CodeModelFile.parse(raw)).toThrow();
    });
  },
);

describe('the specs of the code model schema', () => {
  const golden = (file: string) =>
    join(
      parsers,
      'dotnet/test/Noesis.Parser.Tests/golden',
      `${file}.code-model.json`,
    );
  const javaGolden = async () => {
    const { directory } = GOLDENS['Java (source engine)']!;
    const manifest = ParseManifest.parse(
      await readJson(join(directory, 'manifest.json')),
    );
    const first = manifest.artifacts[0]!.file;
    return (await readJson(
      join(directory, first.slice(first.lastIndexOf('/') + 1)),
    )) as Record<string, unknown>;
  };
  const none = { rules: [], manualProcesses: [], actors: [], scenarios: [] };

  test('are in every model file of schema 2, empty where the artifact has none', async () => {
    const withSpecs = specsOf(
      CodeModelFile.parse(await readJson(golden('CSharpSyntax'))),
    );
    expect(withSpecs.rules.length).toBeGreaterThan(0);
    expect(withSpecs.scenarios.length).toBeGreaterThan(0);
    const without = CodeModelFile.parse(
      await readJson(golden('CSharpSyntax.LibraryWithoutBlocks')),
    );
    expect<unknown>(without).toMatchObject({ schemaVersion: 2, specs: none });
  });

  test('are empty for a model file of schema 1, which has no section specs', async () => {
    const model = CodeModelFile.parse(await javaGolden());
    expect('specs' in model).toBe(false);
    expect(specsOf(model)).toEqual(none);
  });

  test('are required in schema 2 and refused in schema 1', async () => {
    const { specs: _, ...withoutSpecs } = (await readJson(
      golden('CSharpSyntax.LibraryWithoutBlocks'),
    )) as Record<string, unknown>;
    expect(CodeModelFile.safeParse(withoutSpecs).success).toBe(false);
    expect(
      CodeModelFile.safeParse({ ...(await javaGolden()), specs: none }).success,
    ).toBe(false);
  });

  test('refuses a rule kind the system model does not know', async () => {
    const raw = (await readJson(golden('CSharpSyntax'))) as {
      specs: { rules: Record<string, unknown>[] };
    };
    raw.specs.rules[0] = { ...raw.specs.rules[0], kind: 'StateChange' };
    expect(() => CodeModelFile.parse(raw)).toThrow();
  });
});

describe('the HOLDS edge of the code model schema', () => {
  const holds = {
    kind: 'HOLDS',
    from: 'T:Sales.Handler',
    to: 'M:Sales.Handler#.ctor(Sales.Orders)',
  };

  test('names the parameter held, or none for a member, never an empty name', () => {
    expect(Edge.safeParse({ ...holds, parameter: 'orders' }).success).toBe(
      true,
    );
    expect(Edge.safeParse({ ...holds, parameter: null }).success).toBe(true);
    expect(Edge.safeParse({ ...holds, parameter: '' }).success).toBe(false);
    expect(Edge.safeParse(holds).success).toBe(false);
  });
});

describe('the metadata of the code model schema', () => {
  const known = { node: 'T:Sales.Order', roles: [], definition: null };

  test('takes an entry without the fields a parser may not know yet', () => {
    expect(Metadata.safeParse(known).success).toBe(true);
  });

  test('takes an entry with every field, and the roles of a node and of an artifact in one list', () => {
    expect(
      Metadata.safeParse({
        ...known,
        roles: [
          { kind: 'buildingBlock', blockKind: 'aggregate', name: null },
          { kind: 'behavior', name: 'Place' },
          { kind: 'library', name: null },
          { kind: 'deployableUnit', name: 'Shop' },
        ],
        excluded: 'namespace',
        excludedParameters: ['quantity'],
        excludedReturn: true,
        layer: { name: 'Domain', scope: 'self' },
        sourceOfTruth: false,
      }).success,
    ).toBe(true);
  });

  test('refuses a scope, a layer or a role it does not know', () => {
    expect(Metadata.safeParse({ ...known, excluded: 'assembly' }).success).toBe(
      false,
    );
    expect(
      Metadata.safeParse({ ...known, layer: { name: 'Domain' } }).success,
    ).toBe(false);
    expect(
      Metadata.safeParse({ ...known, roles: [{ kind: 'module', name: null }] })
        .success,
    ).toBe(false);
    expect(
      Metadata.safeParse({
        ...known,
        roles: [{ kind: 'library', name: null, blockKind: 'aggregate' }],
      }).success,
    ).toBe(false);
  });
});

describe('the code model schema version', () => {
  const header = (
    schemaVersion: number,
    version: string,
    language = 'java',
  ): ParseManifestHeader => ({
    schemaVersion,
    generator: { name: 'noesis-parse-java', version },
    language,
  });

  test('accepts a parser writing a schema the service reads, whatever its version', () => {
    expect(checkCodeModelSchema(header(1, '0.1.0'), [1, 2])).toBeNull();
    expect(checkCodeModelSchema(header(2, '7.3.2'), [1, 2])).toBeNull();
  });

  test('refuses a parser ahead of the service, naming both schemas it reads and the plugin update', () => {
    expect(checkCodeModelSchema(header(3, '3.0.0'), [1, 2])).toBe(
      'noesis-parse-java 3.0.0 wrote code model schema 3; this Noesis plugin reads schemas 1 and 2. Update the plugin (/plugin update noesis-beta@noesis), or pin the parser to a release that writes schema 1 or 2 (its README lists them).',
    );
    expect(checkCodeModelSchema(header(2, '2.0.0'), [1])).toBe(
      'noesis-parse-java 2.0.0 wrote code model schema 2; this Noesis plugin reads schema 1. Update the plugin (/plugin update noesis-beta@noesis), or pin the parser to a release that writes schema 1 (its README lists them).',
    );
  });

  test('refuses a parser behind the service, naming it and the skill that updates it', () => {
    expect(checkCodeModelSchema(header(1, '0.1.0'), [2])).toBe(
      'noesis-parse-java 0.1.0 wrote code model schema 1; this Noesis plugin reads schema 2. Update the parser with the setup-java-scanner skill.',
    );
    expect(
      checkCodeModelSchema(
        {
          ...header(1, '0.1.0', 'csharp'),
          generator: { name: 'noesis-parse-csharp', version: '0.1.0' },
        },
        [2, 3],
      ),
    ).toBe(
      'noesis-parse-csharp 0.1.0 wrote code model schema 1; this Noesis plugin reads schemas 2 and 3. Update the parser with the setup-dotnet-scanner skill.',
    );
    expect(checkCodeModelSchema(header(1, '0.1.0', 'typescript'), [2])).toBe(
      'noesis-parse-java 0.1.0 wrote code model schema 1; this Noesis plugin reads schema 2. Update the parser to a release that writes schema 2.',
    );
  });

  test('reads the header of a manifest of any schema, but not one without a schema version', () => {
    const manifest = {
      schemaVersion: 2,
      generator: { name: 'noesis-parse-java', version: '2.0.0' },
      language: 'java',
      addedInSchema2: [],
    };
    expect(ParseManifestHeader.parse(manifest).schemaVersion).toBe(2);
    const { schemaVersion: _, ...withoutVersion } = manifest;
    expect(ParseManifestHeader.safeParse(withoutVersion).success).toBe(false);
  });

  // The parsers keep their own copy of the version they write. While they
  // live in this repository, each must write a schema the service reads: the
  // C# parser the newest, the Java parser schema 1 until it reads specs.
  test.each([
    [
      'Java',
      'java/model/src/main/java/vision/noesis/parser/model/ParseManifest.java',
      /CURRENT_SCHEMA_VERSION\s*=\s*(\d+)\s*;/,
      1,
    ],
    [
      '.NET',
      'dotnet/src/Noesis.Parser.Model/ParseManifest.cs',
      /CurrentSchemaVersion\s*=\s*(\d+)\s*;/,
      CODE_MODEL_SCHEMA_VERSION,
    ],
  ])(
    'the %s parser writes a schema the service reads',
    async (_parser, file, declaration, expected) => {
      const source = await Bun.file(join(parsers, file)).text();
      const written = Number(declaration.exec(source)?.[1]);
      expect(written).toBe(expected);
      expect<readonly number[]>(READ_CODE_MODEL_SCHEMA_VERSIONS).toContain(
        written,
      );
    },
  );
});
