const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A leave request's id: a UUID the server mints when it is filed.
 * @noesis valueObject
 */
export class RequestIdVO {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static mint(): RequestIdVO {
    return new RequestIdVO(crypto.randomUUID());
  }

  static of(value: string): RequestIdVO {
    if (!UUID.test(value)) throw new RangeError(`Not a request id: ${value}`);
    return new RequestIdVO(value);
  }

  equals(other: RequestIdVO): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
