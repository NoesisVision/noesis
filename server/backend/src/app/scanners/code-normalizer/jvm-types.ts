import type { PrimitiveKind } from '../code-parsers/code-model';

const LANG = 'T:java.lang';
const TIME = 'T:java.time';
const UTIL = 'T:java.util';
const CONCURRENT = `${UTIL}.concurrent`;

const JVM_BOOLEAN_BOX = `${LANG}.Boolean`;

export const JVM_PRIMITIVES: ReadonlyMap<string, PrimitiveKind> = new Map([
  ['boolean', 'boolean'],
  ['byte', 'integer'],
  ['short', 'integer'],
  ['int', 'integer'],
  ['long', 'integer'],
  ['char', 'string'],
  ['float', 'decimal'],
  ['double', 'decimal'],
  [`${LANG}.String`, 'string'],
  [`${LANG}.CharSequence`, 'string'],
  [`${LANG}.Character`, 'string'],
  [JVM_BOOLEAN_BOX, 'boolean'],
  [`${LANG}.Byte`, 'integer'],
  [`${LANG}.Short`, 'integer'],
  [`${LANG}.Integer`, 'integer'],
  [`${LANG}.Long`, 'integer'],
  ['T:java.math.BigInteger', 'integer'],
  [`${LANG}.Float`, 'decimal'],
  [`${LANG}.Double`, 'decimal'],
  ['T:java.math.BigDecimal', 'decimal'],
  [`${UTIL}.UUID`, 'uuid'],
  [`${TIME}.LocalDate`, 'date'],
  [`${TIME}.Instant`, 'datetime'],
  [`${TIME}.LocalDateTime`, 'datetime'],
  [`${TIME}.ZonedDateTime`, 'datetime'],
  [`${TIME}.OffsetDateTime`, 'datetime'],
  [`${UTIL}.Date`, 'datetime'],
  [`${TIME}.Duration`, 'duration'],
  [`${TIME}.Period`, 'duration'],
]);

export const JVM_COLLECTIONS: ReadonlySet<string> = new Set([
  `${LANG}.Iterable\`1`,
  `${UTIL}.Collection\`1`,
  `${UTIL}.List\`1`,
  `${UTIL}.Set\`1`,
  `${UTIL}.SortedSet\`1`,
  `${UTIL}.NavigableSet\`1`,
  `${UTIL}.Queue\`1`,
  `${UTIL}.Deque\`1`,
  `${UTIL}.ArrayList\`1`,
  `${UTIL}.LinkedList\`1`,
  `${UTIL}.HashSet\`1`,
  `${UTIL}.LinkedHashSet\`1`,
  `${UTIL}.TreeSet\`1`,
  `${UTIL}.ArrayDeque\`1`,
  `${UTIL}.stream.Stream\`1`,
]);

export const JVM_DICTIONARIES: ReadonlySet<string> = new Set([
  `${UTIL}.Map\`2`,
  `${UTIL}.SortedMap\`2`,
  `${UTIL}.NavigableMap\`2`,
  `${UTIL}.HashMap\`2`,
  `${UTIL}.LinkedHashMap\`2`,
  `${UTIL}.TreeMap\`2`,
  `${CONCURRENT}.ConcurrentMap\`2`,
]);

export const JVM_FUTURES: ReadonlySet<string> = new Set([
  `${CONCURRENT}.CompletableFuture\`1`,
  `${CONCURRENT}.CompletionStage\`1`,
  `${CONCURRENT}.Future\`1`,
]);

/** What gives one value when asked: the value's type is what the member holds. */
export const JVM_DEFERRED: ReadonlySet<string> = new Set([
  `${UTIL}.function.Supplier\`1`,
]);

export const JVM_OPTIONAL: ReadonlySet<string> = new Set([
  `${UTIL}.Optional\`1`,
]);

export const JVM_NOTHING: ReadonlySet<string> = new Set([`${LANG}.Void`]);
