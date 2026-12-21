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
      [`${ANNOTATIONS}.Gateway`]: 'gateway',
      [`${ANNOTATIONS}.Provider`]: 'provider',
      [`${ANNOTATIONS}.Publisher`]: 'publisher',
      [`${ANNOTATIONS}.InAdapter`]: 'in_adapter',
      [`${ANNOTATIONS}.OutAdapter`]: 'out_adapter',
      [`${ANNOTATIONS}.TechnicalService`]: 'technical_service',
      [`${ANNOTATIONS}.Command`]: 'command',
      [`${ANNOTATIONS}.Query`]: 'query',
      [`${ANNOTATIONS}.Event`]: 'event',
      [`${ANNOTATIONS}.Dto`]: 'dto',
    },
    name: 'name',
  },
  behaviors: {
    types: [
      `${ANNOTATIONS}.Behavior`,
      `${ANNOTATIONS}.CommandHandler`,
      `${ANNOTATIONS}.QueryHandler`,
      `${ANNOTATIONS}.EventHandler`,
    ],
    name: 'name',
  },
  definition: null,
  artifacts: { library: null, deployableUnit: null },
  exclusion: {
    type: `${ANNOTATIONS}.ExcludeFromScan`,
    applyOnNamespace: null,
  },
  layer: {
    type: `${ANNOTATIONS}.Layer`,
    name: 'value',
    applyOnNamespace: null,
  },
  notSourceOfTruth: `${ANNOTATIONS}.IsNotSourceOfTruth`,
};
