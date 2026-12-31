const INVOCATIONS = 'Projection.Invocations';

export const behavior = (name: string): string =>
  `behavior|${INVOCATIONS}.${name}`;

const reached = (name: string): string => behavior(`Reached.${name}`);

export const INVOKES: Record<string, string[]> = {
  [behavior('CallsThroughBlockInterface.ViaParameter')]: [
    behavior('BlockInterface.Contract'),
  ],
  [behavior('CallsThroughBlockInterface.ViaField')]: [
    behavior('BlockInterface.Contract'),
  ],
  [behavior('CallsThroughBlockInterface.ViaCastToInterface')]: [
    behavior('BlockInterface.Contract'),
  ],
  [behavior('CallsThroughBlockInterface.ViaBlockImplementor')]: [
    behavior('BlockImplementorA.Contract'),
    behavior('BlockInterface.Contract'),
  ],
  [behavior('CallsThroughBlockInterface.ViaNonBlockImplementor')]: [
    behavior('BlockInterface.Contract'),
  ],
  [behavior('BlockInterface.Contract')]: [
    reached('ByBlockImplementorA'),
    reached('ByBlockImplementorB'),
    reached('ByExplicitBlockImplementor'),
    reached('ByExplicitNonBlockImplementor'),
    reached('ByNonBlockImplementor'),
  ],
  [behavior('BlockImplementorA.Contract')]: [reached('ByBlockImplementorA')],
  [behavior('BlockImplementorB.Contract')]: [reached('ByBlockImplementorB')],
  [behavior('CallsThroughNonBlockInterface.Via')]: [],
  [behavior('NonBlockInterfaceImplementorA.Contract')]: [
    reached('ByNonBlockInterfaceImplementorA'),
  ],
  [behavior('NonBlockInterfaceImplementorB.Contract')]: [
    reached('ByNonBlockInterfaceImplementorB'),
  ],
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
  [behavior('ContractSatisfiedByBase.Provided')]: [
    reached('ByBaseProvidedMember'),
  ],
  [behavior('ImplementsTwoContracts.ApplyOn(ModifierA)')]: [
    reached('ByFirstContract'),
  ],
  [behavior('ImplementsTwoContracts.ApplyOn(ModifierB)')]: [
    reached('BySecondContract'),
  ],
  [behavior('FirstContract.ApplyOn')]: [reached('ByFirstContract')],
  [behavior('SecondContract.ApplyOn')]: [reached('BySecondContract')],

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
  [behavior('BlockBase.TemplateMethod')]: [behavior('BlockBase.PublicHook')],
  [behavior('BlockBase.PublicHook')]: [
    reached('ByDerivedAPublicHook'),
    reached('ByDerivedBPublicHook'),
    reached('ByDerivedThroughIntermediate'),
    reached('ByIntermediatePublicHook'),
    reached('ByNonBlockDerivedPublicHook'),
  ],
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
  [behavior('BlockDerivedThroughIntermediate.PublicHook')]: [
    behavior('BlockBase.PublicHook'),
    reached('ByDerivedThroughIntermediate'),
  ],

  [behavior('ConstrainedGenericSteps.ApplyInferred')]: [],
  [behavior('ConstrainedGenericSteps.ApplyExplicit')]: [],
  [behavior('ConstrainedGenericSteps.ApplyOpen')]: [],
  [behavior('ConstrainedGenericSteps.ApplyDirect')]: [
    behavior('ModifierA.Modify'),
  ],
  [behavior('ModifierA.Modify')]: [reached('ByModifierA')],
  [behavior('ModifierB.Modify')]: [reached('ByModifierB')],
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

  [behavior('CallChains.ThreeStepsDeep')]: [reached('ByThreeSteps')],
  [behavior('CallChains.ThroughGenericStep')]: [
    behavior('ModifierA.Modify'),
    reached('ByGenericStep'),
  ],
  [behavior('CallChains.ThroughCycle')]: [reached('ByCycle')],
  [behavior('CallChains.ThroughExcludedNamespace')]: [
    reached('ByExcludedStep'),
  ],
  [behavior('CallChains.ThroughOtherProject')]: [
    'behavior|OtherProject.Projection.BlockFromOtherProject.Target',
  ],
  [behavior('CallChains.ThroughAwaitedStep')]: [reached('ByAwaitedStep')],
  [behavior('CallChains.ThroughLambda')]: [
    behavior('ModifierA.Modify'),
    reached('ByLambda'),
  ],
  [behavior('CallChains.ThroughLocalFunction')]: [reached('ByLocalFunction')],
  [behavior('CallChains.ThroughConstructor')]: [],
  [behavior('CallChains.CallsOwnOverload()')]: [
    behavior('CallChains.CallsOwnOverload(int)'),
  ],
  [behavior('CallChains.CallsOwnOverload(int)')]: [reached('ByOverload')],
  [behavior('CallChains.MutualA')]: [behavior('CallChains.MutualB')],
  [behavior('CallChains.MutualB')]: [behavior('CallChains.MutualA')],
  [behavior('CallChains.ThroughDelegateField')]: [],
  [behavior('CallChains.ThroughOperator')]: [
    behavior('OperatorBlock.operator +'),
  ],
  [behavior('CallChains.ThroughConversion')]: [
    behavior('OperatorBlock.implicit operator int'),
  ],
  [behavior('OperatorBlock.operator +')]: [behavior('OperatorBlock.Add')],
  [behavior('OperatorBlock.implicit operator int')]: [
    reached('ByConversionBody'),
  ],
  [behavior('OperatorBlock.Add')]: [reached('ByOperatorBody')],
  [behavior('CallChains.CallsPrivateBehavior')]: [
    behavior('CallChains.Private behavior'),
  ],
  [behavior('CallChains.Private behavior')]: [reached('ByPrivateBehavior')],
};

export const UNREACHED = [
  reached('ByPropertyGetter'),
  reached('ByFieldInitializer'),
  reached('ByDerivedAProtectedHook'),
  reached('ByDerivedBProtectedHook'),
  reached('ByNonBlockDerivedProtectedHook'),
  reached('ByConstructor'),
  reached('ByDelegate'),
];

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

export const EXCLUSIONS = {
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
  modules: [
    'module|Projection.Exclusions',
    'module|Projection.Exclusions.ExcludedByNamespace',
    'module|Projection.Exclusions.ExcludedByNamespaceButSibling',
    'module|Projection.Exclusions.NamespaceExclusionOnNestedType',
  ],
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
  stateOfRecord: [['KeptPositional', 'primitive|integer', '1']],
  diagnostics: [
    `${EXCLUDED_TYPE}.ExcludedBlock is marked excluded from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedBlock+NestedInExcludedBlock is in ${EXCLUDED_TYPE}.ExcludedBlock, which is excluded from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedByNamespace.BlockInExcludedNamespace is in a namespace ${EXCLUDED_TYPE}.ExcludedByNamespace.ExcludesItsNamespace excludes from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedByNamespace.ExcludesItsNamespace is marked excluded from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedByNamespace.SubNamespace.BlockInSubNamespaceOfExcluded is in a namespace ${EXCLUDED_TYPE}.ExcludedByNamespace.ExcludesItsNamespace excludes from the scan; dropped`,
    `${EXCLUDED_TYPE}.ExcludedDataBlock is marked excluded from the scan; dropped`,
    'T:CSharpSyntax.Projection.Layers.NamespaceLayerOfExcludedType.ExcludedTypeDeclaresNamespaceLayer is marked excluded from the scan; dropped',
  ],
  warnings: [
    `${EXCLUDED_TYPE}.NamespaceExclusionOnNestedType.OuterOfNestedNamespaceExcluder+NestedExcludesNamespaceIsKept: ExcludeFromScan(ApplyOnNamespace) on a nested type is ignored`,
  ],
  holder: excluded('BlockWithExcludedMembers'),
  stateOfHolder: [['KeptState', 'primitive|integer', '1']],
  caller: excludedBehavior('BlockWithExcludedMembers.CallsExcludedBehaviors'),
  invokesOfCaller: [
    excludedBehavior('KeptCollaborator.ReachedThroughExcludedBlock'),
    excludedBehavior('KeptCollaborator.Work'),
  ],
  inputOfCaller: [],
  derived: excluded('DerivedFromExcludedBlockIsKept'),
  extendsOfDerived: [],
} as const;

const OTHER_PROJECT_EXCLUSION = excluded(
  'ExcludedByNamespace.OtherProjectBlockInNamespaceExcludedByMainProjectIsKept',
);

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
  [layered(
    'WithNamespaceLayer.WithNearerNamespaceLayer.BlockUnderNearerNamespaceLayer',
  )]: 'Nearer namespace',
  [layered(
    'WithNamespaceLayerButSibling.BlockInSiblingWithSamePrefixIsInNoLayer',
  )]: null,
  [layered('ConflictingNamespaceLayers.AFirstDeclaresNamespaceLayer')]:
    'First namespace layer',
  [layered('ConflictingNamespaceLayers.BSecondDeclaresNamespaceLayer')]:
    'First namespace layer',
  [layered(
    'ConflictingNamespaceLayers.BSecondDeclaresNamespaceLayer NestedInLosingDeclarerTakesWinningNamespaceLayer',
  )]: 'First namespace layer',
  [layered('ConflictingNamespaceLayers.CBlockUnderConflictingNamespaceLayers')]:
    'First namespace layer',
  [layered('SameNamespaceLayerTwice.AFirstNamesTheNamespaceLayer')]:
    'Namespace layer named twice',
  [layered('SameNamespaceLayerTwice.BSecondNamesTheSameNamespaceLayer')]:
    'Namespace layer named twice',
  [layered(
    'NamespaceLayerOfExcludedType.BlockUnderNamespaceLayerOfExcludedTypeIsInNoLayer',
  )]: null,
  [layered('NamespaceLayerOnNestedType.OuterOfNestedNamespaceLayerDeclarer')]:
    null,
  [layered(
    'NamespaceLayerOnNestedType.OuterOfNestedNamespaceLayerDeclarer NestedDeclaresNamespaceLayer',
  )]: null,
  [layered(
    'NamespaceLayerOnNestedType.BlockBesideNestedNamespaceLayerDeclarerIsInNoLayer',
  )]: null,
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
  ['building_block|TransitiveLibrary.BlockInTransitiveLibrary']: null,
  ['building_block|UnreferencedExecutable.BlockInProjectThatIsNeitherLibraryNorUnit']:
    null,
};

const MAIN_LAYERS = 'CSharpSyntax/Projection/Layers/Layers.cs';
const OTHER_LAYERS = 'CSharpSyntax.OtherProject/LayersInOtherProject.cs';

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

export const LAYERS_NOT_WRITTEN = [
  'Delegate layer',
  'Second namespace layer',
  'Layer that reaches no block',
  'Namespace layer of excluded type',
  'Namespace layer of nested type',
];

export const LAYER_WARNINGS = [
  'T:CSharpSyntax.Projection.Layers.NamespaceLayerOnNestedType.OuterOfNestedNamespaceLayerDeclarer+NestedDeclaresNamespaceLayer: Layer("Namespace layer of nested type", ApplyOnNamespace) on a nested type is ignored',
];

const stated = blockIn('Projection.State');
const held = blockIn('Projection.Collaborators');
const delegated = blockIn('Projection.Delegates');
const VALUE_OBJECT = 'building_block|Projection.Blocks.ValueObjectBlock';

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
  [stated('DataBlockWithPrivateState')]: [
    ['BackedCollection', VALUE_OBJECT, '*'],
    ['PrivatePropertyIsState', VALUE_OBJECT, '0..1'],
    ['ProtectedInternalFieldIsState', 'primitive|datetime', '1'],
    ['_privateFieldIsState', 'primitive|integer', '1'],
  ],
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

export const STATE_WITHOUT_A_WORD = [
  'F:CSharpSyntax.Projection.State.DataBlockWithPrivateState._foreignGenericIsNoState: its type has no word in the system model; left out',
];

const DELEGATE_TYPE = 'T:CSharpSyntax.Projection.Delegates';
const NO_BLOCK = 'is a delegate, which is no building block; dropped';
const NO_BEHAVIOR = 'is marked a behavior but is no building block; dropped';

export const DELEGATES = {
  blocks: [
    [delegated('DelegateBlockCaller'), 'domain_service'],
    [delegated('DelegateInput'), 'value_object'],
    [delegated('DelegateOutput'), 'value_object'],
  ],
  behaviors: ['behavior|Projection.Delegates.DelegateBlockCaller.Call'],
  inputOfCaller: [['input', delegated('DelegateInput'), '1']],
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

export const IN_NEITHER_LIBRARY_NOR_UNIT = {
  block:
    'building_block|UnreferencedExecutable.BlockInProjectThatIsNeitherLibraryNorUnit',
  module: 'module|UnreferencedExecutable',
} as const;

const WITH_BLOCKS_IN_OTHER_PROJECT_ONLY = [
  'module|OtherProject.Projection',
  'module|OtherProject.Projection.Layers',
  'module|OtherProject.Projection.Layers.WithNamespaceLayer',
  'module|Projection.Exclusions.ExcludedByNamespace',
];
const WITHOUT_BLOCKS_OF_THEIR_OWN = [
  'module|OtherProject',
  'module|Projection',
];

export const EMBEDDING_MODULES: Record<string, string[]> = {
  'library|CSharpSyntax.OtherProject': MODULES.filter(
    (module) =>
      ![
        ...WITH_BLOCKS_IN_OTHER_PROJECT_ONLY,
        ...WITHOUT_BLOCKS_OF_THEIR_OWN,
        'module|TransitiveLibrary',
        IN_NEITHER_LIBRARY_NOR_UNIT.module,
      ].includes(module),
  ),
  'library|Named library': [
    ...WITH_BLOCKS_IN_OTHER_PROJECT_ONLY,
    'module|Projection.Layers.NamespaceLayerFromMainProject',
    'module|Projection.Layers.NamespaceLayerFromMainProject.SubNamespace',
    'module|Projection.Layers.NamespaceLayerFromOtherProject',
  ],
};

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

const specRule = (name: string) => `rule|Projection.Behaviors.${name}`;
const OTHER_RULE = 'rule|OtherProject.Projection.Targets are reached';
const ORDERING = 'manual_process|Ordering by hand';
const DESCRIBE =
  'behavior|Projection.Behaviors.UseCaseService.Describe a number';
const COMMAND = 'behavior|Projection.Behaviors.BehaviorForms.EntryPointCommand';
const underRule = (rule: string, name: string) =>
  `scenario|${rule.slice('rule|'.length)}.${name}`;

export const SPECS = {
  rules: [
    OTHER_RULE,
    specRule('Commands are accepted'),
    specRule('DTO changes are checked'),
    specRule('Numbers are described in decimal'),
    specRule('Settings are read'),
  ],
  manualProcesses: [ORDERING],
  actors: ['actor|B2B client', 'actor|Clerk'],
  scenarios: [
    'scenario|Ordering by hand.Behaviors not resolved',
    'scenario|Ordering by hand.Clerk describes what the client sent',
    'scenario|Ordering by hand.The clerk counts',
    underRule(OTHER_RULE, 'A target is reached'),
    underRule(
      specRule('Commands are accepted'),
      'A null row is one null value',
    ),
    underRule(specRule('Commands are accepted'), 'Command is accepted'),
    underRule(specRule('Commands are accepted'), 'Two scenarios'),
    underRule(
      specRule('Commands are accepted'),
      'Values of every kind are examples',
    ),
    underRule(specRule('DTO changes are checked'), 'Dto is changed only once'),
    underRule(
      specRule('Numbers are described in decimal'),
      'A number is described',
    ),
    underRule(
      specRule('Numbers are described in decimal'),
      'Rows from a member',
    ),
  ],
  relations: [
    ['actor_invokes_behavior', 'actor|B2B client', COMMAND],
    ['actor_invokes_behavior', 'actor|B2B client', DESCRIBE],
    ['actor_invokes_behavior', 'actor|Clerk', DESCRIBE],
    [
      'behavior_governs_rule',
      'behavior|OtherProject.Projection.BlockFromOtherProject.Target',
      OTHER_RULE,
    ],
    [
      'behavior_governs_rule',
      'behavior|Projection.Behaviors.BehaviorForms.DtoInputAndOutput',
      specRule('DTO changes are checked'),
    ],
    ['behavior_governs_rule', COMMAND, specRule('Commands are accepted')],
    [
      'behavior_governs_rule',
      DESCRIBE,
      specRule('Numbers are described in decimal'),
    ],
    ['behavior_governs_rule', DESCRIBE, specRule('Settings are read')],
    ['manual_process_invokes_behavior', ORDERING, COMMAND],
    ['manual_process_invokes_behavior', ORDERING, DESCRIBE],
  ],
};

export function specRelationsOf(model: {
  relations: readonly { kind: string; from: string; to: string }[];
}): string[][] {
  return model.relations
    .filter(({ kind }) =>
      [
        'behavior_governs_rule',
        'manual_process_invokes_behavior',
        'actor_invokes_behavior',
      ].includes(kind),
    )
    .map(({ kind, from, to }) => [kind, from, to]);
}
