import { ApiError } from './client.ts';

export interface Failure {
  code: string;
  title: string;
  description: string;
}

const API_MESSAGES: Record<string, string> = {
  change_not_found: 'There is no such change in this repository.',
  not_found: 'This item is no longer part of this change.',
};

export function describeFailure(error: unknown): Failure {
  if (error instanceof ApiError) return apiFailure(error);
  if (error instanceof TypeError) {
    return {
      code: 'Offline',
      title: 'Cannot reach Noesis',
      description:
        'The service answers beside your agent session, and stops when that session closes.',
    };
  }
  return {
    code: 'Error',
    title: 'Something went wrong',
    description: messageOf(error) ?? 'This page could not be drawn.',
  };
}

function apiFailure(error: ApiError): Failure {
  const said = API_MESSAGES[codeOf(error.body) ?? ''];
  if (error.status === 404) {
    return {
      code: '404',
      title: 'Not found',
      description: said ?? 'This page points at something that is not there.',
    };
  }
  if (error.status >= 500) {
    return {
      code: String(error.status),
      title: 'The service failed',
      description:
        said ??
        messageIn(error.body) ??
        'Noesis could not answer this request. Its log has the reason.',
    };
  }
  return {
    code: String(error.status),
    title: 'Request failed',
    description: said ?? 'The service refused this request.',
  };
}

function codeOf(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const { error } = body as { error?: unknown };
  return typeof error === 'string' ? error : null;
}

function messageIn(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const { message } = body as { message?: unknown };
  return typeof message === 'string' && message.trim() !== '' ? message : null;
}

function messageOf(error: unknown): string | null {
  if (!(error instanceof Error) || error.message.trim() === '') return null;
  return error.message;
}
