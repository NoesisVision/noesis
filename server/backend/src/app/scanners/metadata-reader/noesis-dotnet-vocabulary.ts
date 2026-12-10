import type { Vocabulary } from './vocabulary';

const ANNOTATIONS = 'T:NoesisVision.Annotations';
const LOGICAL = `${ANNOTATIONS}.Logical`;
const INFRASTRUCTURE = `${ANNOTATIONS}.Infrastructure`;

export const NOESIS_DOTNET: Vocabulary = {
  buildingBlocks: {
    kinds: {
      [`${LOGICAL}.AggregateAttribute`]: 'aggregate',
      [`${LOGICAL}.EntityAttribute`]: 'entity',
      [`${LOGICAL}.ValueObjectAttribute`]: 'value_object',
      [`${LOGICAL}.DomainServiceAttribute`]: 'domain_service',
      [`${LOGICAL}.ApplicationServiceAttribute`]: 'application_service',
      [`${LOGICAL}.RepositoryAttribute`]: 'repository',
      [`${LOGICAL}.FactoryAttribute`]: 'factory',
      [`${LOGICAL}.GatewayAttribute`]: 'gateway',
      [`${LOGICAL}.ProviderAttribute`]: 'provider',
      [`${LOGICAL}.PublisherAttribute`]: 'publisher',
      [`${LOGICAL}.InAdapterAttribute`]: 'in_adapter',
      [`${LOGICAL}.OutAdapterAttribute`]: 'out_adapter',
      [`${LOGICAL}.TechnicalServiceAttribute`]: 'technical_service',
      [`${LOGICAL}.CommandAttribute`]: 'command',
      [`${LOGICAL}.QueryAttribute`]: 'query',
      [`${LOGICAL}.EventAttribute`]: 'event',
      [`${LOGICAL}.DtoAttribute`]: 'dto',
    },
    name: 'name',
  },
  behaviors: {
    types: [`${LOGICAL}.BehaviorAttribute`],
    name: 'name',
  },
  definition: {
    type: `${LOGICAL}.DefinitionAttribute`,
    argument: 'markdownText',
  },
  artifacts: {
    library: { type: `${LOGICAL}.LibraryAttribute`, argument: 'name' },
    deployableUnit: {
      type: `${INFRASTRUCTURE}.DeployableUnitAttribute`,
      argument: 'name',
    },
  },
  exclusion: {
    type: `${ANNOTATIONS}.ExcludeFromScanAttribute`,
    applyOnNamespace: 'ApplyOnNamespace',
  },
  layer: {
    type: `${LOGICAL}.LayerAttribute`,
    name: 'name',
    applyOnNamespace: 'ApplyOnNamespace',
  },
  notSourceOfTruth: `${LOGICAL}.IsNotSourceOfTruthAttribute`,
};
