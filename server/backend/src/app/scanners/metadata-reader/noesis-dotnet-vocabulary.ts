import type { Vocabulary } from './vocabulary';

const ANNOTATIONS = 'T:NoesisVision.Annotations';
const LOGICAL = `${ANNOTATIONS}.Logical`;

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
};
