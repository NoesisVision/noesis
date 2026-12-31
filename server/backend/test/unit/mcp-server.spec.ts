import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { createMcpServer } from '#backend/adapters/in/mcp/mcp-server';
import { SessionDir } from '#backend/adapters/in/mcp/session-dir';
import type { SessionFiles } from '#backend/adapters/in/mcp/session-files';
import { SystemModelsFileRepository } from '#backend/adapters/out/store/system-models.repository';
import { DesignBuffer } from '#backend/app/design-buffer/design-buffer';
import {
  DesignDocument,
  type DesignDocumentInput,
} from '#backend/app/design-docs/design-doc';
import { DesignDocId } from '#backend/app/design-docs/design-doc-id';
import { DocumentId } from '#backend/app/information-sources/document-id';
import { scanSystemModelHandler } from '#backend/app/scanners/scan-system-model';
import { SystemModel } from '#backend/app/system-model/system-model';
import type { Relation } from '#backend/app/system-model/system-model';
import { SystemModelId } from '#backend/app/system-model/system-model-id';
import { VIEW_TOOLS } from '#backend/app/views/view-desk';
import { MAX_WORKING_FILE_BYTES } from '#backend/platform/files/working-file-limit';
import {
  designDocFixture,
  greenFieldDesignDocFixture,
} from '../fixtures/design-doc.fixture';
import { textOf } from '../support/service-process';
import { modelOf, state } from '../support/system-model-of';
import { scannerFinding } from '../support/test-scanner';
import { type TestNoesis, testNoesis } from './test-noesis';

const VIEW_TOOL_NAMES = Object.keys(VIEW_TOOLS);

let noesis: TestNoesis;
let files: SessionFiles;
let client: Client;

beforeEach(async () => {
  noesis = await testNoesis();
  files = await new SessionDir(noesis.noesis).open();
  const server = createMcpServer({
    ...noesis,
    version: '0.0.0-test',
    noesis: noesis.noesis,
    sessionFiles: files,
  });
  client = new Client({ name: 'mcp-spec', version: '0.0.0' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
});

afterEach(async () => {
  await client.close();
  await noesis.cleanup();
});

async function workingFile(name: string, contents: unknown): Promise<string> {
  const path = join(files.dir, name);
  await writeFile(
    path,
    typeof contents === 'string' ? contents : JSON.stringify(contents),
  );
  return path;
}

const CHANGE = '2026-01-01-payment-retry';
const TODAY = '2026-09-24';
const DOCUMENT_ID = `${TODAY}-retry-interview`;

const document = {
  title: 'Retry interview',
  date: '2026-09-18',
  content: 'Support hears about double charges after a failed retry.',
};

const { id: _designDocId, ...designDoc } = greenFieldDesignDocFixture;
const DESIGN_DOC_ID = DesignDocId.parse(`${TODAY}-partial-refunds-for-orders`);

async function call(name: string, args: Record<string, unknown>) {
  return client.callTool({ name, arguments: args });
}

describe('the MCP surface', () => {
  it('names the repository root and the scratch root, nothing per-process', () => {
    const instructions = client.getInstructions() ?? '';
    expect(instructions).toContain(noesis.root);
    expect(instructions).toContain('.noesis/sessions/');
    expect(instructions).toContain('through these tools only');
    expect(instructions).not.toContain(files.dir);
  });

  it('advertises the live scratch directory on every tool that reads from it', async () => {
    const { tools } = await client.listTools();
    const writers = tools.filter(
      (tool) =>
        ![
          'list_changes',
          'delete_change',
          'list_documents_in_change',
          'get_document_in_change',
          'list_design_docs_in_change',
          'get_design_doc_in_change',
          'get_design_buffer',
          'scan_system_model',
          'get_system_model',
          'get_newest_system_model',
          'get_newest_dependencies',
          'get_design_doc_dependencies_in_change',
          ...VIEW_TOOL_NAMES,
        ].includes(tool.name),
    );
    expect(writers).toHaveLength(7);
    for (const tool of writers) {
      const path = tool.inputSchema.properties?.path as { description: string };
      expect(path.description).toContain(files.dir);
    }
  });

  it('advertises every create as adding anew, and every update and delete as idempotent and destructive', async () => {
    const { tools } = await client.listTools();
    for (const tool of tools.filter((t) => t.name.startsWith('create_'))) {
      expect(tool.annotations).toMatchObject({
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      });
    }
    for (const tool of tools.filter((t) => /^(update|delete)_/.test(t.name))) {
      expect(tool.annotations).toMatchObject({
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
      });
    }
  });

  it('offers exactly the thirty tools, each with an input and an output schema', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'add_to_view',
      'create_change',
      'create_design_doc_in_change',
      'create_document_in_change',
      'create_view',
      'delete_change',
      'delete_view',
      'get_design_buffer',
      'get_design_doc_dependencies_in_change',
      'get_design_doc_in_change',
      'get_document_in_change',
      'get_newest_dependencies',
      'get_newest_system_model',
      'get_relations',
      'get_system_model',
      'get_view',
      'list_changes',
      'list_design_docs_in_change',
      'list_documents_in_change',
      'list_views',
      'most_connected',
      'open_view',
      'remove_from_view',
      'rename_view',
      'scan_system_model',
      'search_elements',
      'update_change',
      'update_design_buffer',
      'update_design_doc_in_change',
      'update_document_in_change',
    ]);
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.outputSchema?.type).toBe('object');
      expect(tool.title).toBeString();
      expect(tool.description).toBeString();
    }
  });
});

describe('create_change', () => {
  const change = { name: 'Payment retry', key: 'NOE-142', type: 'feature' };

  it('creates the change at an id minted from today and the name', async () => {
    const path = await workingFile('change.json', change);

    const result = await call('create_change', { path });

    expect(result.isError).toBeFalsy();
    const id = `${TODAY}-payment-retry`;
    expect(result.structuredContent).toEqual({
      change: { id, ...change, status: 'discovery', description: '' },
    });
    expect(textOf(result)).toContain(`Created change ${id}`);
    expect(await noesis.listChanges.handle()).toHaveLength(1);
  });

  it('creates a new change on every call, never overwriting one', async () => {
    const path = await workingFile('change.json', change);
    await call('create_change', { path });

    const again = await call('create_change', { path });

    expect(again.structuredContent).toMatchObject({
      change: { id: `${TODAY}-payment-retry-2` },
    });
    expect(await noesis.listChanges.handle()).toHaveLength(2);
  });

  it('starts the change in discovery, whatever status the file names', async () => {
    const path = await workingFile('change.json', {
      ...change,
      status: 'done',
    });

    const result = await call('create_change', { path });

    expect(result.structuredContent).toMatchObject({
      change: { status: 'discovery' },
    });
  });

  it('answers a malformed change with the issues to fix, having written nothing', async () => {
    const path = await workingFile('change.json', { name: 'Payment retry' });

    const result = await call('create_change', { path });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('→ at type');
    expect(await noesis.listChanges.handle()).toEqual([]);
  });
});

describe('update_change', () => {
  it('replaces the change at its id, which a rename leaves as it was', async () => {
    const id = await noesis.writeChange(CHANGE, { name: 'Payment retry' });
    const path = await workingFile('change.json', {
      name: 'Payment retries',
      type: 'feature',
      status: 'design',
    });

    const result = await call('update_change', { id, path });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      change: { id: CHANGE, name: 'Payment retries', status: 'design' },
    });
    expect(textOf(result)).toContain(`Updated change ${CHANGE}`);
    expect(await noesis.listChanges.handle()).toHaveLength(1);
  });

  it('answers an id that names no change in-band, having created nothing', async () => {
    const path = await workingFile('change.json', {
      name: 'Payment retry',
      type: 'fix',
      status: 'design',
    });

    const result = await call('update_change', { id: CHANGE, path });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(`No change "${CHANGE}"`);
    expect(textOf(result)).toContain('list_changes');
    expect(await noesis.listChanges.handle()).toEqual([]);
  });

  it('refuses a file without a status, leaving the stored one as it was', async () => {
    const id = await noesis.writeChange(CHANGE, { status: 'design' });
    const path = await workingFile('change.json', {
      name: 'Payment retry',
      type: 'fix',
    });

    const result = await call('update_change', { id, path });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('→ at status');
    expect((await noesis.findChange.handle({ id })).status).toBe('design');
  });

  it('refuses an id that is not a dated id', async () => {
    const path = await workingFile('change.json', {
      name: 'Payment retry',
      type: 'fix',
    });

    const result = await call('update_change', { id: 'payment-retry', path });

    expect(result.isError).toBe(true);
    expect(await noesis.listChanges.handle()).toEqual([]);
  });
});

describe('delete_change', () => {
  it('deletes the change with everything it holds', async () => {
    const id = await noesis.writeChange(CHANGE, { name: 'Payment retry' });
    await noesis.writeDesignDoc(id, designDocFixture);

    const result = await client.callTool({
      name: 'delete_change',
      arguments: { id },
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      change: { id: CHANGE, name: 'Payment retry' },
    });
    expect(textOf(result)).toContain(`Deleted change ${CHANGE}`);
    expect(await noesis.listChanges.handle()).toEqual([]);
  });

  it('answers an id that names no change in-band', async () => {
    const result = await client.callTool({
      name: 'delete_change',
      arguments: { id: CHANGE },
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(`No change "${CHANGE}"`);
    expect(textOf(result)).toContain('list_changes');
  });
});

describe('list_changes', () => {
  it('answers an empty list when there is no change yet', async () => {
    const result = await client.callTool({ name: 'list_changes' });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({ changes: [] });
    expect(textOf(result)).toContain('create_change');
  });

  it('lists every change with its id, newest first, in the text as well', async () => {
    await noesis.writeChange(CHANGE, {
      name: 'Payment retry',
      key: 'NOE-142',
    });
    await noesis.writeChange('2026-01-02-refund-rounding', {
      name: 'Refund rounding',
    });

    const result = await client.callTool({ name: 'list_changes' });

    expect(result.isError).toBeFalsy();
    const { changes } = result.structuredContent as {
      changes: { id: string }[];
    };
    expect(changes.map((change) => change.id)).toEqual([
      '2026-01-02-refund-rounding',
      CHANGE,
    ]);
    expect(changes).toEqual(await noesis.listChanges.handle());
    expect(textOf(result)).toContain(`${CHANGE} [NOE-142]: Payment retry`);
    expect(textOf(result)).toContain(
      '2026-01-02-refund-rounding: Refund rounding',
    );
  });

  it('is advertised as read-only', async () => {
    const { tools } = await client.listTools();
    const list = tools.find((tool) => tool.name === 'list_changes');
    expect(list?.annotations?.readOnlyHint).toBe(true);
  });
});

describe('scan_system_model', () => {
  const found = SystemModel.parse({
    id: SystemModelId.mint(),
    name: 'shop',
    scanned_at: '2026-09-29T08:00:00.000Z',
    modules: [
      {
        id: 'module|sales.orders',
        name: 'orders',
        source: { path: 'src/sales/orders' },
      },
    ],
  });

  async function scanningClient(): Promise<Client> {
    const systemModels = new SystemModelsFileRepository(noesis.noesis);
    const server = createMcpServer({
      ...noesis,
      version: '0.0.0-test',
      noesis: noesis.noesis,
      sessionFiles: files,
      scanSystemModel: scanSystemModelHandler(
        scannerFinding(found),
        systemModels,
      ),
    });
    const scanning = new Client({ name: 'mcp-spec', version: '0.0.0' });
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      server.connect(serverSide),
      scanning.connect(clientSide),
    ]);
    return scanning;
  }

  it('stores the model the scanner finds and answers with it counted', async () => {
    const scanning = await scanningClient();

    const result = await scanning.callTool({ name: 'scan_system_model' });
    await scanning.close();

    expect(result.isError).toBeFalsy();
    const { systemModel } = result.structuredContent as {
      systemModel: Record<string, unknown>;
    };
    const { id } = found;
    expect(systemModel).toEqual({
      id,
      name: 'shop',
      scanned_at: found.scanned_at,
      modules: 1,
      buildingBlocks: 0,
      behaviors: 0,
    });
    expect(textOf(result)).toContain(`Scanned shop (${id}): 1 modules`);
    expect(await new SystemModelsFileRepository(noesis.noesis).list()).toEqual([
      found,
    ]);
  });

  it('answers a failed scan in-band', async () => {
    const result = await client.callTool({ name: 'scan_system_model' });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('.noesis/settings.json is missing');
  });

  it('is advertised as adding a scan on every call', async () => {
    const { tools } = await client.listTools();
    const scan = tools.find((tool) => tool.name === 'scan_system_model');
    expect(scan?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
    });
  });
});

describe('get_newest_system_model', () => {
  const OLDER = '01a0d22d-7f47-76b9-abd4-bd21d66a1d17';
  const NEWER = '01a0d22e-0000-7000-8000-000000000000';
  const scan = (id: string, name: string, scannedAt: string) =>
    SystemModel.parse({ id, name, scanned_at: scannedAt });

  it('answers null, pointing to the scan, when nothing is scanned yet', async () => {
    const result = await call('get_newest_system_model', {
      workingFile: 'system-model.json',
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      scannedAt: null,
      workingFile: null,
    });
    expect(textOf(result)).toContain('scan_system_model');
  });

  it('refuses to answer without a working file to write to', async () => {
    const newest = scan(NEWER, 'shop', '2026-09-29T08:01:00.000Z');
    await new SystemModelsFileRepository(noesis.noesis).save(newest);

    const result = await call('get_newest_system_model', {});

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('workingFile');
  });

  it('writes the model scanned last to a working file, answering only its path and scan time', async () => {
    const systemModels = new SystemModelsFileRepository(noesis.noesis);
    const newest = scan(NEWER, 'shop', '2026-09-29T08:01:00.000Z');
    await systemModels.save(newest);
    await systemModels.save(scan(OLDER, 'billing', '2026-09-29T08:00:00.000Z'));

    const result = await call('get_newest_system_model', {
      workingFile: 'system-model.json',
    });

    const workingFile = join(files.dir, 'system-model.json');
    expect(textOf(result)).toContain(`System model shop (${NEWER})`);
    expect(result.structuredContent).toEqual({
      scannedAt: newest.scanned_at,
      workingFile,
    });
    expect(
      SystemModel.parse(JSON.parse(await readFile(workingFile, 'utf8'))),
    ).toEqual(newest);
  });

  it('is advertised as read-only', async () => {
    const { tools } = await client.listTools();
    const get = tools.find((tool) => tool.name === 'get_newest_system_model');
    expect(get?.annotations?.readOnlyHint).toBe(true);
  });
});

describe('get_system_model', () => {
  const BEFORE = '01a0d22d-7f47-76b9-abd4-bd21d66a1d17';
  const AFTER = '01a0d22e-0000-7000-8000-000000000000';
  const scan = (id: string, scannedAt: string) =>
    SystemModel.parse({ id, name: 'shop', scanned_at: scannedAt });

  it('writes the model of an earlier scan to a working file', async () => {
    const systemModels = new SystemModelsFileRepository(noesis.noesis);
    const before = scan(BEFORE, '2026-09-29T08:00:00.000Z');
    await systemModels.save(before);
    await systemModels.save(scan(AFTER, '2026-09-29T09:00:00.000Z'));

    const result = await call('get_system_model', {
      id: BEFORE,
      workingFile: 'before.json',
    });

    const workingFile = join(files.dir, 'before.json');
    expect(result.structuredContent).toEqual({
      scannedAt: before.scanned_at,
      workingFile,
    });
    expect(
      SystemModel.parse(JSON.parse(await readFile(workingFile, 'utf8'))),
    ).toEqual(before);
  });

  it('refuses an id no scan has, pointing to the scan tools', async () => {
    const result = await call('get_system_model', {
      id: BEFORE,
      workingFile: 'before.json',
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(`No system model "${BEFORE}"`);
    expect(textOf(result)).toContain('get_newest_system_model');
  });
});

describe('get_newest_dependencies', () => {
  const ORDER = 'building_block|sales.orders.Order';
  const PRICE = 'building_block|sales.pricing.Price';

  it('answers null, pointing to the scan, when nothing is scanned yet', async () => {
    const result = await client.callTool({ name: 'get_newest_dependencies' });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({ dependencies: null });
    expect(textOf(result)).toContain('scan_system_model');
  });

  it('answers what depends on what in the model scanned last', async () => {
    await new SystemModelsFileRepository(noesis.noesis).save(
      modelOf([ORDER, PRICE], [], [state(ORDER, PRICE)]),
    );

    const result = await client.callTool({ name: 'get_newest_dependencies' });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      dependencies: [
        {
          kind: 'building_block_depends_on_building_block',
          from: ORDER,
          to: PRICE,
          via: [`has_state|${ORDER}|#Price`],
        },
        {
          kind: 'module_depends_on_module',
          from: 'module|sales.orders',
          to: 'module|sales.pricing',
          via: [`building_block_depends_on_building_block|${ORDER}|${PRICE}`],
        },
      ],
    });
    expect(textOf(result)).toContain(
      '1 between building blocks, 1 between modules',
    );
  });

  it('is advertised as read-only', async () => {
    const { tools } = await client.listTools();
    const get = tools.find((tool) => tool.name === 'get_newest_dependencies');
    expect(get?.annotations?.readOnlyHint).toBe(true);
  });
});

describe('get_design_doc_dependencies_in_change', () => {
  const ORDER = 'building_block|sales.orders.Order';
  const PRICE = 'building_block|sales.pricing.Price';
  const CLIENT = 'building_block|sales.clients.Client';
  const ID = DesignDocId.parse('2026-12-15-priced-orders');

  it('answers what the design does to the dependencies of the newest scan, without those it keeps', async () => {
    const change = await noesis.writeChange(CHANGE);
    await new SystemModelsFileRepository(noesis.noesis).save(
      modelOf(
        [ORDER, PRICE, CLIENT],
        [],
        [
          {
            kind: 'has_state',
            from: ORDER,
            to: CLIENT,
            name: 'client',
            cardinality: '1',
            sourceOfTruth: true,
          } as Relation,
        ],
      ),
    );
    await noesis.writeDesignDoc(change, {
      id: ID,
      name: 'Priced orders',
      description: '',
      relations: {
        added: [
          {
            kind: 'has_state',
            from: ORDER,
            name: 'price',
            to: { value: PRICE },
            cardinality: { value: '1' },
          },
        ],
      },
    } as DesignDocumentInput);

    const result = await call('get_design_doc_dependencies_in_change', {
      change,
      id: ID,
    });

    expect(result.isError).toBeFalsy();
    const { dependencies } = result.structuredContent as {
      dependencies: { kind: string; from: string; status: string }[];
    };
    expect(
      dependencies.map(({ kind, from, status }) => [kind, from, status]),
    ).toEqual([
      ['building_block_depends_on_building_block', ORDER, 'added'],
      ['module_depends_on_module', 'module|sales.orders', 'added'],
    ]);
    expect(textOf(result)).toContain(
      'adds 1 module dependency: sales.orders → sales.pricing',
    );
    expect(textOf(result)).toContain('removes no module dependency');
  });

  it('answers a missing design document in-band', async () => {
    const change = await noesis.writeChange(CHANGE);

    const result = await call('get_design_doc_dependencies_in_change', {
      change,
      id: ID,
    });

    expect(result.isError).toBe(true);
  });

  it('is advertised as read-only', async () => {
    const { tools } = await client.listTools();
    const get = tools.find(
      (tool) => tool.name === 'get_design_doc_dependencies_in_change',
    );
    expect(get?.annotations?.readOnlyHint).toBe(true);
  });
});

describe('create_document_in_change', () => {
  it('stores the document the working file holds, at a minted id', async () => {
    const change = await noesis.writeChange(CHANGE);
    const path = await workingFile('document.json', document);

    const result = await call('create_document_in_change', { change, path });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      document: { id: DOCUMENT_ID, title: document.title, date: document.date },
    });
    expect(textOf(result)).toContain(`Created document ${DOCUMENT_ID}`);
    const stored = await noesis.findDocument.handle({
      change,
      id: DocumentId.parse(DOCUMENT_ID),
    });
    expect(stored.content).toBe(document.content);
  });

  it('reports an unknown change in-band and writes nothing', async () => {
    const path = await workingFile('document.json', document);

    const result = await call('create_document_in_change', {
      change: '2026-01-01-no-such-change',
      path,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('No change "2026-01-01-no-such-change"');
    expect(textOf(result)).toContain('create_change');
  });

  it('reports a value that is not a change id at all', async () => {
    const path = await workingFile('document.json', document);

    const result = await call('create_document_in_change', {
      change: 'Payment Retry',
      path,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('Invalid change id');
  });

  it('refuses a path outside the scratch directory', async () => {
    await noesis.writeChange(CHANGE);
    const outside = join(noesis.root, 'document.json');
    await writeFile(outside, JSON.stringify(document));

    const result = await call('create_document_in_change', {
      change: CHANGE,
      path: outside,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('.noesis/sessions/');
  });

  it('answers a malformed document with the issues to fix', async () => {
    await noesis.writeChange(CHANGE);
    const path = await workingFile('document.json', {
      title: 'Retry interview',
      content: 42,
    });

    const result = await call('create_document_in_change', {
      change: CHANGE,
      path,
    });

    expect(result.isError).toBe(true);
    const text = textOf(result);
    expect(text).toContain('→ at date');
    expect(text).toContain('→ at content');
  });

  it('refuses a working file above the size limit without reading it', async () => {
    await noesis.writeChange(CHANGE);
    const path = await workingFile(
      'huge.json',
      'x'.repeat(MAX_WORKING_FILE_BYTES + 1),
    );

    const result = await call('create_document_in_change', {
      change: CHANGE,
      path,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(String(MAX_WORKING_FILE_BYTES));
  });

  it('refuses a date that is not an ISO 8601 date', async () => {
    await noesis.writeChange(CHANGE);
    const path = await workingFile('document.json', {
      ...document,
      date: 'last Tuesday',
    });

    const result = await call('create_document_in_change', {
      change: CHANGE,
      path,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('→ at date');
  });

  it('takes any title, even one with no letter in it', async () => {
    const change = await noesis.writeChange(CHANGE);
    const path = await workingFile('document.json', {
      ...document,
      title: '???',
    });

    const result = await call('create_document_in_change', { change, path });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      document: { id: `${TODAY}-untitled` },
    });
  });

  it('answers a file that is not JSON in-band', async () => {
    await noesis.writeChange(CHANGE);
    const path = await workingFile('document.json', 'not json at all');

    const result = await call('create_document_in_change', {
      change: CHANGE,
      path,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('JSON');
  });
});

describe('update_document_in_change', () => {
  it('replaces the document at its id, which a new title leaves as it was', async () => {
    const change = await noesis.writeChange(CHANGE);
    await call('create_document_in_change', {
      change,
      path: await workingFile('document.json', document),
    });

    const result = await call('update_document_in_change', {
      change,
      id: DOCUMENT_ID,
      path: await workingFile('document.json', {
        ...document,
        title: 'Retry interview, revised',
      }),
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      document: { id: DOCUMENT_ID, title: 'Retry interview, revised' },
    });
    expect(textOf(result)).toContain(`Updated document ${DOCUMENT_ID}`);
    expect(await noesis.listDocumentsInChange.handle({ change })).toHaveLength(
      1,
    );
  });

  it('answers an id that names no document in-band, having created nothing', async () => {
    const change = await noesis.writeChange(CHANGE);

    const result = await call('update_document_in_change', {
      change,
      id: DOCUMENT_ID,
      path: await workingFile('document.json', document),
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(`No document "${DOCUMENT_ID}"`);
    expect(textOf(result)).toContain('create_document_in_change');
    expect(await noesis.listDocumentsInChange.handle({ change })).toEqual([]);
  });

  it('reports an unknown change in-band, with where to find its id', async () => {
    const result = await call('update_document_in_change', {
      change: '2026-01-01-no-such-change',
      id: DOCUMENT_ID,
      path: await workingFile('document.json', document),
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('No change "2026-01-01-no-such-change"');
    expect(textOf(result)).toContain('list_changes');
  });

  it('answers a file it cannot read as unreadable, not as invalid', async () => {
    const change = await noesis.writeChange(CHANGE);

    const result = await call('update_document_in_change', {
      change,
      id: DOCUMENT_ID,
      path: join(files.dir, 'missing.json'),
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toStartWith('Could not read the document:');
    expect(textOf(result)).toContain('No file at');
  });
});

describe('list_documents_in_change', () => {
  it('answers an empty list, pointing to the create, when the change has none', async () => {
    const change = await noesis.writeChange(CHANGE);

    const result = await call('list_documents_in_change', { change });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({ documents: [] });
    expect(textOf(result)).toContain('create_document_in_change');
  });

  it('lists every document with its id, oldest first, without its content', async () => {
    const change = await noesis.writeChange(CHANGE);
    await noesis.writeDocument(change, {
      ...document,
      id: '2026-01-02-refund-notes',
      title: 'Refund notes',
    });
    await noesis.writeDocument(change, {
      ...document,
      id: '2026-01-01-retry-interview',
    });

    const result = await call('list_documents_in_change', { change });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      documents: [
        {
          id: '2026-01-01-retry-interview',
          title: document.title,
          date: document.date,
        },
        {
          id: '2026-01-02-refund-notes',
          title: 'Refund notes',
          date: document.date,
        },
      ],
    });
    expect(textOf(result)).toContain(
      `- 2026-01-01-retry-interview: Retry interview (${document.date})`,
    );
  });

  it('reports an unknown change in-band, with where to find its id', async () => {
    const result = await call('list_documents_in_change', {
      change: '2026-01-01-no-such-change',
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('No change "2026-01-01-no-such-change"');
    expect(textOf(result)).toContain('list_changes');
  });

  it('is advertised as read-only', async () => {
    const { tools } = await client.listTools();
    const list = tools.find((tool) => tool.name === 'list_documents_in_change');
    expect(list?.annotations?.readOnlyHint).toBe(true);
  });
});

describe('get_document_in_change', () => {
  it('answers the document whole, its content verbatim', async () => {
    const change = await noesis.writeChange(CHANGE);
    await noesis.writeDocument(change, { ...document, id: DOCUMENT_ID });

    const result = await call('get_document_in_change', {
      change,
      id: DOCUMENT_ID,
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      document: { ...document, id: DOCUMENT_ID },
    });
    expect(textOf(result)).toContain(`Document ${DOCUMENT_ID}`);
  });

  it('answers an id that names no document in-band, with where to find it', async () => {
    const change = await noesis.writeChange(CHANGE);

    const result = await call('get_document_in_change', {
      change,
      id: DOCUMENT_ID,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(`No document "${DOCUMENT_ID}"`);
    expect(textOf(result)).toContain('list_documents_in_change');
  });

  it('reports an unknown change in-band', async () => {
    const result = await call('get_document_in_change', {
      change: '2026-01-01-no-such-change',
      id: DOCUMENT_ID,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('No change "2026-01-01-no-such-change"');
  });

  it('is advertised as read-only', async () => {
    const { tools } = await client.listTools();
    const get = tools.find((tool) => tool.name === 'get_document_in_change');
    expect(get?.annotations?.readOnlyHint).toBe(true);
  });
});

describe('create_design_doc_in_change', () => {
  it('stores the design document the working file holds, at a minted id', async () => {
    const change = await noesis.writeChange(CHANGE);
    const path = await workingFile('design-doc.json', designDoc);

    const result = await call('create_design_doc_in_change', { change, path });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      designDoc: {
        id: DESIGN_DOC_ID,
        name: designDoc.name,
        implemented: false,
      },
    });
    expect(textOf(result)).toContain(
      `Created design document ${DESIGN_DOC_ID}`,
    );
    const stored = await noesis.findDesignDoc.handle({
      change,
      id: DESIGN_DOC_ID,
    });
    expect(stored.name).toBe(designDoc.name);
  });

  it('reports an unknown change in-band', async () => {
    const path = await workingFile('design-doc.json', designDoc);

    const result = await call('create_design_doc_in_change', {
      change: '2026-01-01-no-such-change',
      path,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('No change "2026-01-01-no-such-change"');
    expect(textOf(result)).toContain('create_change');
  });

  it('reports a value that is not a change id at all', async () => {
    const path = await workingFile('design-doc.json', designDoc);

    const result = await call('create_design_doc_in_change', {
      change: 'Payment Retry',
      path,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('Invalid change id');
  });

  it('refuses a path outside the scratch directory', async () => {
    await noesis.writeChange(CHANGE);
    const outside = join(noesis.root, 'design-doc.json');
    await writeFile(outside, JSON.stringify(designDoc));

    const result = await call('create_design_doc_in_change', {
      change: CHANGE,
      path: outside,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('.noesis/sessions/');
  });

  it('answers a malformed design document with the issues to fix', async () => {
    const change = await noesis.writeChange(CHANGE);
    const path = await workingFile('design-doc.json', {
      ...designDoc,
      name: 42,
      buildingBlocks: { added: [{ id: 'not an id' }] },
    });

    const result = await call('create_design_doc_in_change', {
      change: CHANGE,
      path,
    });

    expect(result.isError).toBe(true);
    const text = textOf(result);
    expect(text).toContain('→ at name');
    expect(text).toContain('→ at buildingBlocks');
    expect(await noesis.listDesignDocsInChange.handle({ change })).toEqual([]);
  });

  it('refuses a working file that names an id: the server mints it', async () => {
    const change = await noesis.writeChange(CHANGE);
    const path = await workingFile('design-doc.json', {
      ...designDoc,
      id: '2020-01-01-chosen-by-agent',
    });

    const result = await call('create_design_doc_in_change', { change, path });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('Unrecognized key: "id"');
    expect(await noesis.listDesignDocsInChange.handle({ change })).toEqual([]);
  });

  it('refuses a key the design document does not know, rather than dropping it', async () => {
    const change = await noesis.writeChange(CHANGE);
    const path = await workingFile('design-doc.json', {
      ...designDoc,
      modules: { added: [], removed: [], modified: [], renamed: [] },
    });

    const result = await call('create_design_doc_in_change', { change, path });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('Unrecognized key: "renamed"');
    expect(textOf(result)).toContain('→ at modules');
  });

  it('answers a design document that breaks its rules with each field to fix', async () => {
    const change = await noesis.writeChange(CHANGE);
    const { id: _id, ...reviewed } = designDocFixture;
    const path = await workingFile('design-doc.json', reviewed);

    const result = await call('create_design_doc_in_change', { change, path });

    expect(result.isError).toBe(true);
    const text = textOf(result);
    expect(text).toContain('fix each field and call again');
    expect(text).toContain(
      '- modules.removed[module|sales.credit-notes]: nothing is scanned yet',
    );
    expect(text).toContain(
      '- modules.modified[module|sales.orders].definition: a human wrote or accepted this field with another value, or not at all',
    );
    expect(await noesis.listDesignDocsInChange.handle({ change })).toEqual([]);
  });
});

describe('list_design_docs_in_change', () => {
  it('answers an empty list, pointing to the create, when the change has none', async () => {
    const change = await noesis.writeChange(CHANGE);

    const result = await call('list_design_docs_in_change', { change });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({ designDocs: [] });
    expect(textOf(result)).toContain('create_design_doc_in_change');
  });

  it('lists every design document with its id, oldest first, without its content', async () => {
    const change = await noesis.writeChange(CHANGE);
    await noesis.writeDesignDoc(change, {
      ...greenFieldDesignDocFixture,
      id: '2026-01-02-refund-notes',
      name: 'Refund notes',
      implemented: true,
    });
    await noesis.writeDesignDoc(change, greenFieldDesignDocFixture);

    const result = await call('list_design_docs_in_change', { change });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      designDocs: [
        {
          id: greenFieldDesignDocFixture.id,
          name: greenFieldDesignDocFixture.name,
          implemented: false,
        },
        {
          id: '2026-01-02-refund-notes',
          name: 'Refund notes',
          implemented: true,
        },
      ],
    });
    expect(textOf(result)).toContain(
      `- ${greenFieldDesignDocFixture.id}: ${greenFieldDesignDocFixture.name}`,
    );
    expect(textOf(result)).toContain(
      '- 2026-01-02-refund-notes: Refund notes (implemented)',
    );
  });

  it('reports an unknown change in-band, with where to find its id', async () => {
    const result = await call('list_design_docs_in_change', {
      change: '2026-01-01-no-such-change',
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('No change "2026-01-01-no-such-change"');
    expect(textOf(result)).toContain('list_changes');
  });

  it('is advertised as read-only', async () => {
    const { tools } = await client.listTools();
    const list = tools.find(
      (tool) => tool.name === 'list_design_docs_in_change',
    );
    expect(list?.annotations?.readOnlyHint).toBe(true);
  });
});

describe('the design buffer tools', () => {
  const problem = {
    id: 'problem|Refunds take days',
    name: { value: 'Refunds take days' },
    stakeholder: { value: 'Support agents' },
    definition: { value: 'A customer waits days for the money.' },
  };

  it('writes the buffer as a working file, which the update reads back into it', async () => {
    const empty = await call('get_design_buffer', {
      workingFile: 'design-buffer.json',
    });
    const workingFile = join(files.dir, 'design-buffer.json');
    expect(empty.structuredContent).toEqual({ elements: [], workingFile });
    await writeFile(
      workingFile,
      JSON.stringify({ problems: { added: [problem] } }),
    );

    const updated = await call('update_design_buffer', { path: workingFile });

    const elements = ['added problem|Refunds take days'];
    expect(updated.isError).toBeFalsy();
    expect(updated.structuredContent).toEqual({ elements });
    const found = await call('get_design_buffer', {});
    expect(found.structuredContent).toEqual({
      elements,
      designBuffer: DesignBuffer.parse({ problems: { added: [problem] } }),
    });
  });

  it('refuses a buffer that breaks the rules of a design, saying how to fix it', async () => {
    const path = join(files.dir, 'design-buffer.json');
    await writeFile(
      path,
      JSON.stringify({
        problems: { added: [{ ...problem, stakeholder: undefined }] },
      }),
    );

    const result = await call('update_design_buffer', { path });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('stakeholder');
    expect(await noesis.findDesignBuffer.handle()).toEqual(
      DesignBuffer.empty(),
    );
  });
});

describe('get_design_doc_in_change', () => {
  it('answers the design document whole, with the author of every field', async () => {
    const change = await noesis.writeChange(CHANGE);
    await noesis.writeDesignDoc(change, designDocFixture);

    const result = await call('get_design_doc_in_change', {
      change,
      id: designDocFixture.id,
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      designDoc: DesignDocument.parse(designDocFixture),
    });
    expect(textOf(result)).toContain(`Design document ${designDocFixture.id}`);
  });

  it('writes the design document as a working file the update reads, answering only its path', async () => {
    const change = await noesis.writeChange(CHANGE);
    await noesis.writeDesignDoc(change, {
      ...greenFieldDesignDocFixture,
      implemented: true,
    });

    const result = await call('get_design_doc_in_change', {
      change,
      id: greenFieldDesignDocFixture.id,
      workingFile: 'design-doc.json',
    });

    expect(result.isError).toBeFalsy();
    const workingFile = join(files.dir, 'design-doc.json');
    expect(result.structuredContent).toEqual({ workingFile });
    expect(textOf(result)).toContain('update_design_doc_in_change');
    const written = JSON.parse(await readFile(workingFile, 'utf8')) as Record<
      string,
      unknown
    >;
    expect(written).not.toContainKey('id');
    expect(written).not.toContainKey('implementedAt');
    expect(written).toMatchObject({ name: greenFieldDesignDocFixture.name });

    const updated = await call('update_design_doc_in_change', {
      change,
      id: greenFieldDesignDocFixture.id,
      path: workingFile,
    });

    expect(updated.isError).toBeFalsy();
    const stored = await noesis.findDesignDoc.handle({
      change,
      id: DesignDocId.parse(greenFieldDesignDocFixture.id),
    });
    expect(stored).toEqual(
      DesignDocument.parse({
        ...greenFieldDesignDocFixture,
        implemented: true,
      }),
    );
  });

  it('refuses a working file named by a path, writing nothing', async () => {
    const change = await noesis.writeChange(CHANGE);
    await noesis.writeDesignDoc(change, greenFieldDesignDocFixture);

    const result = await call('get_design_doc_in_change', {
      change,
      id: greenFieldDesignDocFixture.id,
      workingFile: '../design-doc.json',
    });

    expect(result.isError).toBe(true);
    expect(await readdir(files.sessionsRoot)).not.toContain('design-doc.json');
  });

  it('answers an id that names no design document in-band, with where to find it', async () => {
    const change = await noesis.writeChange(CHANGE);

    const result = await call('get_design_doc_in_change', {
      change,
      id: DESIGN_DOC_ID,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(`No design document "${DESIGN_DOC_ID}"`);
    expect(textOf(result)).toContain('list_design_docs_in_change');
  });

  it('reports an unknown change in-band', async () => {
    const result = await call('get_design_doc_in_change', {
      change: '2026-01-01-no-such-change',
      id: DESIGN_DOC_ID,
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('No change "2026-01-01-no-such-change"');
  });

  it('is advertised as read-only', async () => {
    const { tools } = await client.listTools();
    const get = tools.find((tool) => tool.name === 'get_design_doc_in_change');
    expect(get?.annotations?.readOnlyHint).toBe(true);
  });
});

describe('update_design_doc_in_change', () => {
  it('replaces the design document at its id', async () => {
    const change = await noesis.writeChange(CHANGE);
    const path = await workingFile('design-doc.json', designDoc);
    await call('create_design_doc_in_change', { change, path });

    const result = await call('update_design_doc_in_change', {
      change,
      id: DESIGN_DOC_ID,
      path: await workingFile('design-doc.json', {
        ...designDoc,
        implemented: true,
      }),
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      designDoc: { id: DESIGN_DOC_ID, implemented: true },
    });
    expect(textOf(result)).toContain(
      `Updated design document ${DESIGN_DOC_ID}`,
    );
    expect(await noesis.listDesignDocsInChange.handle({ change })).toHaveLength(
      1,
    );
  });

  it('answers a version that breaks the rules with each field to fix, keeping the stored one', async () => {
    const change = await noesis.writeChange(CHANGE);
    await call('create_design_doc_in_change', {
      change,
      path: await workingFile('design-doc.json', designDoc),
    });
    const stored = await noesis.findDesignDoc.handle({
      change,
      id: DESIGN_DOC_ID,
    });

    const result = await call('update_design_doc_in_change', {
      change,
      id: DESIGN_DOC_ID,
      path: await workingFile('design-doc.json', {
        ...designDoc,
        behaviors: { removed: ['behavior|sales.orders.Order.cancel'] },
      }),
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(
      '- behaviors.removed[behavior|sales.orders.Order.cancel]: nothing is scanned yet',
    );
    expect(
      await noesis.findDesignDoc.handle({ change, id: DESIGN_DOC_ID }),
    ).toEqual(stored);
  });

  it('answers an id that names no design document in-band', async () => {
    const change = await noesis.writeChange(CHANGE);

    const result = await call('update_design_doc_in_change', {
      change,
      id: DESIGN_DOC_ID,
      path: await workingFile('design-doc.json', designDoc),
    });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain(`No design document "${DESIGN_DOC_ID}"`);
    expect(await noesis.listDesignDocsInChange.handle({ change })).toEqual([]);
  });
});
