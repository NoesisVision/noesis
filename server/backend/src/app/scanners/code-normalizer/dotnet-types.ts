import type { PrimitiveKind } from '../code-parsers/code-model';

export const DOTNET_PRIMITIVES: ReadonlyMap<string, PrimitiveKind> = new Map([
  ['bool', 'boolean'],
  ['byte', 'integer'],
  ['sbyte', 'integer'],
  ['short', 'integer'],
  ['ushort', 'integer'],
  ['int', 'integer'],
  ['uint', 'integer'],
  ['long', 'integer'],
  ['ulong', 'integer'],
  ['nint', 'integer'],
  ['nuint', 'integer'],
  ['float', 'decimal'],
  ['double', 'decimal'],
  ['decimal', 'decimal'],
  ['string', 'string'],
  ['char', 'string'],
  ['T:System.Guid', 'uuid'],
  ['T:System.DateTime', 'datetime'],
  ['T:System.DateTimeOffset', 'datetime'],
  ['T:NodaTime.Instant', 'datetime'],
  ['T:NodaTime.ZonedDateTime', 'datetime'],
  ['T:NodaTime.LocalDateTime', 'datetime'],
  ['T:NodaTime.OffsetDateTime', 'datetime'],
  ['T:System.DateOnly', 'date'],
  ['T:NodaTime.LocalDate', 'date'],
  ['T:System.TimeSpan', 'duration'],
  ['T:NodaTime.Duration', 'duration'],
  ['T:NodaTime.Period', 'duration'],
]);

const GENERIC = 'T:System.Collections.Generic';
const IMMUTABLE = 'T:System.Collections.Immutable';

export const DOTNET_COLLECTIONS: ReadonlySet<string> = new Set([
  `${GENERIC}.IEnumerable\`1`,
  `${GENERIC}.ICollection\`1`,
  `${GENERIC}.IList\`1`,
  `${GENERIC}.IReadOnlyCollection\`1`,
  `${GENERIC}.IReadOnlyList\`1`,
  `${GENERIC}.ISet\`1`,
  `${GENERIC}.IReadOnlySet\`1`,
  `${GENERIC}.List\`1`,
  `${GENERIC}.HashSet\`1`,
  `${GENERIC}.SortedSet\`1`,
  `${GENERIC}.Queue\`1`,
  `${GENERIC}.Stack\`1`,
  `${GENERIC}.LinkedList\`1`,
  `${GENERIC}.IAsyncEnumerable\`1`,
  'T:System.Linq.IQueryable`1',
  `${IMMUTABLE}.ImmutableArray\`1`,
  `${IMMUTABLE}.ImmutableList\`1`,
  `${IMMUTABLE}.IImmutableList\`1`,
  `${IMMUTABLE}.ImmutableHashSet\`1`,
  `${IMMUTABLE}.IImmutableSet\`1`,
  'T:System.Span`1',
  'T:System.ReadOnlySpan`1',
  'T:System.Memory`1',
  'T:System.ReadOnlyMemory`1',
]);

export const DOTNET_DICTIONARIES: ReadonlySet<string> = new Set([
  `${GENERIC}.IDictionary\`2`,
  `${GENERIC}.IReadOnlyDictionary\`2`,
  `${GENERIC}.Dictionary\`2`,
  `${IMMUTABLE}.ImmutableDictionary\`2`,
  `${IMMUTABLE}.IImmutableDictionary\`2`,
]);

const TASKS = 'T:System.Threading.Tasks';

export const DOTNET_TASKS: ReadonlySet<string> = new Set([
  `${TASKS}.Task\`1`,
  `${TASKS}.ValueTask\`1`,
]);

/** What gives one value when asked: the value's type is what the member holds. */
export const DOTNET_DEFERRED: ReadonlySet<string> = new Set([
  'T:System.Lazy`1',
  'T:System.Func`1',
]);

export const DOTNET_NOTHING: ReadonlySet<string> = new Set([
  `${TASKS}.Task`,
  `${TASKS}.ValueTask`,
]);

export const DOTNET_OPTIONAL: ReadonlySet<string> = new Set([
  'T:System.Nullable`1',
]);
