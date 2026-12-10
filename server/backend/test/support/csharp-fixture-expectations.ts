/*
 * What the projection makes of the C# fixture solution under
 * code-parsers/dotnet/test/fixtures (its annotated part is CSharpSyntax/Projection
 * and CSharpSyntax.OtherProject/ProjectionFromOtherProject.cs). Shared by the
 * unit test over the golden code model and the e2e test over a real scan.
 *
 * `INVOKES` names the behaviors every behavior declared under
 * CSharpSyntax/Projection/Invocations invokes (its `behavior_invokes_behavior`
 * relations), sorted by id: which, not in which order, by the rules of
 * section 11 of docs/plans/code-model-to-system-model.md as they stand today.
 * Entries that pin a known gap say so, so the test that flips when the gap is
 * closed is easy to find.
 */

const INVOCATIONS = 'Projection.Invocations';

/** A behavior of the Invocations module. */
export const behavior = (name: string): string =>
  `behavior|${INVOCATIONS}.${name}`;

/** One of the leaf behaviors every chain ends at. */
const reached = (name: string): string => behavior(`Reached.${name}`);

/**
 * By behavior id, the behaviors it invokes, sorted by id, for every behavior
 * under Projection.Invocations except the leaves (`Reached.*`), which invoke
 * nothing.
 */
export const INVOKES: Record<string, string[]> = {
  // --- InterfaceDispatch.cs ------------------------------------------------
  // A call through a block interface reaches the interface's behavior, and
  // nothing below it: the walk never goes down to the implementors.
  [behavior('CallsThroughBlockInterface.ViaParameter')]: [
    behavior('BlockInterface.Contract'),
  ],
  [behavior('CallsThroughBlockInterface.ViaField')]: [
    behavior('BlockInterface.Contract'),
  ],
  [behavior('CallsThroughBlockInterface.ViaCastToInterface')]: [
    behavior('BlockInterface.Contract'),
  ],
  // A call on a block implementor reaches its own behavior and, upwards, the
  // interface's (R11.2).
  [behavior('CallsThroughBlockInterface.ViaBlockImplementor')]: [
    behavior('BlockImplementorA.Contract'),
    behavior('BlockInterface.Contract'),
  ],
  // A call on a non-block implementor resolves upwards to the interface's.
  [behavior('CallsThroughBlockInterface.ViaNonBlockImplementor')]: [
    behavior('BlockInterface.Contract'),
  ],
  // R11.1: every implementor's calls are attributed to the interface
  // behavior, block implementors and explicit implementations included.
  [behavior('BlockInterface.Contract')]: [
    reached('ByBlockImplementorA'),
    reached('ByBlockImplementorB'),
    reached('ByExplicitBlockImplementor'),
    reached('ByExplicitNonBlockImplementor'),
    reached('ByNonBlockImplementor'),
  ],
  [behavior('BlockImplementorA.Contract')]: [reached('ByBlockImplementorA')],
  [behavior('BlockImplementorB.Contract')]: [reached('ByBlockImplementorB')],
  // Known gap: an interface that is no block has a bodiless member with no
  // outgoing calls, so the walk ends there and the implementors are invisible.
  [behavior('CallsThroughNonBlockInterface.Via')]: [],
  [behavior('NonBlockInterfaceImplementorA.Contract')]: [
    reached('ByNonBlockInterfaceImplementorA'),
  ],
  [behavior('NonBlockInterfaceImplementorB.Contract')]: [
    reached('ByNonBlockInterfaceImplementorB'),
  ],
  // A default interface member is a behavior with a body of its own.
  [behavior('CallsDefaultMember.Via')]: [
    behavior('InterfaceWithDefaultMember.WithDefaultBody'),
  ],
  [behavior('InterfaceWithDefaultMember.WithDefaultBody')]: [
    behavior('InterfaceWithDefaultMember.Required'),
  ],
  [behavior('InterfaceWithDefaultMember.Required')]: [
    reached('ByRequiredMember'),
  ],
  [behavior('ImplementsRequiredMemberOnly.Required')]: [
    reached('ByRequiredMember'),
  ],
  // The interface member is satisfied by a non-block base class's method:
  // its calls land on the interface behavior; the block has no behavior of
  // its own for it.
  [behavior('ContractSatisfiedByBase.Provided')]: [
    reached('ByBaseProvidedMember'),
  ],
  // Overloads collapse into one behavior (R9.3) whose invokes is the union,
  // although they implement members of two different interfaces.
  [behavior('ImplementsTwoContracts.ApplyOn')]: [
    reached('ByFirstContract'),
    reached('BySecondContract'),
  ],
  [behavior('FirstContract.ApplyOn')]: [reached('ByFirstContract')],
  [behavior('SecondContract.ApplyOn')]: [reached('BySecondContract')],

  // --- BaseClassDispatch.cs ------------------------------------------------
  [behavior('CallsThroughBase.Template')]: [
    behavior('BlockBase.TemplateMethod'),
  ],
  [behavior('CallsThroughBase.Virtual')]: [
    behavior('BlockBase.VirtualWithBody'),
  ],
  [behavior('CallsThroughBase.Hook')]: [behavior('BlockBase.PublicHook')],
  [behavior('CallsThroughBase.OverrideOnDerived')]: [
    behavior('BlockBase.PublicHook'),
    behavior('BlockDerivedA.PublicHook'),
  ],
  [behavior('CallsThroughBase.NonVirtualOnDerived')]: [
    behavior('BlockBase.NonVirtual'),
  ],
  // The template method reaches the public abstract hook, a behavior. The
  // protected hook is no behavior and has no body: known gap, the calls made
  // by its overrides (Reached.By*ProtectedHook) are attributed to nothing.
  [behavior('BlockBase.TemplateMethod')]: [behavior('BlockBase.PublicHook')],
  // R11.1: every override's calls are attributed to the abstract behavior,
  // through a non-block intermediate too.
  [behavior('BlockBase.PublicHook')]: [
    reached('ByDerivedAPublicHook'),
    reached('ByDerivedBPublicHook'),
    reached('ByDerivedThroughIntermediate'),
    reached('ByIntermediatePublicHook'),
    reached('ByNonBlockDerivedPublicHook'),
  ],
  // The virtual's own body, plus what its override adds; `base.VirtualWithBody()`
  // resolves to the behavior itself and is dropped (R11.3).
  [behavior('BlockBase.VirtualWithBody')]: [
    reached('ByBaseBody'),
    reached('ByDerivedAVirtual'),
  ],
  [behavior('BlockBase.NonVirtual')]: [reached('ByBaseOnly')],
  [behavior('BlockDerivedA.PublicHook')]: [reached('ByDerivedAPublicHook')],
  [behavior('BlockDerivedA.VirtualWithBody')]: [
    behavior('BlockBase.VirtualWithBody'),
    reached('ByDerivedAVirtual'),
  ],
  [behavior('BlockDerivedB.PublicHook')]: [reached('ByDerivedBPublicHook')],
  // `base.PublicHook()` on the non-block intermediate resolves upwards to the
  // abstract behavior.
  [behavior('BlockDerivedThroughIntermediate.PublicHook')]: [
    behavior('BlockBase.PublicHook'),
    reached('ByDerivedThroughIntermediate'),
  ],

  // --- GenericDispatch.cs --------------------------------------------------
  // Known gap: the call on the constrained type parameter resolves to the
  // non-block constraint interface's bodiless member, whatever the type
  // argument (inferred, explicit or open), so the modifiers are invisible.
  [behavior('ConstrainedGenericSteps.ApplyInferred')]: [],
  [behavior('ConstrainedGenericSteps.ApplyExplicit')]: [],
  [behavior('ConstrainedGenericSteps.ApplyOpen')]: [],
  [behavior('ConstrainedGenericSteps.ApplyDirect')]: [
    behavior('ModifierA.Modify'),
  ],
  [behavior('ModifierA.Modify')]: [reached('ByModifierA')],
  [behavior('ModifierB.Modify')]: [reached('ByModifierB')],
  // A generic block interface has one behavior whatever the type argument
  // at the call site: closed, open, or cast to two closings.
  [behavior('CallsThroughGenericInterface.ViaClosed')]: [
    behavior('GenericBlockInterface.Load'),
  ],
  [behavior('CallsThroughGenericInterface.ViaOpen')]: [
    behavior('GenericBlockInterface.Load'),
  ],
  [behavior('CallsThroughGenericInterface.ViaImplementedTwice')]: [
    behavior('GenericBlockInterface.Load'),
  ],
  [behavior('CallsThroughGenericInterface.ViaClosedImplementor')]: [
    behavior('ClosedImplementor.Load'),
    behavior('GenericBlockInterface.Load'),
  ],
  [behavior('CallsThroughGenericInterface.ViaOpenImplementorClosed')]: [
    behavior('GenericBlockInterface.Load'),
    behavior('OpenImplementor.Load'),
  ],
  [behavior('GenericBlockInterface.Load')]: [
    reached('ByClosedImplementor'),
    reached('ByImplementedTwiceA'),
    reached('ByImplementedTwiceB'),
    reached('ByOpenImplementor'),
  ],
  [behavior('ClosedImplementor.Load')]: [reached('ByClosedImplementor')],
  [behavior('OpenImplementor.Load')]: [reached('ByOpenImplementor')],
  // A static abstract member called through the type parameter.
  [behavior('CallsThroughTypeParameter.Create')]: [
    behavior('StaticAbstractBlockInterface.Create'),
  ],
  [behavior('CallsThroughTypeParameter.CreateConcrete')]: [
    behavior('CreatedViaStaticAbstract.Create'),
    behavior('StaticAbstractBlockInterface.Create'),
  ],
  [behavior('StaticAbstractBlockInterface.Create')]: [
    reached('ByStaticAbstractImplementor'),
  ],
  [behavior('CreatedViaStaticAbstract.Create')]: [
    reached('ByStaticAbstractImplementor'),
  ],

  // --- CallChains.cs -------------------------------------------------------
  [behavior('CallChains.ThreeStepsDeep')]: [reached('ByThreeSteps')],
  [behavior('CallChains.ThroughGenericStep')]: [
    behavior('ModifierA.Modify'),
    reached('ByGenericStep'),
  ],
  [behavior('CallChains.ThroughCycle')]: [reached('ByCycle')],
  // Steps may pass through an excluded namespace and another artifact.
  [behavior('CallChains.ThroughExcludedNamespace')]: [
    reached('ByExcludedStep'),
  ],
  [behavior('CallChains.ThroughOtherProject')]: [
    'behavior|OtherProject.Projection.BlockFromOtherProject.Target',
  ],
  [behavior('CallChains.ThroughAwaitedStep')]: [reached('ByAwaitedStep')],
  // Calls inside lambdas and local functions belong to the enclosing method.
  [behavior('CallChains.ThroughLambda')]: [
    behavior('ModifierA.Modify'),
    reached('ByLambda'),
  ],
  [behavior('CallChains.ThroughLocalFunction')]: [reached('ByLocalFunction')],
  // R11.4: a constructor ends the walk, whatever its body calls.
  [behavior('CallChains.ThroughConstructor')]: [],
  // R11.3: the overload is the same behavior and is dropped.
  [behavior('CallChains.CallsOwnOverload')]: [reached('ByOverload')],
  [behavior('CallChains.MutualA')]: [behavior('CallChains.MutualB')],
  [behavior('CallChains.MutualB')]: [behavior('CallChains.MutualA')],
  // Known gaps in the parser: a delegate invocation and a user-defined
  // operator call produce no INVOKES edge yet.
  [behavior('CallChains.ThroughDelegateField')]: [],
  [behavior('CallChains.ThroughOperator')]: [],
  [behavior('OperatorBlock.Add')]: [reached('ByOperatorBody')],
  // An annotated private method is a behavior: the walk stops at it.
  [behavior('CallChains.CallsPrivateBehavior')]: [
    behavior('CallChains.Private behavior'),
  ],
  [behavior('CallChains.Private behavior')]: [reached('ByPrivateBehavior')],
};

/** Leaves nothing reaches: a call from a property getter or a field initialiser is attributed to nothing (R11.1). */
export const UNREACHED = [
  reached('ByPropertyGetter'),
  reached('ByFieldInitializer'),
  reached('ByDerivedAProtectedHook'),
  reached('ByDerivedBProtectedHook'),
  reached('ByNonBlockDerivedProtectedHook'),
  reached('ByConstructor'),
  reached('ByDelegate'),
];

/** The modules the fixture's .noesis/settings.json maps its namespaces to. */
export const MODULES = [
  'module|OtherProject',
  'module|OtherProject.Projection',
  'module|OtherProject.Projection.Layers',
  'module|OtherProject.Projection.Layers.WithNamespaceLayer',
  'module|Projection',
  'module|Projection.Behaviors',
  'module|Projection.Blocks',
  'module|Projection.Collaborators',
  'module|Projection.Delegates',
  'module|Projection.Exclusions',
  // CSharpSyntax.OtherProject declares a block there, and the exclusion
  // reaches CSharpSyntax only.
  'module|Projection.Exclusions.ExcludedByNamespace',
  'module|Projection.Exclusions.ExcludedByNamespaceButSibling',
  'module|Projection.Exclusions.NamespaceExclusionOnNestedType',
  'module|Projection.Invocations',
  'module|Projection.Layers',
  'module|Projection.Layers.ConflictingNamespaceLayers',
  'module|Projection.Layers.NamespaceLayerFromMainProject',
  'module|Projection.Layers.NamespaceLayerFromMainProject.SubNamespace',
  'module|Projection.Layers.NamespaceLayerFromOtherProject',
  'module|Projection.Layers.NamespaceLayerFromOtherProject.SubNamespace',
  'module|Projection.Layers.NamespaceLayerOfExcludedType',
  'module|Projection.Layers.NamespaceLayerOnNestedType',
  'module|Projection.Layers.SameNamespaceLayerTwice',
  'module|Projection.Layers.WithNamespaceLayer',
  'module|Projection.Layers.WithNamespaceLayer.SubNamespace',
  'module|Projection.Layers.WithNamespaceLayer.WithNearerNamespaceLayer',
  'module|Projection.Layers.WithNamespaceLayerButSibling',
  'module|Projection.State',
  'module|Projection.Unions',
  'module|TransitiveLibrary',
  'module|UnreferencedExecutable',
];

const union = (name: string): string =>
  `building_block|Projection.Unions.${name}`;
const unionBehavior = (name: string): string =>
  `behavior|Projection.Unions.${name}`;

/**
 * The C# 15 unions under CSharpSyntax/Projection/Unions: a union is a block
 * like any struct, nested case records keep the enclosing type's name, and
 * the compiler's `Value` is no state.
 */
export const UNIONS = {
  blocks: [
    [union('CallsThroughUnion'), 'domain_service'],
    [union('FirstCase'), 'value_object'],
    [union('SecondCase'), 'value_object'],
    [union('TopLevelUnion'), 'value_object'],
    [union('UnionHolder'), 'aggregate'],
    [union('UnionHolder NestedCaseA'), 'value_object'],
    [union('UnionHolder NestedCaseB'), 'value_object'],
    [union('UnionHolder NestedUnion'), 'value_object'],
  ],
  state: {
    [union('TopLevelUnion')]: [],
    [union('UnionHolder NestedUnion')]: [],
    [union('UnionHolder')]: [
      [
        'UnionFromOtherProjectAsState',
        'building_block|OtherProject.Projection.UnionFromOtherProject',
        '1',
      ],
      ['OptionalUnionAsState', union('TopLevelUnion'), '0..1'],
      ['UnionAsState', union('UnionHolder NestedUnion'), '1'],
    ],
  },
  behaviors: {
    [unionBehavior('CallsThroughUnion.ViaParameter')]: {
      input: [['value', union('TopLevelUnion'), '1']],
      output: [['primitive|boolean', '1']],
      invokes: [unionBehavior('TopLevelUnion.IsFirst')],
    },
    [unionBehavior('CallsThroughUnion.ViaState')]: {
      input: [['holder', union('UnionHolder'), '1']],
      output: [['primitive|integer', '1']],
      invokes: [unionBehavior('UnionHolder NestedUnion.Weight')],
    },
    [unionBehavior('CallsThroughUnion.ViaUnionFromOtherProject')]: {
      input: [['holder', union('UnionHolder'), '1']],
      output: [['primitive|boolean', '1']],
      invokes: [
        'behavior|OtherProject.Projection.UnionFromOtherProject.IsText',
      ],
    },
    [unionBehavior('TopLevelUnion.IsFirst')]: {
      input: [],
      output: [['primitive|boolean', '1']],
      invokes: [],
    },
    [unionBehavior('UnionHolder NestedUnion.Weight')]: {
      input: [],
      output: [['primitive|integer', '1']],
      invokes: [],
    },
    [unionBehavior('UnionHolder.UnionAsInput')]: {
      input: [
        ['input', union('TopLevelUnion'), '1'],
        ['nested', union('UnionHolder NestedUnion'), '1'],
      ],
      output: [],
      invokes: [],
    },
    [unionBehavior('UnionHolder.UnionAsOutput')]: {
      input: [],
      output: [[union('UnionHolder NestedUnion'), '1']],
      invokes: [],
    },
  },
} as const;

const kind = (name: string): string =>
  `building_block|Projection.Blocks.${name}`;

/**
 * The `[Dto]` types under CSharpSyntax/Projection/Blocks and the behavior
 * under Projection/Behaviors that takes and returns one: a class, a record
 * struct and an interface are `dto` blocks with the state they declare, and a
 * dto is data, so a message holds it as state and a behavior has it as input
 * and output.
 */
export const DTOS = {
  blocks: [
    [kind('DtoBlock'), 'dto'],
    [kind('DtoInterfaceBlock'), 'dto'],
    [kind('DtoRecordStructBlock'), 'dto'],
  ],
  state: {
    [kind('DtoBlock')]: [
      ['Id', kind('ValueObjectBlock'), '1'],
      ['Note', 'primitive|string', '0..1'],
    ],
    [kind('DtoInterfaceBlock')]: [['Value', 'primitive|integer', '1']],
    [kind('DtoRecordStructBlock')]: [['Value', 'primitive|integer', '1']],
    [kind('CommandWithDtoState')]: [
      ['Dto', kind('DtoBlock'), '1'],
      ['OptionalDto', kind('DtoInterfaceBlock'), '0..1'],
      ['ManyDtos', kind('DtoRecordStructBlock'), '*'],
    ],
  },
  behavior: 'behavior|Projection.Behaviors.BehaviorForms.DtoInputAndOutput',
  input: [['dto', kind('DtoBlock'), '1']],
  output: [[kind('DtoBlock'), '1']],
} as const;

/*
 * The fixture cases of the builder rules of tasks S2 to S7 ("Target rules"
 * in docs/arch/system-model-coverage-ecommerce-dotnet.md), as data: what the
 * model holds of them.
 *
 * Source paths are relative to the fixture directory; a scan of the whole
 * repository puts `code-parsers/dotnet/test/fixtures/` before them.
 */

const blockIn =
  (module: string) =>
  (name: string): string =>
    `building_block|${module}.${name}`;
const behaviorIn =
  (module: string) =>
  (name: string): string =>
    `behavior|${module}.${name}`;

const excluded = blockIn('Projection.Exclusions');
const EXCLUDED_TYPE = 'T:CSharpSyntax.Projection.Exclusions';
const excludedBehavior = behaviorIn('Projection.Exclusions');
const layered = blockIn('Projection.Layers');
const layeredInOther = blockIn('OtherProject.Projection.Layers');

/**
 * S2, CSharpSyntax/Projection/Exclusions: an excluded type is no block and
 * declares nothing, the blocks nested in it are dropped, and an excluded
 * member is no state, collaborator or behavior, though calls still pass
 * through an excluded method. A namespace exclusion reaches the declaring
 * project only, and no exclusion is inherited.
 */
export const EXCLUSIONS = {
  /**
   * Every block under Projection.Exclusions, as `[id, type]`. Kept: a block
   * deriving from an excluded one, the block of the other project in the
   * namespace CSharpSyntax excludes, and the namespace whose name only starts
   * like the excluded one's. Dropped: the marked types, what is nested in
   * one, and the namespace one type of CSharpSyntax excludes, with its
   * sub-namespace. The delegates are no blocks, excluded or not. A namespace
   * exclusion on a nested type is ignored: the nested type and its namespace
   * are kept.
   */
  blocks: [
    [excluded('BlockWithExcludedCapturedParameter'), 'domain_service'],
    [excluded('BlockWithExcludedMembers'), 'entity'],
    [excluded('BlockWithExcludedSignatureParts'), 'domain_service'],
    [excluded('DerivedFromExcludedBlockIsKept'), 'domain_service'],
    [
      excluded(
        'ExcludedByNamespace.OtherProjectBlockInNamespaceExcludedByMainProjectIsKept',
      ),
      'domain_service',
    ],
    [
      excluded(
        'ExcludedByNamespaceButSibling.BlockInSiblingWithSamePrefixIsKept',
      ),
      'domain_service',
    ],
    [excluded('KeptCollaborator'), 'domain_service'],
    [
      excluded(
        'NamespaceExclusionOnNestedType.BlockBesideNestedNamespaceExcluderIsKept',
      ),
      'domain_service',
    ],
    [
      excluded('NamespaceExclusionOnNestedType.OuterOfNestedNamespaceExcluder'),
      'domain_service',
    ],
    [
      excluded(
        'NamespaceExclusionOnNestedType.OuterOfNestedNamespaceExcluder NestedExcludesNamespaceIsKept',
      ),
      'value_object',
    ],
    [excluded('RecordWithExcludedPositionalParameter'), 'value_object'],
  ],
  /** Every module there: the sub-namespace of the excluded namespace is left without a block. */
  modules: [
    'module|Projection.Exclusions',
    'module|Projection.Exclusions.ExcludedByNamespace',
    'module|Projection.Exclusions.ExcludedByNamespaceButSibling',
    'module|Projection.Exclusions.NamespaceExclusionOnNestedType',
  ],
  /** No blocks, so no end of a relation: marked themselves, nested in a marked type, or in an excluded namespace. */
  blocksToDrop: [
    excluded('ExcludedBlock'),
    excluded('ExcludedBlock NestedInExcludedBlock'),
    excluded('ExcludedDataBlock'),
    excluded('ExcludedDelegateBlock'),
    excluded('DelegateBlockWithExcludedReturn'),
    excluded('ExcludedByNamespace.ExcludesItsNamespace'),
    excluded('ExcludedByNamespace.BlockInExcludedNamespace'),
    excluded('ExcludedByNamespace.SubNamespace.BlockInSubNamespaceOfExcluded'),
    layered('NamespaceLayerOfExcludedType.ExcludedTypeDeclaresNamespaceLayer'),
  ],
  /** No behaviors, so no end of a relation: a marked method, the method of a marked type, of a type in an excluded namespace, and a delegate, excluded or not. */
  behaviorsToDrop: [
    excludedBehavior('BlockWithExcludedMembers.ExcludedBehavior'),
    excludedBehavior('ExcludedBlock.BehaviorOfExcludedBlock'),
    excludedBehavior(
      'ExcludedByNamespace.ExcludesItsNamespace.BehaviorInExcludedNamespace',
    ),
    excludedBehavior('ExcludedDelegateBlock.ExcludedDelegateBlock'),
    excludedBehavior('ExcludedDelegateBlock.Never a behavior'),
    excludedBehavior(
      'DelegateBlockWithExcludedReturn.DelegateBlockWithExcludedReturn',
    ),
  ],
  /** Every behavior under Projection.Exclusions. */
  behaviors: [
    excludedBehavior('BlockWithExcludedCapturedParameter.UsesBothParameters'),
    excludedBehavior('BlockWithExcludedMembers.CallsExcludedBehaviors'),
    excludedBehavior('BlockWithExcludedMembers.KeptBehavior'),
    excludedBehavior(
      'BlockWithExcludedSignatureParts.BehaviorWithExcludedParameter',
    ),
    excludedBehavior(
      'BlockWithExcludedSignatureParts.BehaviorWithExcludedReturn',
    ),
    excludedBehavior('KeptCollaborator.ReachedThroughExcludedBlock'),
    excludedBehavior('KeptCollaborator.Work'),
  ],
  /**
   * The inputs, as `[name, position]`, and the outputs of the behaviors
   * with an excluded parameter or return: the inputs that stay keep the
   * position they have in the code.
   */
  signatures: {
    [excludedBehavior(
      'BlockWithExcludedSignatureParts.BehaviorWithExcludedParameter',
    )]: {
      inputs: [
        ['kept', 1],
        ['keptAfter', 3],
      ],
      output: [],
    },
    [excludedBehavior(
      'BlockWithExcludedSignatureParts.BehaviorWithExcludedReturn',
    )]: { inputs: [['kept', 1]], output: [] },
  },
  record: excluded('RecordWithExcludedPositionalParameter'),
  /** `ExcludedPositional` is marked on the parameter it is written as. */
  stateOfRecord: [['KeptPositional', 'primitive|integer', '1']],
  /** What the scan says of the exclusions, at info level: a line for each marked block dropped, with what excludes it, and none for the excluded delegate, which is no block and declares nothing. */
  diagnostics: [
    `${EXCLUDED_TYPE}.ExcludedBlock is marked excluded from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedBlock+NestedInExcludedBlock is in ${EXCLUDED_TYPE}.ExcludedBlock, which is excluded from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedByNamespace.BlockInExcludedNamespace is in a namespace ${EXCLUDED_TYPE}.ExcludedByNamespace.ExcludesItsNamespace excludes from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedByNamespace.ExcludesItsNamespace is marked excluded from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedByNamespace.SubNamespace.BlockInSubNamespaceOfExcluded is in a namespace ${EXCLUDED_TYPE}.ExcludedByNamespace.ExcludesItsNamespace excludes from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedDataBlock is marked excluded from the scan; dropped`,
    'T:CSharpSyntax.Projection.Layers.NamespaceLayerOfExcludedType.ExcludedTypeDeclaresNamespaceLayer is marked excluded from the scan; dropped',
  ],
  /** At warning level: the namespace exclusion a nested type carries is ignored. */
  warnings: [
    `${EXCLUDED_TYPE}.NamespaceExclusionOnNestedType.OuterOfNestedNamespaceExcluder+NestedExcludesNamespaceIsKept: ExcludeFromScan(ApplyOnNamespace) on a nested type is ignored`,
  ],
  holder: excluded('BlockWithExcludedMembers'),
  /** `ExcludedState` and `ExcludedStateField` are marked, `StateTypedByExcludedBlock` loses its target. */
  stateOfHolder: [['KeptState', 'primitive|integer', '1']],
  caller: excludedBehavior('BlockWithExcludedMembers.CallsExcludedBehaviors'),
  /** Both targets are dropped, and the calls pass through them to what they call. */
  invokesOfCaller: [
    excludedBehavior('KeptCollaborator.ReachedThroughExcludedBlock'),
    excludedBehavior('KeptCollaborator.Work'),
  ],
  /** The input is typed by an excluded block. */
  inputOfCaller: [],
  derived: excluded('DerivedFromExcludedBlockIsKept'),
  /** The excluded base is no block to extend. */
  extendsOfDerived: [],
} as const;

const OTHER_PROJECT_EXCLUSION = excluded(
  'ExcludedByNamespace.OtherProjectBlockInNamespaceExcludedByMainProjectIsKept',
);

/**
 * S3 TARGET, CSharpSyntax/Projection/Layers and
 * CSharpSyntax.OtherProject/LayersInOtherProject.cs: by block, the layer it
 * is in (`null`: in no layer). Direct (own type, else the nearest enclosing
 * type that has one) beats namespace (nearest up the tree, the annotated
 * type's own project only) beats assembly; only CSharpSyntax.OtherProject
 * has an assembly layer, `Assembly`. A layer is not inherited from a base
 * type, and an excluded type declares none.
 */
export const LAYER_OF: Record<string, string | null> = {
  [layered('BlockInNoLayer')]: null,
  [layered('BlockWithDirectLayer')]: 'Direct',
  [layered('BlockWithDirectLayer NestedTakesOuterLayer')]: 'Direct',
  [layered('BlockWithDirectLayer NestedWithOwnLayer')]: 'Nested own',
  [layered('DerivedFromBlockWithDirectLayerIsInNoLayer')]: null,
  [layered('StructBlockWithDirectLayer')]: 'Direct',
  [layered(
    'OuterWithLayerThatIsNoBlock MiddleWithoutLayer DeeplyNestedTakesOuterLayerThroughMiddleWithoutLayer',
  )]: 'Outer that is no block',
  [layered('OuterWithFartherLayer')]: 'Farther outer',
  [layered(
    'OuterWithFartherLayer MiddleWithNearerLayer NestedTakesNearerOfTwoOuterLayers',
  )]: 'Nearer outer',
  [layered('WithNamespaceLayer.DeclaresNamespaceLayer')]: 'Namespace',
  [layered(
    'WithNamespaceLayer.DeclaresNamespaceLayer NestedUnderNamespaceLayer',
  )]: 'Namespace',
  [layered('WithNamespaceLayer.BlockUnderNamespaceLayer')]: 'Namespace',
  [layered('WithNamespaceLayer.DirectBeatsNamespaceLayer')]: 'Direct',
  [layered(
    'WithNamespaceLayer.DirectBeatsNamespaceLayer NestedTakesOuterDirectLayerBeforeNamespaceLayer',
  )]: 'Direct',
  [layered(
    'WithNamespaceLayer.SubNamespace.BlockInSubNamespaceUnderNamespaceLayer',
  )]: 'Namespace',
  // The nearest namespace layer wins; a type that is no block declares it.
  [layered(
    'WithNamespaceLayer.WithNearerNamespaceLayer.BlockUnderNearerNamespaceLayer',
  )]: 'Nearer namespace',
  // The namespace's name only starts like the one with the layer.
  [layered(
    'WithNamespaceLayerButSibling.BlockInSiblingWithSamePrefixIsInNoLayer',
  )]: null,
  // Two types of one namespace name different layers: the first in scan
  // order wins, with an info diagnostic for `Second namespace layer`. The
  // losing annotation is no direct layer of its type either.
  [layered('ConflictingNamespaceLayers.AFirstDeclaresNamespaceLayer')]:
    'First namespace layer',
  [layered('ConflictingNamespaceLayers.BSecondDeclaresNamespaceLayer')]:
    'First namespace layer',
  [layered(
    'ConflictingNamespaceLayers.BSecondDeclaresNamespaceLayer NestedInLosingDeclarerTakesWinningNamespaceLayer',
  )]: 'First namespace layer',
  [layered('ConflictingNamespaceLayers.CBlockUnderConflictingNamespaceLayers')]:
    'First namespace layer',
  // Two types of one namespace name the same layer: no conflict, no diagnostic.
  [layered('SameNamespaceLayerTwice.AFirstNamesTheNamespaceLayer')]:
    'Namespace layer named twice',
  [layered('SameNamespaceLayerTwice.BSecondNamesTheSameNamespaceLayer')]:
    'Namespace layer named twice',
  // The only type that names a namespace layer here is excluded (S2).
  [layered(
    'NamespaceLayerOfExcludedType.BlockUnderNamespaceLayerOfExcludedTypeIsInNoLayer',
  )]: null,
  // A nested type names a namespace layer: ignored whole, with a warning.
  [layered('NamespaceLayerOnNestedType.OuterOfNestedNamespaceLayerDeclarer')]:
    null,
  [layered(
    'NamespaceLayerOnNestedType.OuterOfNestedNamespaceLayerDeclarer NestedDeclaresNamespaceLayer',
  )]: null,
  [layered(
    'NamespaceLayerOnNestedType.BlockBesideNestedNamespaceLayerDeclarerIsInNoLayer',
  )]: null,
  // One namespace in both projects, its layer declared in CSharpSyntax: the
  // blocks CSharpSyntax.OtherProject declares there fall to its assembly layer.
  [layered(
    'NamespaceLayerFromMainProject.DeclaresNamespaceLayerInMainProject',
  )]: 'Namespace of main project',
  [layered(
    'NamespaceLayerFromMainProject.MainProjectBlockUnderItsNamespaceLayer',
  )]: 'Namespace of main project',
  [layered(
    'NamespaceLayerFromMainProject.SubNamespace.MainProjectBlockInSubNamespaceUnderItsNamespaceLayer',
  )]: 'Namespace of main project',
  [layered(
    'NamespaceLayerFromMainProject.OtherProjectBlockOutsideMainProjectsNamespaceLayer',
  )]: 'Assembly',
  [layered(
    'NamespaceLayerFromMainProject.SubNamespace.OtherProjectBlockInSubNamespaceOutsideMainProjectsNamespaceLayer',
  )]: 'Assembly',
  // The other way round: declared in CSharpSyntax.OtherProject, so the
  // blocks of CSharpSyntax, which has no assembly layer, are in no layer.
  [layered(
    'NamespaceLayerFromOtherProject.DeclaresNamespaceLayerForOtherProjectOnly',
  )]: 'Namespace of other project',
  [layered(
    'NamespaceLayerFromOtherProject.OtherProjectBlockUnderItsNamespaceLayer',
  )]: 'Namespace of other project',
  [layered(
    'NamespaceLayerFromOtherProject.MainProjectBlockOutsideOtherProjectsNamespaceLayer',
  )]: null,
  [layered(
    'NamespaceLayerFromOtherProject.SubNamespace.MainProjectBlockInSubNamespaceOutsideOtherProjectsNamespaceLayer',
  )]: null,
  ['building_block|OtherProject.Projection.BlockFromOtherProject']: 'Assembly',
  ['building_block|OtherProject.Projection.UnionCaseFromOtherProject']:
    'Assembly',
  ['building_block|OtherProject.Projection.UnionFromOtherProject']: 'Assembly',
  [OTHER_PROJECT_EXCLUSION]: 'Assembly',
  [layeredInOther('BlockUnderAssemblyLayer')]: 'Assembly',
  [layeredInOther('DirectBeatsAssemblyLayer')]: 'Direct',
  [layeredInOther('WithNamespaceLayer.DeclaresNamespaceLayerInOtherProject')]:
    'Namespace in other project',
  [layeredInOther('WithNamespaceLayer.NamespaceBeatsAssemblyLayer')]:
    'Namespace in other project',
  [layeredInOther('WithNamespaceLayer.DirectBeatsNamespaceAndAssemblyLayer')]:
    'Direct',
  // Projects without an assembly layer.
  ['building_block|TransitiveLibrary.BlockInTransitiveLibrary']: null,
  ['building_block|UnreferencedExecutable.BlockInProjectThatIsNeitherLibraryNorUnit']:
    null,
};

const MAIN_LAYERS = 'CSharpSyntax/Projection/Layers/Layers.cs';
const OTHER_LAYERS = 'CSharpSyntax.OtherProject/LayersInOtherProject.cs';

/**
 * S3 TARGET: every layer written, as `[name, sourcePath]`, by name. The
 * source is the first annotation naming the layer in scan order: artifacts
 * as the manifest lists them (CSharpSyntax.OtherProject before CSharpSyntax,
 * so `Direct`, named in both, is the other project's), then the nodes of an
 * artifact in their order. An assembly attribute gives the project directory,
 * without lines.
 */
export const LAYERS: [name: string, sourcePath: string][] = [
  ['Assembly', 'CSharpSyntax.OtherProject'],
  ['Direct', OTHER_LAYERS],
  ['Farther outer', MAIN_LAYERS],
  ['First namespace layer', MAIN_LAYERS],
  ['Namespace', MAIN_LAYERS],
  ['Namespace in other project', OTHER_LAYERS],
  ['Namespace layer named twice', MAIN_LAYERS],
  ['Namespace of main project', MAIN_LAYERS],
  ['Namespace of other project', OTHER_LAYERS],
  ['Nearer namespace', MAIN_LAYERS],
  ['Nearer outer', MAIN_LAYERS],
  ['Nested own', MAIN_LAYERS],
  ['Outer that is no block', MAIN_LAYERS],
];

/**
 * S3 TARGET: named in the fixture, never written, for a layer that reaches
 * no block is not: the loser of the conflict, a layer on a type that is no
 * block and holds none, the namespace layer of an excluded type (S2), and
 * the namespace layer a nested type names, which is ignored.
 */
export const LAYERS_NOT_WRITTEN = [
  // Named by a delegate, which is no block.
  'Delegate layer',
  'Second namespace layer',
  'Layer that reaches no block',
  'Namespace layer of excluded type',
  'Namespace layer of nested type',
];

/** S3 TARGET: what the scan says, at warning level, of the namespace layer a nested type names. */
export const LAYER_WARNINGS = [
  'T:CSharpSyntax.Projection.Layers.NamespaceLayerOnNestedType.OuterOfNestedNamespaceLayerDeclarer+NestedDeclaresNamespaceLayer: Layer("Namespace layer of nested type", ApplyOnNamespace) on a nested type is ignored',
];

const stated = blockIn('Projection.State');
const held = blockIn('Projection.Collaborators');
const delegated = blockIn('Projection.Delegates');
const VALUE_OBJECT = 'building_block|Projection.Blocks.ValueObjectBlock';

/**
 * S4, CSharpSyntax/Projection/State and Collaborators: the `has_state` of the
 * blocks there, in the model's order. A block of any kind has state: what it
 * holds, in a property, a field or a captured parameter of any visibility,
 * static like instance, that is typed by a primitive or a data block. A
 * constant never is, a member counts for the type that declares it only, a
 * backing field is one with its property, and a generic type of the code or
 * a dictionary holds none.
 */
export const STATE: Record<
  string,
  [name: string, to: string, cardinality: string][]
> = {
  [stated('NotSourceOfTruthType')]: [
    ['AlsoCopied', VALUE_OBJECT, '1'],
    ['Copied', 'primitive|integer', '1'],
  ],
  [stated('DerivedFromNotSourceOfTruthType')]: [
    ['Own', 'primitive|integer', '1'],
  ],
  [stated('NotSourceOfTruthStruct')]: [['Copied', 'primitive|integer', '1']],
  [stated('NotSourceOfTruthMembers')]: [
    ['CopiedField', 'primitive|integer', '1'],
    ['CopiedProperty', 'primitive|integer', '1'],
    ['OwnField', 'primitive|integer', '1'],
    ['OwnProperty', 'primitive|integer', '1'],
    ['PropertyWithMarkedBackingField', 'primitive|integer', '1'],
  ],
  [stated('NotSourceOfTruthPositional')]: [
    ['Copied', 'primitive|integer', '1'],
    ['Own', 'primitive|integer', '1'],
  ],
  [stated('DataBlockWithStaticMembers')]: [
    ['StaticPropertyIsState', VALUE_OBJECT, '0..1'],
    ['WellKnownInstanceIsState', VALUE_OBJECT, '1'],
    ['StaticFieldIsState', 'primitive|integer', '1'],
  ],
  [stated('NonDataBlockWithPublicMembers')]: [
    ['DataBlockPropertyIsState', VALUE_OBJECT, '0..1'],
    ['PrimitiveFieldIsState', 'primitive|integer', '1'],
    ['PrimitivePropertyIsState', 'primitive|integer', '1'],
  ],
  [stated('ProviderWithPublicProperty')]: [
    ['PrimitivePropertyIsState', 'primitive|datetime', '1'],
  ],
  [stated('DataBlockHoldingNonDataBlock')]: [
    ['DataBlockIsState', VALUE_OBJECT, '1'],
  ],
  // `_backedCollection` is one with `BackedCollection`; the generic type of
  // the code holds no state, with a debug diagnostic.
  [stated('DataBlockWithPrivateState')]: [
    ['BackedCollection', VALUE_OBJECT, '*'],
    ['PrivatePropertyIsState', VALUE_OBJECT, '0..1'],
    ['ProtectedInternalFieldIsState', 'primitive|datetime', '1'],
    ['_privateFieldIsState', 'primitive|integer', '1'],
  ],
  // The dictionary holds none, and a block that does work is told nothing.
  [stated('NonDataBlockWithPrivateState')]: [
    ['_privateStaticFieldIsState', VALUE_OBJECT, '1'],
    ['capturedPrimitiveIsState', 'primitive|integer', '1'],
  ],
  [held('NonDataHolder')]: [
    ['_privateDataFieldIsState', held('CollaboratorData'), '1'],
    ['capturedDataParameterIsState', held('CollaboratorData'), '1'],
    ['CountReadsFieldButIsNoBackingProperty', 'primitive|integer', '1'],
    ['_privatePrimitiveFieldIsState', 'primitive|integer', '1'],
    ['capturedPrimitiveParameterIsState', 'primitive|integer', '1'],
  ],
  [held('DataHolder')]: [
    ['PublicDataPropertyIsState', held('CollaboratorData'), '1'],
  ],
  [held('RecordHolder')]: [['PositionalState', held('CollaboratorData'), '1']],
  [held('BaseHolder')]: [],
  [held('DerivedHolderHasNoneOfTheBaseCollaborators')]: [],
};

/**
 * S4: by block, the names of its `has_state` with `sourceOfTruth: false`,
 * in the model's order; every other state relation says `true`. The annotation on a type
 * marks all the state that type declares and is not inherited; on a property
 * or a field (`[property: …]` on a positional parameter too) it marks that
 * member. `[field: IsNotSourceOfTruth]` on an auto-property is not read:
 * the parser keeps it apart from the property's own annotations, in
 * `csharp.backingFieldAnnotations`, and the relation says `true`.
 */
export const SOURCE_OF_TRUTH_FALSE: Record<string, string[]> = {
  [stated('NotSourceOfTruthType')]: ['AlsoCopied', 'Copied'],
  [stated('DerivedFromNotSourceOfTruthType')]: [],
  [stated('NotSourceOfTruthStruct')]: ['Copied'],
  [stated('NotSourceOfTruthMembers')]: ['CopiedField', 'CopiedProperty'],
  [stated('NotSourceOfTruthPositional')]: ['Copied'],
  [stated('NonDataBlockWithPrivateState')]: [
    '_privateStaticFieldIsState',
    'capturedPrimitiveIsState',
  ],
};

/** S4: what the scan says, at debug level, of the members of a data block whose type has no word in the model, under Projection.State. */
export const STATE_WITHOUT_A_WORD = [
  'F:CSharpSyntax.Projection.State.DataBlockWithPrivateState._foreignGenericIsNoState: its type has no word in the system model; left out',
];

/**
 * S5: by block, its `has_collaborator` as `[name, to, cardinality]`, in no
 * order: every `has_collaborator` of the fixture, and the blocks of the
 * Collaborators, State and Exclusions cases that have none. A collaborator is a non-data block held through a field, a
 * property or a captured primary-constructor parameter, of any visibility,
 * static or not, declared by the block itself.
 */
export const COLLABORATORS_OF: Record<
  string,
  [name: string, to: string, cardinality: string][]
> = {
  // Nothing for the parameters that only initialize a member, are passed on
  // or never used, nor for the data, primitive and non-block members.
  [held('NonDataHolder')]: [
    ['capturedParameter', held('CollaboratorRepository'), '1'],
    ['capturedManyParameter', held('CollaboratorService'), '*'],
    // Nothing for `_delegateBlockInPrivateField`: a delegate is no block.
    // Captured and also copied into a field: the compiler keeps both.
    [
      'capturedParameterAlsoInitializingField',
      held('CollaboratorService'),
      '1',
    ],
    ['_fieldInitializedByCapturedParameter', held('CollaboratorService'), '1'],
    ['StaticField', held('CollaboratorService'), '1'],
    ['_privateField', held('CollaboratorService'), '1'],
    // The property that only reads it does not take its place.
    ['_manyInPrivateField', held('CollaboratorService'), '*'],
    ['_optionalInPrivateField', held('CollaboratorGateway'), '0..1'],
    ['PublicProperty', held('CollaboratorGateway'), '1'],
    ['PrivateProperty', held('CollaboratorService'), '0..1'],
    // Once, through the property, not also through _explicitBackingField.
    ['PropertyWithExplicitBackingField', held('CollaboratorRepository'), '1'],
    ['PropertyWithFieldKeyword', held('CollaboratorService'), '1'],
  ],
  [held('DataHolder')]: [
    ['capturedParameter', held('CollaboratorService'), '1'],
    ['_privateField', held('CollaboratorRepository'), '0..1'],
    [
      'PublicPropertyIsCollaboratorNotState',
      held('CollaboratorGateway'),
      '0..1',
    ],
    [
      'StaticPropertyIsCollaboratorNotState',
      held('CollaboratorGateway'),
      '0..1',
    ],
  ],
  // A positional parameter is a property, never captured.
  [held('RecordHolder')]: [
    ['PositionalCollaborator', held('CollaboratorService'), '1'],
  ],
  [held('BaseHolder')]: [
    ['capturedByBase', held('CollaboratorRepository'), '1'],
    ['HeldByBase', held('CollaboratorService'), '1'],
  ],
  // None of the base's, although it uses the base's field.
  [held('DerivedHolderHasNoneOfTheBaseCollaborators')]: [
    ['_ownCollaborator', held('CollaboratorGateway'), '0..1'],
  ],
  [stated('DataBlockHoldingNonDataBlock')]: [
    [
      'NonDataBlockIsCollaboratorNotState',
      stated('NonDataBlockWithPublicMembers'),
      '1',
    ],
    [
      'OptionalNonDataBlockIsCollaboratorNotState',
      stated('ProviderWithPublicProperty'),
      '0..1',
    ],
    [
      'ManyNonDataBlocksAreCollaboratorsNotState',
      stated('NonDataBlockWithPublicMembers'),
      '*',
    ],
  ],
  [stated('NonDataBlockWithPublicMembers')]: [],
  // `_excludedCollaborator` is marked, and the type of
  // `_collaboratorTypedByExcludedBlock` is no block.
  [excluded('BlockWithExcludedMembers')]: [
    ['_keptCollaborator', excluded('KeptCollaborator'), '1'],
  ],
  // `excludedCapturedParameter` is marked.
  [excluded('BlockWithExcludedCapturedParameter')]: [
    ['keptCapturedParameter', excluded('KeptCollaborator'), '1'],
  ],
  [held('InterfaceHolder')]: [
    ['InterfacePropertyIsCollaborator', held('CollaboratorService'), '1'],
  ],
  [held('AbstractHolder')]: [
    ['AbstractPropertyIsCollaborator', held('CollaboratorRepository'), '1'],
  ],
  // Through Lazy<T> and Func<T>, and through no generic type of the code nor
  // a dictionary; the block holds itself in a static field.
  [held('WrapperHolder')]: [
    ['SelfReferenceIsCollaborator', held('WrapperHolder'), '1'],
    ['_lazy', held('CollaboratorService'), '1'],
    ['_factory', held('CollaboratorRepository'), '0..1'],
  ],
  // `repository` is folded into `Repository` and `_gateway` into the two
  // properties that read it; `service` and `Service` differ in type.
  [held('ExposingHolder')]: [
    ['Repository', held('CollaboratorRepository'), '1'],
    ['Gateway', held('CollaboratorGateway'), '0..1'],
    ['Service', held('CollaboratorGateway'), '0..1'],
    ['service', held('CollaboratorService'), '1'],
  ],
  // The one collaborator outside the cases above.
  ['building_block|Projection.Invocations.CallsThroughBlockInterface']: [
    ['_field', 'building_block|Projection.Invocations.BlockInterface', '1'],
  ],
};

/** S5: what the scan says, at debug level, of a block held inside a type no collaborator is looked for through. */
export const COLLABORATORS_OUT_OF_REACH = [
  'F:CSharpSyntax.Projection.Collaborators.WrapperHolder._foreignGenericIsNoCollaborator: _foreignGenericIsNoCollaborator holds building_block|Projection.Collaborators.CollaboratorService inside a type that is no collection or wrapper of the platform; no collaborator',
  'F:CSharpSyntax.Projection.Collaborators.WrapperHolder._dictionaryIsNoCollaborator: _dictionaryIsNoCollaborator holds building_block|Projection.Collaborators.CollaboratorService inside a type that is no collection or wrapper of the platform; no collaborator',
];

const DELEGATE_TYPE = 'T:CSharpSyntax.Projection.Delegates';
const NO_BLOCK = 'is a delegate, which is no building block; dropped';
const NO_BEHAVIOR = 'is marked a behavior but is no building block; dropped';

/**
 * CSharpSyntax/Projection/Delegates and the delegates of the Layers and
 * Exclusions cases: a delegate is never a building block and has no behavior,
 * whatever annotation it carries.
 */
export const DELEGATES = {
  /** Every block of the Delegates module: none of them a delegate. */
  blocks: [
    [delegated('DelegateBlockCaller'), 'domain_service'],
    [delegated('DelegateInput'), 'value_object'],
    [delegated('DelegateOutput'), 'value_object'],
  ],
  /** Every behavior of the module: the one method of the caller. */
  behaviors: ['behavior|Projection.Delegates.DelegateBlockCaller.Call'],
  /** `handler` is typed by a delegate, which has no word in the model. */
  inputOfCaller: [['input', delegated('DelegateInput'), '1']],
  /** No blocks and no behaviors, so no end of a relation. */
  dropped: [
    delegated('DelegateBlock'),
    delegated('Custom name'),
    delegated('DelegateBlockNamedByAnnotation'),
    delegated('DelegateBlockWithNamedBehavior'),
    delegated('GenericDelegateBlock'),
    delegated('DocumentedDelegateBlock'),
    delegated('DelegateBlockWithExcludedParameter'),
    delegated('DelegateBlockCaller NestedDelegateBlock'),
    delegated('MarkedDelegateWithoutBlock'),
    layered('DelegateBlockWithDirectLayer'),
    'behavior|Projection.Delegates.DelegateBlock.DelegateBlock',
    'behavior|Projection.Delegates.DelegateBlockWithNamedBehavior.Named delegate behavior',
    'behavior|Projection.Delegates.DelegateBlockCaller NestedDelegateBlock.NestedDelegateBlock',
  ],
  /**
   * What the scan says of the delegates, at info level, sorted: one line for
   * each that carries a block annotation and is not excluded, and one for
   * each `[Behavior]` on a delegate that is not excluded.
   */
  diagnostics: [
    `${DELEGATE_TYPE}.DelegateBlock ${NO_BLOCK}`,
    `${DELEGATE_TYPE}.DelegateBlockCaller+NestedDelegateBlock ${NO_BLOCK}`,
    `${DELEGATE_TYPE}.DelegateBlockNamedByAnnotation ${NO_BLOCK}`,
    `${DELEGATE_TYPE}.DelegateBlockWithExcludedParameter ${NO_BLOCK}`,
    `${DELEGATE_TYPE}.DelegateBlockWithNamedBehavior ${NO_BLOCK}`,
    `${DELEGATE_TYPE}.DelegateBlockWithNamedBehavior ${NO_BEHAVIOR}`,
    `${DELEGATE_TYPE}.DocumentedDelegateBlock ${NO_BLOCK}`,
    `${DELEGATE_TYPE}.GenericDelegateBlock\`2 ${NO_BLOCK}`,
    `${DELEGATE_TYPE}.MarkedDelegateWithoutBlock ${NO_BEHAVIOR}`,
    `T:CSharpSyntax.Projection.Exclusions.DelegateBlockWithExcludedReturn ${NO_BLOCK}`,
    `T:CSharpSyntax.Projection.Layers.DelegateBlockWithDirectLayer ${NO_BLOCK}`,
  ],
} as const;

/**
 * S7 TARGET, the assembly attributes of the projects: every library written,
 * with its `library_contains_block`. `[assembly:
 * Library]` without a name is named after the assembly; the source is the
 * project directory, without lines. CSharpSyntax.LibraryWithoutBlocks
 * (`[assembly: Library("Named library without blocks")]`) declares no block
 * and gives no library.
 */
export const LIBRARIES: {
  name: string;
  sourcePath: string;
  blocks: string[];
}[] = [
  {
    name: 'CSharpSyntax.OtherProject',
    sourcePath: 'CSharpSyntax.OtherProject',
    blocks: [
      'building_block|OtherProject.Projection.BlockFromOtherProject',
      'building_block|OtherProject.Projection.UnionCaseFromOtherProject',
      'building_block|OtherProject.Projection.UnionFromOtherProject',
      layeredInOther('BlockUnderAssemblyLayer'),
      layeredInOther('DirectBeatsAssemblyLayer'),
      layeredInOther('WithNamespaceLayer.DeclaresNamespaceLayerInOtherProject'),
      layeredInOther('WithNamespaceLayer.DirectBeatsNamespaceAndAssemblyLayer'),
      layeredInOther('WithNamespaceLayer.NamespaceBeatsAssemblyLayer'),
      OTHER_PROJECT_EXCLUSION,
      layered(
        'NamespaceLayerFromMainProject.OtherProjectBlockOutsideMainProjectsNamespaceLayer',
      ),
      layered(
        'NamespaceLayerFromMainProject.SubNamespace.OtherProjectBlockInSubNamespaceOutsideMainProjectsNamespaceLayer',
      ),
      layered(
        'NamespaceLayerFromOtherProject.DeclaresNamespaceLayerForOtherProjectOnly',
      ),
      layered(
        'NamespaceLayerFromOtherProject.OtherProjectBlockUnderItsNamespaceLayer',
      ),
    ],
  },
  {
    name: 'Named library',
    sourcePath: 'CSharpSyntax.TransitiveLibrary',
    blocks: ['building_block|TransitiveLibrary.BlockInTransitiveLibrary'],
  },
];

/** S7: in a project that is an executable with neither attribute, so the block is in no library and its module in no unit. */
export const IN_NEITHER_LIBRARY_NOR_UNIT = {
  block:
    'building_block|UnreferencedExecutable.BlockInProjectThatIsNeitherLibraryNorUnit',
  module: 'module|UnreferencedExecutable',
} as const;

/**
 * S7 TARGET: every deployable unit (`[assembly: DeployableUnit("…")]`) with
 * its `unit_contains_module`: the module of every block in its project and in
 * every project it references, transitively, and the modules above those.
 * `Fixture unit` is CSharpSyntax, which references CSharpSyntax.OtherProject,
 * which references CSharpSyntax.TransitiveLibrary privately: MSBuild does not
 * pass that reference on, so the builder has to walk the dependencies itself.
 * The modules an exclusion leaves without a block are no modules, so in no
 * unit. `Unit without modules` references
 * nothing and declares no block: a unit is written all the same.
 */
export const UNITS: { name: string; sourcePath: string; modules: string[] }[] =
  [
    {
      name: 'Fixture unit',
      sourcePath: 'CSharpSyntax',
      modules: MODULES.filter(
        (module) => module !== IN_NEITHER_LIBRARY_NOR_UNIT.module,
      ),
    },
    {
      name: 'Unit without modules',
      sourcePath: 'CSharpSyntax.UnitWithoutModules',
      modules: [],
    },
  ];
