import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { configure, type LogRecord, reset } from '@logtape/logtape';
import { ServerScanLog } from '#backend/adapters/out/scanners/server-scan-log';
import type { BuildDiagnostic } from '#backend/app/scanners/system-model-builder/shared/diagnostics';

const records: LogRecord[] = [];

beforeAll(async () => {
  await configure({
    reset: true,
    sinks: { memory: (record) => records.push(record) },
    loggers: [{ category: 'noesis', sinks: ['memory'], lowestLevel: 'debug' }],
  });
});

afterAll(async () => {
  await reset();
});

describe('ServerScanLog', () => {
  it('logs each build diagnostic at its own level, warning, info or debug, in the order reported, with where it is', () => {
    const source = { path: 'src/Order.cs', startLine: 7, endLine: 9 };
    const diagnostics: BuildDiagnostic[] = [
      { level: 'debug', message: 'has no word', source },
      { level: 'warning', message: 'is ignored', source },
      { level: 'info', message: 'is dropped', source: null },
    ];

    new ServerScanLog().buildDiagnostics(diagnostics);

    expect(
      records.map(({ level, category, rawMessage, properties }) => ({
        level,
        category,
        rawMessage,
        properties,
      })),
    ).toEqual([
      {
        level: 'debug',
        category: ['noesis', 'server', 'scanner'],
        rawMessage: 'has no word ({path}:{line})',
        properties: { path: 'src/Order.cs', line: 7 },
      },
      {
        level: 'warning',
        category: ['noesis', 'server', 'scanner'],
        rawMessage: 'is ignored ({path}:{line})',
        properties: { path: 'src/Order.cs', line: 7 },
      },
      {
        level: 'info',
        category: ['noesis', 'server', 'scanner'],
        rawMessage: 'is dropped',
        properties: { path: undefined, line: undefined },
      },
    ]);
  });
});
