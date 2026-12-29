import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { z } from 'zod';
import { ChangesFileRepository } from '#backend/adapters/out/store/changes.repository';
import { DesignDocsFileRepository } from '#backend/adapters/out/store/design-docs.repository';
import { DocumentsFileRepository } from '#backend/adapters/out/store/documents.repository';
import type { Change } from '#backend/app/changes/change';
import { ChangeId } from '#backend/app/changes/change-id';
import {
  DesignDocument,
  type DesignDocumentInput,
} from '#backend/app/design-docs/design-doc';
import { DocumentSchema } from '#backend/app/information-sources/document';
import { createServices, type Services } from '#backend/boot/services';
import { NoesisDir } from '#backend/platform/files/noesis-dir';
import { type FakeAgent, fakeAgent } from '../support/fake-agent-host';
import { type FakeLauncher, fakeLauncher } from '../support/fake-launcher';
import { fixedClock } from '../support/fixed-clock';

export const NOW = '2026-09-24T10:00:00.000Z';

export interface TestNoesis extends Services {
  root: string;
  noesis: NoesisDir;
  changesRepository: ChangesFileRepository;
  designDocsRepository: DesignDocsFileRepository;
  documentsRepository: DocumentsFileRepository;
  agent: FakeAgent;
  launcher: FakeLauncher;
  changesDir: string;
  writeChange(
    id: string | ChangeId,
    overrides?: Partial<Change>,
  ): Promise<ChangeId>;
  writeDesignDoc(
    change: ChangeId,
    document: DesignDocumentInput,
  ): Promise<void>;
  writeDocument(
    change: ChangeId,
    document: z.input<typeof DocumentSchema>,
  ): Promise<void>;
  cleanup(): Promise<void>;
}

export async function testNoesis(): Promise<TestNoesis> {
  const root = await mkdtemp(join(tmpdir(), 'noesis-test-'));
  const noesis = new NoesisDir(root);
  await noesis.ensureInitialized();
  const changesRepository = new ChangesFileRepository(noesis);
  const designDocsRepository = new DesignDocsFileRepository(noesis);
  const documentsRepository = new DocumentsFileRepository(noesis);
  const clock = fixedClock(NOW);
  const agent = fakeAgent(clock);
  const launcher = fakeLauncher();
  return {
    ...createServices(noesis, agent, launcher, clock),
    agent,
    launcher,
    root,
    noesis,
    changesRepository,
    designDocsRepository,
    documentsRepository,
    changesDir: noesis.resolve('graph', 'changes'),
    writeChange: async (id, overrides = {}) => {
      const parsed = ChangeId.parse(id);
      const change: Change = {
        id: parsed,
        name: parsed,
        key: '',
        type: 'chore',
        status: 'discovery',
        description: '',
        ...overrides,
      };
      await changesRepository.create(change);
      return parsed;
    },
    writeDesignDoc: async (change, document) => {
      await designDocsRepository.create(change, DesignDocument.parse(document));
    },
    writeDocument: async (change, document) => {
      await documentsRepository.create(change, DocumentSchema.parse(document));
    },
    cleanup: () => rm(root, { recursive: true, force: true }),
  };
}
