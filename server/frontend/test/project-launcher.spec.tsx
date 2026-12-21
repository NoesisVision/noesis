import { describe, expect, it } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  folderProblem,
  openedUrl,
  problemInWords,
  setupAsked,
  stackToSetUp,
} from '../src/features/project/project.model';
import { FolderPicker } from '../src/features/project/ui/folder-picker';
import { ProjectsMenu } from '../src/features/project/ui/projects-menu';
import { MantineProvider } from '../src/shared/design-system/provider';
import { getContext } from '../src/shared/query/query-client';

const folder = {
  root: '/code/payments',
  name: 'payments',
  gitCheckout: true,
  hasNoesis: false,
  scanning: 'missing' as const,
  stack: 'java' as const,
};

const withQueries = (client: QueryClient, node: React.ReactNode) =>
  renderToStaticMarkup(
    <MantineProvider>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </MantineProvider>,
  );

describe('opening another project', () => {
  it('sets scanning up on open only where it is missing and the stack is known', () => {
    expect(stackToSetUp(folder)).toBe('java');
    expect(stackToSetUp({ ...folder, scanning: 'invalid' })).toBe('java');
    expect(stackToSetUp({ ...folder, scanning: 'ready' })).toBeNull();
    expect(stackToSetUp({ ...folder, stack: null })).toBeNull();
  });

  it('asks the new tab for the setup in its address, and the tab reads it back once', () => {
    const url = openedUrl('http://localhost:4101/', 'dotnet');
    expect(url).toBe('http://localhost:4101/?setup=dotnet');
    expect(setupAsked(new URL(url).search)).toBe('dotnet');
    expect(openedUrl('http://localhost:4101/', null)).toBe(
      'http://localhost:4101/',
    );
    expect(setupAsked('?setup=cobol')).toBeNull();
    expect(setupAsked('')).toBeNull();
  });

  it('says in words why a path cannot be opened', () => {
    expect(problemInWords('not_a_project')).toBe(
      'This folder is not a Git checkout.',
    );
  });

  it('says a folder is not a Git checkout only once Open is clicked for it', () => {
    const notACheckout = { ok: false, problem: 'not_a_project' } as const;
    expect(folderProblem('/code/notes', null, notACheckout)).toBeNull();
    expect(folderProblem('/code/notes', '/code/notes', notACheckout)).toBe(
      'This folder is not a Git checkout.',
    );
    expect(
      folderProblem('/code/other', '/code/notes', notACheckout),
    ).toBeNull();
    expect(
      folderProblem('/code/payments', '/code/payments', {
        ok: true,
        project: folder,
      }),
    ).toBeNull();
  });

  it('lists the folders to browse, with what each one is', () => {
    const client = new QueryClient();
    client.setQueryData(['projects', 'folders', '/home/me/code'], {
      path: '/home/me/code',
      parent: '/home/me',
      folders: [
        { name: 'payments', path: '/home/me/code/payments', kind: 'noesis' },
        { name: 'qdoc', path: '/home/me/code/qdoc', kind: 'git' },
        { name: 'scratch', path: '/home/me/code/scratch', kind: 'plain' },
      ],
      more: true,
    });
    const html = withQueries(
      client,
      <FolderPicker path="/home/me/code" shown onPick={() => {}} />,
    );
    expect(html).toContain('aria-label="Folders in /home/me/code"');
    expect(html).toContain('Noesis project');
    expect(html).toContain('Git checkout');
    expect(html).toContain('scratch');
    expect(html).toContain('aria-label="Go up one folder"');
    expect(html).toContain('Only the first folders are listed');
  });

  it('says a folder cannot be listed, rather than leaving the page for the error view', async () => {
    const { queryClient } = getContext();
    await queryClient.prefetchQuery({
      queryKey: ['projects', 'folders', '/home/me/Ide'],
      queryFn: () => Promise.reject(new Error('Not found')),
      retry: false,
    });
    const html = withQueries(
      queryClient,
      <FolderPicker path="/home/me/Ide" shown={false} onPick={() => {}} />,
    );
    expect(html).toContain('This folder cannot be listed.');
  });

  it('puts the projects menu on the project’s name', () => {
    const html = withQueries(new QueryClient(), <ProjectsMenu name="qdoc" />);
    expect(html).toContain('aria-label="Project qdoc: switch projects"');
    expect(html).toContain('>qdoc<');
  });
});
