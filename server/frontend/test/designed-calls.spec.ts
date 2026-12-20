import { describe, expect, it } from 'bun:test';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { designedCallsOf } from '../src/features/system-model/ui/exploration/designed-calls';

const call = (from: string, to: string) => ({
  kind: 'behavior_invokes_behavior',
  from,
  to,
});

describe('the calls a design changes', () => {
  it('reads each designed call by caller and callee, and keeps the removed ones to draw', () => {
    const document = {
      relations: {
        added: [call('behavior|a.A.add', 'behavior|a.B.get')],
        modified: [call('behavior|a.A.add', 'behavior|a.B.put')],
        removed: [
          call('behavior|a.A.add', 'behavior|a.B.drop'),
          { kind: 'has_state', from: 'building_block|a.A', name: 'x' },
        ],
      },
    } as unknown as DesignDocumentInput;
    const { changes, removed } = designedCallsOf(document);
    expect([...changes]).toEqual([
      ['behavior|a.A.add->behavior|a.B.get', 'added'],
      ['behavior|a.A.add->behavior|a.B.put', 'modified'],
      ['behavior|a.A.add->behavior|a.B.drop', 'removed'],
    ]);
    expect(removed).toEqual([['behavior|a.A.add', 'behavior|a.B.drop']]);
  });
});
