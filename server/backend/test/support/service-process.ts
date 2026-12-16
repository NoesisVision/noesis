import type { ChildProcess } from 'node:child_process';
import type { Client } from '@modelcontextprotocol/client';

export function serviceEnv(repositoryRoot: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (value !== undefined) env[name] = value;
  }
  return { ...env, NOESIS_ROOT: repositoryRoot, NOESIS_OPEN_BROWSER: '0' };
}

export function startServing(child: ChildProcess): void {
  child.stdin?.write(
    `${JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'ping',
    })}\n`,
  );
}

export function listeningUrl(
  child: ChildProcess,
  timeoutMs: number,
): Promise<string> {
  return new Promise((resolveUrl, reject) => {
    let log = '';
    const timer = setTimeout(
      () =>
        reject(new Error(`No listening line within ${timeoutMs}ms:\n${log}`)),
      timeoutMs,
    );
    child.stderr?.on('data', (chunk: Buffer) => {
      log += chunk.toString();
      const match = /listening on \\?"?(http:\/\/[^\s"\\]+)/.exec(log);
      if (match?.[1]) {
        clearTimeout(timer);
        resolveUrl(match[1].replace(/\/$/, ''));
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(
        new Error(`Service exited with ${code} before listening:\n${log}`),
      );
    });
  });
}

export function textOf(
  result: Awaited<ReturnType<Client['callTool']>>,
): string {
  const [content] = result.content as { type: string; text: string }[];
  return content?.text ?? '';
}
