import { existsSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import type { Design } from './design.ts';
import type { Files } from './files.ts';
import type { Layout } from './layout.ts';
import { moduleOf } from './types.ts';

export function writeProjects(
  design: Design,
  layout: Layout,
  files: Files,
): void {
  const [model] = layout.roots;
  const wanted = design
    .changed('building_block', 'added')
    .map(({ id }) => moduleOf(id).split('.')[0]!);
  for (const root of new Set(wanted))
    if (!layout.isKnown(root)) writeProject(root, model!, layout, files);
  for (const [from, to] of dependenciesOf(design))
    reference(layout.projectOf(from), layout.projectOf(to), files);
}

function dependenciesOf(design: Design): [string, string][] {
  const rootOf = (id: string) => {
    const block =
      design.blockOf(id) ?? (design.typeOf(id) === undefined ? undefined : id);
    return block && moduleOf(block).split('.')[0];
  };
  const pairs = design.relations
    .filter(({ change }) => change === 'added')
    .map(({ from, to }) => [rootOf(from), rootOf(to)])
    .filter(
      (pair): pair is [string, string] =>
        pair[0] !== undefined && pair[1] !== undefined && pair[0] !== pair[1],
    );
  return [...new Map(pairs.map((pair) => [pair.join(), pair])).values()];
}

function reference(from: string, to: string, files: Files): void {
  const name = basename(to);
  if (from === to || files.read(from).includes(name)) return;
  if (files.read(to).includes(basename(from))) {
    files.byHand.push(
      `${from} needs types of ${to}, which references it already: C# projects cannot use each other. Move what both need, and report it.`,
    );
    return;
  }
  const path = relative(dirname(from), to).replaceAll('/', '\\');
  addItems(from, [`<ProjectReference Include="${path}" />`], files);
  const friend = basename(from, '.csproj');
  addItems(
    to,
    [friend, `${friend}.Specs`].map(
      (each) => `<InternalsVisibleTo Include="${each}" />`,
    ),
    files,
  );
}

function addItems(project: string, items: string[], files: Files): void {
  files.edit(project, (source) => {
    const lines = items.map((item) => `    ${item}\n`).join('');
    source.text = source.text.replace(
      /\n?<\/Project>/,
      `\n  <ItemGroup>\n${lines}  </ItemGroup>\n\n</Project>`,
    );
  });
  if (!files.read(project).includes(items[0]!))
    files.byHand.push(`Add to ${project}: ${items.join(' ')}`);
}

function writeProject(
  root: string,
  model: string,
  layout: Layout,
  files: Files,
): void {
  const modelProject = layout.projectOf(model);
  const modelSpecs = layout.specsProjectOf(model);
  const modelNamespace = layout.placeOf(model).namespace;
  const renamed = (text: string) =>
    text.replaceAll(new RegExp(`\\b${model}\\b`, 'g'), root);
  const beside = (path: string, name: string) =>
    renamed(path) === path
      ? join(dirname(dirname(path)), name, `${name}.csproj`)
      : renamed(path);
  const project = beside(modelProject, root);
  const specs = beside(modelSpecs, `${root}.Specs`);
  const namespace = renamed(modelNamespace);
  layout.know(root, { dir: dirname(project), namespace });

  for (const [from, to] of [
    [modelProject, project],
    [modelSpecs, specs],
  ] as const) {
    files.write(to, renamed(withoutOwnItems(files.read(from))));
    const usings = join(dirname(from), 'GlobalUsings.cs');
    if (files.exists(usings))
      files.write(
        join(dirname(to), 'GlobalUsings.cs'),
        plainUsings(files.read(usings)),
      );
  }
  files.write(
    join(dirname(specs), 'Actors.cs'),
    `namespace ${namespace}.Specs;\n\npublic static class Actors\n{\n}\n`,
  );
  files.write(
    join(dirname(project), `${root}Module.cs`),
    moduleClass(root, namespace),
  );
  addToSolution([project, specs], files);
  startModule(root, namespace, project, modelProject, files);
  files.byHand.push(
    `Write the test application of ${dirname(specs)}, with the fixtures for each level that its specs name, as in ${dirname(modelSpecs)}.`,
  );
}

const withoutOwnItems = (project: string): string =>
  project
    .replace(
      /\n\s*<InternalsVisibleTo Include="[^"]*(?<!Specs|Tests)" \/>/g,
      '',
    )
    .replace(
      /\n {2}<ItemGroup>\n\s*<None Include="[^"]*\.sql"[^>]*>\n {2}<\/ItemGroup>\n/g,
      '',
    );

const plainUsings = (text: string): string =>
  `${text
    .split('\n')
    .filter((line) => /^global using [\w.]+;$/.test(line))
    .join('\n')}\n`;

function moduleClass(root: string, namespace: string): string {
  return `using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Validation;

namespace ${namespace};

[Layer("Adapters")]
[TechnicalService]
public static class ${root}Module
{
    public static IServiceCollection Add${root}(this IServiceCollection services) => services
        .AddAdapters()
        .AddDomainServices()
        .AddValidators(typeof(${root}Module).Assembly)
        .AddUseCases();

    private static IServiceCollection AddAdapters(this IServiceCollection services) => services;

    private static IServiceCollection AddDomainServices(this IServiceCollection services) => services;

    private static IServiceCollection AddUseCases(this IServiceCollection services) => services;
}
`;
}

function addToSolution(projects: readonly string[], files: Files): void {
  const [solution] = files.find('.', (path) => path.endsWith('.slnx'));
  if (!solution) {
    files.byHand.push(`Add ${projects.join(' and ')} to the solution.`);
    return;
  }
  const lines = projects
    .map(
      (path) => `    <Project Path="${relative(dirname(solution), path)}" />`,
    )
    .join('\n');
  const folder = `  <Folder Name="/${basename(dirname(projects[0]!))}/">\n${lines}\n  </Folder>`;
  files.edit(
    solution,
    (source) =>
      (source.text = source.text.replace(
        '</Solution>',
        `${folder}\n</Solution>`,
      )),
  );
}

function startModule(
  root: string,
  namespace: string,
  project: string,
  modelProject: string,
  files: Files,
): void {
  const name = basename(modelProject);
  const host = files
    .find('.', (path) => path.endsWith('.csproj') && !path.includes('.Specs'))
    .find(
      (path) =>
        existsSync(path) &&
        files.read(path).includes(name) &&
        path !== modelProject,
    );
  const program =
    host && files.find(dirname(host), (path) => path.endsWith('Program.cs'))[0];
  if (!host || !program) {
    files.byHand.push(
      `Reference ${project} from the host and call Add${root}().`,
    );
    return;
  }
  const path = relative(dirname(host), project).replaceAll('/', '\\');
  files.edit(host, (source) => {
    source.text = source.text
      .replace(
        /( *)<ProjectReference Include="[^"]*" \/>/,
        `$&\n$1<ProjectReference Include="${path}" />`,
      )
      .replace(
        new RegExp(
          `( *)<InternalsVisibleTo Include="${name.replace('.csproj', '')}\\.Specs" />`,
        ),
        `$&\n$1<InternalsVisibleTo Include="${root}.Specs" />`,
      );
  });
  files.edit(program, (source) => {
    source.text = source.text.replace(
      /^( *)(\w+)\.Services\.Add\w+\([^;]*\);(?![^]*^ *\w+\.Services\.Add)/m,
      `$&\n$1$2.Services.Add${root}();`,
    );
    source.use([namespace]);
  });
  if (!files.read(host).includes(path))
    files.byHand.push(`Reference ${project} from ${host}.`);
  if (!files.read(program).includes(`.Add${root}()`))
    files.byHand.push(`Call Add${root}() in ${program}.`);
}
