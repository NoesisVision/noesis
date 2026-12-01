import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import type { PersonSnapshot } from '#backend/core/access/domain/person.ts';
import type { DecisionInput } from '#backend/core/requests/application/decide-request.ts';
import type { DecisionOutcome } from '#backend/core/requests/domain/decision.ts';
import type { LeaveAllowanceSnapshot } from '#backend/core/requests/domain/leave-allowance.ts';
import type { LeaveRequestSnapshot } from '#backend/core/requests/domain/leave-request.ts';
import type { LeaveKind } from '#backend/core/requests/domain/request-draft.ts';
import type { ApiResult, Client, Refusal } from './client.ts';

const REFUSAL: Record<string, string> = {
  invalid: 'The request cannot be sent as it is:',
  conflict: 'That no longer fits: the request changed, or the days are taken.',
  forbidden: 'You are not allowed to do that.',
  not_found: 'There is no such request.',
  malformed: 'Fill in both days.',
  unauthenticated: 'Say who you are first.',
};

const VIOLATION: Record<string, string> = {
  period_reversed: 'The last day is before the first.',
  period_in_past: 'The days are already past.',
  period_spans_years: 'The days must lie in one calendar year.',
  no_working_day: 'There is no working day among them.',
  allowance_exceeded: 'That is more than you have left this year.',
  note_required: 'Say what to correct when sending a request back.',
  leave_started: 'The leave has already begun.',
  on_demand_not_today: 'Leave on demand begins today.',
  on_demand_exceeded: 'That is more than the days on demand you have left this year.',
};

const KIND: Record<LeaveKind, string> = {
  planned: 'planned',
  on_demand: 'on demand',
};

const DECISIONS: readonly { outcome: DecisionOutcome; label: string }[] = [
  { outcome: 'accepted', label: 'Accept' },
  { outcome: 'rejected', label: 'Reject' },
  { outcome: 'returned', label: 'Return' },
];

export function App({ client }: { client: Client }) {
  const [people, setPeople] = useState<readonly PersonSnapshot[]>([]);
  const [userId, setUserId] = useState('');
  const [requests, setRequests] = useState<readonly LeaveRequestSnapshot[]>([]);
  const [allowance, setAllowance] = useState<LeaveAllowanceSnapshot | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null);
  const [correcting, setCorrecting] = useState<LeaveRequestSnapshot | null>(null);
  const [pending, setPending] = useState(0);

  const user = people.find((person) => person.id === userId);
  const nameOf = (id: string) =>
    people.find((person) => person.id === id)?.name ?? id;

  async function busy(work: () => Promise<void>) {
    setPending((count) => count + 1);
    try {
      await work();
    } finally {
      setPending((count) => count - 1);
    }
  }

  async function load(person: PersonSnapshot) {
    if (person.role === 'employer') {
      const all = await client.allRequests(person.id);
      setRequests(all.ok ? all.value : []);
      setAllowance(null);
      return;
    }
    const [own, left] = await Promise.all([
      client.ownRequests(person.id),
      client.allowance(person.id),
    ]);
    setRequests(own.ok ? own.value : []);
    setAllowance(left.ok ? left.value : null);
  }

  useEffect(() => {
    void busy(async () => {
      const everyone = await client.people();
      if (everyone.ok) setPeople(everyone.value);
    });
  }, [client]);

  function signIn(id: string) {
    setUserId(id);
    setRequests([]);
    setAllowance(null);
    setRefusal(null);
    setDoneId(null);
    setCorrecting(null);
    const person = people.find((candidate) => candidate.id === id);
    if (person !== undefined) void busy(() => load(person));
  }

  function act(work: (person: PersonSnapshot) => Promise<ApiResult<LeaveRequestSnapshot>>) {
    if (user === undefined) return;
    void busy(async () => {
      const result = await work(user);
      if (result.ok) {
        setRefusal(null);
        setDoneId(result.value.id);
        setCorrecting(null);
      } else {
        setRefusal(result);
        setDoneId(null);
      }
      await load(user);
    });
  }

  return (
    <main data-busy={pending > 0}>
      <header>
        <h1>Leave requests</h1>
        <label>
          Signed in as{' '}
          <select
            name="user"
            value={userId}
            onChange={(event) => signIn(event.target.value)}
          >
            <option value="">— choose —</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name} ({person.role})
              </option>
            ))}
          </select>
        </label>
      </header>

      {refusal !== null && (
        <div role="alert" data-refusal={refusal.error}>
          <p>{REFUSAL[refusal.error] ?? 'Something went wrong.'}</p>
          <ul>
            {refusal.violations.map((code) => (
              <li key={code} data-violation={code}>
                {VIOLATION[code] ?? code}
              </li>
            ))}
          </ul>
        </div>
      )}
      {doneId !== null && (
        <p role="status" data-request-id={doneId}>
          Done.
        </p>
      )}

      {user?.role === 'employee' && (
        <>
          {allowance !== null && (
            <p>
              Leave in {allowance.year}:{' '}
              <output
                name="allowance"
                data-granted={allowance.granted}
                data-taken={allowance.taken}
                data-left={allowance.left}
              >
                {allowance.left} of {allowance.granted} days left
              </output>
              , {allowance.onDemandLeft} to take on demand
            </p>
          )}
          <RequestForm
            key={correcting?.id ?? 'new'}
            correcting={correcting}
            onCancel={() => setCorrecting(null)}
            onTakeOnDemand={(period) =>
              act((person) => client.takeOnDemand(person.id, period))
            }
            onSubmit={(period) =>
              act((person) =>
                correcting === null
                  ? client.file(person.id, period)
                  : client.resubmit(person.id, correcting.id, period),
              )
            }
          />
          <RequestTable label="My requests" requests={requests} nameOf={nameOf}>
            {(request) => (
              <>
                {request.status === 'returned' && (
                  <button type="button" onClick={() => setCorrecting(request)}>
                    Correct
                  </button>
                )}
                {(request.status === 'submitted' ||
                  request.status === 'returned') && (
                  <button
                    type="button"
                    onClick={() =>
                      act((person) => client.withdraw(person.id, request.id))
                    }
                  >
                    Withdraw
                  </button>
                )}
                {request.status === 'accepted' && (
                  <button
                    type="button"
                    onClick={() =>
                      act((person) => client.cancel(person.id, request.id))
                    }
                  >
                    Cancel
                  </button>
                )}
              </>
            )}
          </RequestTable>
        </>
      )}

      {user?.role === 'employer' && (
        <RequestTable label="All requests" requests={requests} nameOf={nameOf}>
          {(request) =>
            request.status === 'submitted' && (
              <DecisionControls
                onDecide={(decision) =>
                  act((person) =>
                    client.decide(person.id, request.id, decision),
                  )
                }
              />
            )
          }
        </RequestTable>
      )}
    </main>
  );
}

function RequestForm({
  correcting,
  onSubmit,
  onTakeOnDemand,
  onCancel,
}: {
  correcting: LeaveRequestSnapshot | null;
  onSubmit: (period: { from: string; to: string }) => void;
  onTakeOnDemand: (period: { from: string; to: string }) => void;
  onCancel: () => void;
}) {
  const [from, setFrom] = useState(correcting?.period.from ?? '');
  const [to, setTo] = useState(correcting?.period.to ?? '');

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ from, to });
  }

  return (
    <form aria-label="Request" onSubmit={submit}>
      <label>
        From{' '}
        <input
          type="date"
          name="from"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
      </label>
      <label>
        To{' '}
        <input
          type="date"
          name="to"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </label>
      <button type="submit">
        {correcting === null ? 'File request' : 'Resubmit'}
      </button>
      {correcting === null ? (
        <button type="button" onClick={() => onTakeOnDemand({ from, to })}>
          Take on demand
        </button>
      ) : (
        <button type="button" onClick={onCancel}>
          Leave as it is
        </button>
      )}
    </form>
  );
}

function DecisionControls({
  onDecide,
}: {
  onDecide: (decision: DecisionInput) => void;
}) {
  const [note, setNote] = useState('');

  return (
    <>
      <input
        name="note"
        aria-label="Note"
        placeholder="Note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />{' '}
      {DECISIONS.map(({ outcome, label }) => (
        <button
          key={outcome}
          type="button"
          onClick={() =>
            onDecide(note.trim() === '' ? { outcome } : { outcome, note })
          }
        >
          {label}
        </button>
      ))}
    </>
  );
}

function RequestTable({
  label,
  requests,
  nameOf,
  children,
}: {
  label: string;
  requests: readonly LeaveRequestSnapshot[];
  nameOf: (id: string) => string;
  children: (request: LeaveRequestSnapshot) => ReactNode;
}) {
  return (
    <table aria-label={label}>
      <caption>{label}</caption>
      <thead>
        <tr>
          <th>Employee</th>
          <th>Kind</th>
          <th>Days off</th>
          <th>Working days</th>
          <th>Status</th>
          <th>What happened</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {requests.map((request) => (
          <tr
            key={request.id}
            data-request-id={request.id}
            data-employee={request.employee}
            data-kind={request.kind}
            data-from={request.period.from}
            data-to={request.period.to}
            data-days={request.days}
            data-status={request.status}
          >
            <td>{nameOf(request.employee)}</td>
            <td>{KIND[request.kind]}</td>
            <td>
              {request.period.from} – {request.period.to}
            </td>
            <td>{request.days}</td>
            <td>{request.status}</td>
            <td>
              <ol>
                {request.history.map((event, index) => (
                  <li
                    // The history only grows, so a place in it is a stable key.
                    key={index}
                    data-event={event.type}
                    data-by={event.by}
                  >
                    {event.type} by {nameOf(event.by)}
                    {event.note === undefined ? '' : `: ${event.note}`}
                  </li>
                ))}
              </ol>
            </td>
            <td>{children(request)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
