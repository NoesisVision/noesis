import { describe, expect, it } from 'bun:test';
import { z } from 'zod';
import {
  ActorId,
  BehaviorId,
  BuildingBlockId,
  DeployableUnitId,
  DeploymentContainerId,
  ElementId,
  ElementName,
  LayerId,
  LibraryId,
  ManualProcessId,
  ModuleId,
  RuleId,
  ScenarioId,
  DecisionId,
  ProblemId,
  SystemId,
} from '#backend/app/element-id';

const BAD_NAMES = ['', ' ', ' a', 'a ', 'a.b', '.', 'a\tb ', 'a|b', '|'];

describe('ElementName', () => {
  it('accepts a name with no separator and no padding', () => {
    for (const name of ['a', 'Refund', 'two words', 'x-y_z']) {
      expect(ElementName.safeParse(name).success).toBe(true);
    }
  });

  it.each(BAD_NAMES)('rejects %j', (name) => {
    expect(ElementName.safeParse(name).success).toBe(false);
  });
});

describe('ModuleId', () => {
  it('accepts a path of any depth with the module kind', () => {
    for (const value of [
      'module|sales',
      'module|sales.orders',
      'module|a.b.c.d',
    ]) {
      expect(ModuleId.safeParse(value).success).toBe(true);
    }
  });

  it.each([
    '',
    'sales',
    'module|',
    '|sales',
    'building_block|sales',
    'module|sales|module',
    'module|a.',
    'module|.a',
    'module|a..b',
    'module|a. b',
    'module| a.b',
  ])('rejects %j', (value) => {
    expect(ModuleId.safeParse(value).success).toBe(false);
  });

  it('builds a root module and one within it', () => {
    const root = ModuleId.root('sales');
    expect(root).toBe(ModuleId.parse('module|sales'));
    expect(ModuleId.within(root, 'orders')).toBe(
      ModuleId.parse('module|sales.orders'),
    );
  });

  it.each(BAD_NAMES)('refuses to build from the name %j', (name) => {
    expect(() => ModuleId.root(name)).toThrow(z.ZodError);
    expect(() => ModuleId.within(ModuleId.root('sales'), name)).toThrow(
      z.ZodError,
    );
  });

  it('knows its parent and name', () => {
    const root = ModuleId.root('sales');
    const child = ModuleId.within(root, 'orders');
    expect(ModuleId.parentOf(child)).toBe(root);
    expect(ModuleId.parentOf(root)).toBeNull();
    expect(ElementId.nameOf(child)).toBe('orders');
  });

  it('advertises the pattern', () => {
    expect(z.toJSONSchema(ModuleId, { io: 'input' })).toMatchObject({
      type: 'string',
      pattern: expect.stringContaining('module'),
    });
  });
});

describe('BuildingBlockId', () => {
  it('needs a module before its name', () => {
    expect(
      BuildingBlockId.safeParse('building_block|sales.orders.Refund').success,
    ).toBe(true);
    expect(BuildingBlockId.safeParse('building_block|Refund').success).toBe(
      false,
    );
    expect(BuildingBlockId.safeParse('module|sales.Refund').success).toBe(
      false,
    );
  });

  it('is built in its module and knows it', () => {
    const module = ModuleId.within(ModuleId.root('sales'), 'orders');
    const block = BuildingBlockId.within(module, 'Refund');
    expect(block).toBe(
      BuildingBlockId.parse('building_block|sales.orders.Refund'),
    );
    expect(ModuleId.containing(block)).toBe(module);
    expect(ElementId.nameOf(block)).toBe('Refund');
  });

  it('refuses a name that would nest it one level deeper', () => {
    expect(() => BuildingBlockId.within(ModuleId.root('sales'), 'x.y')).toThrow(
      z.ZodError,
    );
  });
});

describe('BehaviorId', () => {
  it('needs a building block before its name', () => {
    expect(BehaviorId.safeParse('behavior|sales.Refund.issue').success).toBe(
      true,
    );
    expect(BehaviorId.safeParse('behavior|sales.Refund').success).toBe(false);
    expect(
      BehaviorId.safeParse('building_block|sales.Refund.issue').success,
    ).toBe(false);
  });

  it('is built on its building block and knows it', () => {
    const block = BuildingBlockId.parse('building_block|sales.orders.Refund');
    const behavior = BehaviorId.within(block, 'issue');
    expect(behavior).toBe(
      BehaviorId.parse('behavior|sales.orders.Refund.issue'),
    );
    expect(BuildingBlockId.containing(behavior)).toBe(block);
    expect(ModuleId.containing(behavior)).toBe(
      ModuleId.parse('module|sales.orders'),
    );
    expect(ElementId.nameOf(behavior)).toBe('issue');
  });
});

describe('RuleId', () => {
  it('needs a module before its name', () => {
    expect(RuleId.safeParse('rule|sales.Non-empty order').success).toBe(true);
    expect(RuleId.safeParse('rule|Non-empty order').success).toBe(false);
  });

  it('is built on the module of the behavior that governs it', () => {
    const rule = RuleId.within(
      ModuleId.parse('module|sales.orders'),
      'Non-empty order',
    );
    expect(rule).toBe(RuleId.parse('rule|sales.orders.Non-empty order'));
    expect(ElementId.nameOf(rule)).toBe('Non-empty order');
  });
});

describe('ScenarioId', () => {
  it('needs what it illustrates before its name: a rule in a module, or a manual process', () => {
    expect(
      ScenarioId.safeParse('scenario|sales.Non-empty order.Refused').success,
    ).toBe(true);
    expect(
      ScenarioId.safeParse('scenario|Refund a return.Refunded').success,
    ).toBe(true);
    expect(ScenarioId.safeParse('scenario|Refused').success).toBe(false);
  });

  it('is built on its rule', () => {
    const rule = RuleId.parse('rule|sales.Non-empty order');
    expect(ScenarioId.within(rule, 'Refused')).toBe(
      ScenarioId.parse('scenario|sales.Non-empty order.Refused'),
    );
  });

  it('is built on its manual process', () => {
    const process = ManualProcessId.of('Refund a return');
    expect(ScenarioId.within(process, 'Refunded')).toBe(
      ScenarioId.parse('scenario|Refund a return.Refunded'),
    );
  });

  it('tells what it illustrates: a manual process by one container, a rule by two or more', () => {
    expect(
      ScenarioId.illustrated(
        ScenarioId.parse('scenario|Refund a return.Refunded'),
      ),
    ).toBe(ManualProcessId.of('Refund a return'));
    expect(
      ScenarioId.illustrated(
        ScenarioId.parse('scenario|sales.orders.Non-empty order.Refused'),
      ),
    ).toBe(RuleId.parse('rule|sales.orders.Non-empty order'));
  });
});

describe('ActorId', () => {
  it('is its kind, then its name, in no module', () => {
    expect(ActorId.of('Support agent')).toBe(
      ActorId.parse('actor|Support agent'),
    );
    for (const value of ['actor|', 'actor|sales.Clerk', 'actor| Clerk']) {
      expect(ActorId.safeParse(value).success).toBe(false);
    }
    expect(() => ActorId.of('sales.Clerk')).toThrow();
  });
});

describe('ManualProcessId', () => {
  it('is its kind, then its name, in no module', () => {
    expect(ManualProcessId.of('Refund a returned order')).toBe(
      ManualProcessId.parse('manual_process|Refund a returned order'),
    );
    for (const value of [
      'manual_process|',
      'manual_process|sales.Refund',
      'actor|Refund',
    ]) {
      expect(ManualProcessId.safeParse(value).success).toBe(false);
    }
    expect(() => ManualProcessId.of('a|b')).toThrow();
  });
});

describe('ProblemId', () => {
  it('is its kind, then its name, in no module', () => {
    expect(ProblemId.of('Refunds take days')).toBe(
      ProblemId.parse('problem|Refunds take days'),
    );
    for (const value of ['problem|', 'problem|sales.Slow', 'decision|Slow']) {
      expect(ProblemId.safeParse(value).success).toBe(false);
    }
    expect(() => ProblemId.of('a|b')).toThrow();
  });
});

describe('DecisionId', () => {
  it('is its kind, then its name, in no module', () => {
    expect(DecisionId.of('Refund by line')).toBe(
      DecisionId.parse('decision|Refund by line'),
    );
    for (const value of ['decision|', 'decision|sales.By line', 'problem|a']) {
      expect(DecisionId.safeParse(value).success).toBe(false);
    }
    expect(() => DecisionId.of('a|b')).toThrow();
  });
});

describe('SystemId', () => {
  it('is its kind, then the whole name of its repository, dots included', () => {
    const system = SystemId.of('noesis.vision');
    expect(system).toBe(SystemId.parse('system|noesis.vision'));
    expect(ElementId.nameOf(system)).toBe('noesis.vision');
    for (const value of ['system|', 'system| shop', 'system|a|b', 'module|a']) {
      expect(SystemId.safeParse(value).success).toBe(false);
    }
  });
});

describe('LayerId', () => {
  it('is its kind, then its name, in no module', () => {
    expect(LayerId.of('domain')).toBe(LayerId.parse('layer|domain'));
    for (const value of ['layer|', 'layer|sales.domain', 'layer| domain']) {
      expect(LayerId.safeParse(value).success).toBe(false);
    }
    expect(() => LayerId.of('sales.domain')).toThrow();
  });
});

describe('DeploymentContainerId', () => {
  it('is its kind, then its name, in no module', () => {
    expect(DeploymentContainerId.of('Orders cluster')).toBe(
      DeploymentContainerId.parse('deployment_container|Orders cluster'),
    );
    for (const value of [
      'deployment_container|',
      'deployment_container|eu.Orders',
      'layer|Orders',
    ]) {
      expect(DeploymentContainerId.safeParse(value).success).toBe(false);
    }
    expect(() => DeploymentContainerId.of('a|b')).toThrow();
  });
});

describe('DeployableUnitId', () => {
  it('is its kind, then its whole artifact name, dots included', () => {
    const unit = DeployableUnitId.of('MyCompany.Sales.Api');
    expect(unit).toBe(
      DeployableUnitId.parse('deployable_unit|MyCompany.Sales.Api'),
    );
    expect(ElementId.nameOf(unit)).toBe('MyCompany.Sales.Api');
    for (const value of [
      'deployable_unit|',
      'deployable_unit| shop-api',
      'deployable_unit|a|b',
      'library|shop-api',
    ]) {
      expect(DeployableUnitId.safeParse(value).success).toBe(false);
    }
  });
});

describe('LibraryId', () => {
  it('is its kind, then its whole artifact name, dots included', () => {
    const library = LibraryId.of('MyCompany.Sales.DeepModel');
    expect(library).toBe(LibraryId.parse('library|MyCompany.Sales.DeepModel'));
    expect(ElementId.nameOf(library)).toBe('MyCompany.Sales.DeepModel');
    for (const value of ['library|', 'library|shop-domain ', 'library|a|b']) {
      expect(LibraryId.safeParse(value).success).toBe(false);
    }
  });
});

describe('ElementId', () => {
  it('accepts each kind and rejects an unknown kind or a value too shallow for its kind', () => {
    for (const value of [
      'module|a',
      'building_block|a.b',
      'behavior|a.b.c',
      'rule|a.b',
      'scenario|a.b.c',
      'actor|Support agent',
      'manual_process|Refund a returned order',
    ]) {
      expect(ElementId.parse(value)).toBe(value as ElementId);
    }
    for (const value of [
      'thing|a',
      'a',
      '|a',
      'module|',
      'behavior|a.b',
      'actor|a.b',
      'manual_process|',
    ]) {
      expect(ElementId.safeParse(value).success).toBe(false);
    }
  });

  it('tells the kinds apart', () => {
    const ids = [
      'module|a',
      'building_block|a.b',
      'behavior|a.b.c',
      'rule|a.b',
      'scenario|a.b.c',
      'actor|a',
      'manual_process|a',
      'deployable_unit|a.b',
      'library|a.b',
      'layer|a',
      'deployment_container|a',
      'system|a.b',
      'problem|a',
      'decision|a',
    ].map((v) => ElementId.parse(v));
    const only = (index: number) => ids.map((_, i) => i === index);
    expect(ids.map(ElementId.isModule)).toEqual(only(0));
    expect(ids.map(ElementId.isBuildingBlock)).toEqual(only(1));
    expect(ids.map(ElementId.isBehavior)).toEqual(only(2));
    expect(ids.map(ElementId.isRule)).toEqual(only(3));
    expect(ids.map(ElementId.isScenario)).toEqual(only(4));
    expect(ids.map(ElementId.isActor)).toEqual(only(5));
    expect(ids.map(ElementId.isManualProcess)).toEqual(only(6));
    expect(ids.map(ElementId.isDeployableUnit)).toEqual(only(7));
    expect(ids.map(ElementId.isLibrary)).toEqual(only(8));
    expect(ids.map(ElementId.isLayer)).toEqual(only(9));
    expect(ids.map(ElementId.isDeploymentContainer)).toEqual(only(10));
    expect(ids.map(ElementId.isSystem)).toEqual(only(11));
    expect(ids.map(ElementId.isProblem)).toEqual(only(12));
    expect(ids.map(ElementId.isDecision)).toEqual(only(13));
    expect(
      ids.map((id) =>
        ElementId.match(id, {
          module: () => 'module',
          buildingBlock: () => 'building block',
          behavior: () => 'behavior',
          rule: () => 'rule',
          scenario: () => 'scenario',
          actor: () => 'actor',
          manualProcess: () => 'manual process',
          deployableUnit: () => 'deployable unit',
          library: () => 'library',
          layer: () => 'layer',
          deploymentContainer: () => 'deployment container',
          system: () => 'system',
          problem: () => 'problem',
          decision: () => 'decision',
        }),
      ),
    ).toEqual([
      'module',
      'building block',
      'behavior',
      'rule',
      'scenario',
      'actor',
      'manual process',
      'deployable unit',
      'library',
      'layer',
      'deployment container',
      'system',
      'problem',
      'decision',
    ]);
  });

  it('reports a bad element at its path', () => {
    const Dto = z.object({ elements: z.array(ElementId) });
    const result = Dto.safeParse({ elements: ['module|a', 'behavior|a.b'] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['elements', 1]);
  });

  it('is the same string on the wire and in the domain', () => {
    const Dto = z.object({ elements: z.array(ElementId) });
    const wire = { elements: ['module|a', 'behavior|a.b.c'] };
    expect(z.encode(Dto, Dto.parse(wire))).toEqual(wire);
  });
});
