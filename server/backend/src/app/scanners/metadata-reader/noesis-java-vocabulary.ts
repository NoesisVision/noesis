import type { Vocabulary } from './vocabulary';

const ANNOTATIONS = 'T:vision.noesis.annotations';

export const NOESIS_JAVA: Vocabulary = {
  buildingBlocks: {
    kinds: {
      [`${ANNOTATIONS}.AggregateRoot`]: 'aggregate',
      [`${ANNOTATIONS}.DomainEntity`]: 'entity',
      [`${ANNOTATIONS}.ValueObject`]: 'value_object',
      [`${ANNOTATIONS}.Identifier`]: 'value_object',
      [`${ANNOTATIONS}.DomainService`]: 'domain_service',
      [`${ANNOTATIONS}.ApplicationService`]: 'application_service',
      [`${ANNOTATIONS}.Repository`]: 'repository',
      [`${ANNOTATIONS}.Factory`]: 'factory',
      // Until the Java library follows the .NET one: its outgoing port is a
      // gateway, and its Adapter, whose direction is an argument, is no block.
      [`${ANNOTATIONS}.ExternalIntegration`]: 'gateway',
      [`${ANNOTATIONS}.Command`]: 'command',
      [`${ANNOTATIONS}.Query`]: 'query',
      [`${ANNOTATIONS}.Event`]: 'event',
    },
    name: 'name',
  },
  behaviors: {
    types: [
      `${ANNOTATIONS}.CommandHandler`,
      `${ANNOTATIONS}.QueryHandler`,
      `${ANNOTATIONS}.EventHandler`,
    ],
    name: null,
  },
  definition: null,
  artifacts: { library: null, deployableUnit: null },
  exclusion: null,
  layer: null,
  notSourceOfTruth: null,
};
