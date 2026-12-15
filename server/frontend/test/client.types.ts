import type { api } from '../src/shared/api/client';

export async function checkJsonClient(client: typeof api) {
  const data = await client.changes[':id'].$get({ param: { id: 'retry' } });
  const name: string = data.change.name;
  void name;
  // @ts-expect-error HTTP errors are thrown, not returned as success data.
  void data.error;
  // @ts-expect-error The result is already parsed JSON.
  data.json();
  // @ts-expect-error Request validation types remain intact.
  await client.changes[':id'].$get({ param: {} });
}

export async function checkDesignDocClient(client: typeof api) {
  const data = await client.changes[':change']['design-docs'][':id'].$get({
    param: { change: 'test-2', id: 'doc-refunds' },
  });
  const id: string | undefined = data.document.buildingBlocks?.added?.[0]?.id;
  const name: string = data.document.name;
  void [id, name];
  // @ts-expect-error The tree is the reader's; the wire carries none.
  void data.outline;
}
