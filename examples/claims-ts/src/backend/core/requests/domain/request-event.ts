import { PersonIdVO } from '#backend/core/access/domain/person.ts';

export type RequestEventType =
  | 'filed'
  | 'taken'
  | 'accepted'
  | 'rejected'
  | 'returned'
  | 'resubmitted'
  | 'withdrawn'
  | 'cancelled';

/** An event as it travels and is stored: plain data. */
export interface RequestEventSnapshot {
  type: RequestEventType;
  by: string;
  at: string;
  note?: string;
}

/**
 * One act on a leave request, kept in the order it happened.
 * @noesis valueObject
 */
export class RequestEventVO {
  readonly type: RequestEventType;
  /** Who did it. */
  readonly by: PersonIdVO;
  /** The instant the server recorded it. */
  readonly at: Date;
  /** What the employer wrote, if anything. */
  readonly note: string | undefined;

  constructor(type: RequestEventType, by: PersonIdVO, at: Date, note?: string) {
    this.type = type;
    this.by = by;
    this.at = at;
    this.note = note;
  }

  static restore(snapshot: RequestEventSnapshot): RequestEventVO {
    return new RequestEventVO(
      snapshot.type,
      PersonIdVO.of(snapshot.by),
      new Date(snapshot.at),
      snapshot.note,
    );
  }

  snapshot(): RequestEventSnapshot {
    return {
      type: this.type,
      by: this.by.value,
      at: this.at.toISOString(),
      ...(this.note === undefined ? {} : { note: this.note }),
    };
  }
}
