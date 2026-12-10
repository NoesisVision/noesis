import type { PrimitiveKind, PlatformType } from '../code-parsers/code-model';
import {
  DOTNET_COLLECTIONS,
  DOTNET_DEFERRED,
  DOTNET_DICTIONARIES,
  DOTNET_NOTHING,
  DOTNET_OPTIONAL,
  DOTNET_PRIMITIVES,
  DOTNET_TASKS,
} from './dotnet-types';
import {
  JVM_COLLECTIONS,
  JVM_DEFERRED,
  JVM_DICTIONARIES,
  JVM_FUTURES,
  JVM_NOTHING,
  JVM_OPTIONAL,
  JVM_PRIMITIVES,
} from './jvm-types';

interface PlatformTypes {
  readonly primitives: ReadonlyMap<string, PrimitiveKind>;
  readonly collections: ReadonlySet<string>;
  readonly dictionaries: ReadonlySet<string>;
  readonly transparent: ReadonlySet<string>;
  readonly optional: ReadonlySet<string>;
  readonly nothing: ReadonlySet<string>;
}

function platformTypesOf(platform: PlatformTypes): PlatformType[] {
  return [
    ...[...platform.primitives].map(([type, name]): PlatformType => ({
      type,
      kind: 'primitive',
      name,
    })),
    ...[...platform.collections].map((type): PlatformType => ({
      type,
      kind: 'collection',
    })),
    ...[...platform.dictionaries].map((type): PlatformType => ({
      type,
      kind: 'dictionary',
    })),
    ...[...platform.transparent].map((type): PlatformType => ({
      type,
      kind: 'wrapper',
      optional: false,
    })),
    ...[...platform.optional].map((type): PlatformType => ({
      type,
      kind: 'wrapper',
      optional: true,
    })),
    ...[...platform.nothing].map((type): PlatformType => ({
      type,
      kind: 'nothing',
    })),
  ];
}

export const DOTNET_PLATFORM_TYPES = platformTypesOf({
  primitives: DOTNET_PRIMITIVES,
  collections: DOTNET_COLLECTIONS,
  dictionaries: DOTNET_DICTIONARIES,
  transparent: new Set([...DOTNET_TASKS, ...DOTNET_DEFERRED]),
  optional: DOTNET_OPTIONAL,
  nothing: DOTNET_NOTHING,
});

export const JVM_PLATFORM_TYPES = platformTypesOf({
  primitives: JVM_PRIMITIVES,
  collections: JVM_COLLECTIONS,
  dictionaries: JVM_DICTIONARIES,
  transparent: new Set([...JVM_FUTURES, ...JVM_DEFERRED]),
  optional: JVM_OPTIONAL,
  nothing: JVM_NOTHING,
});
