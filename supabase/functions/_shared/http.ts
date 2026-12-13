export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

/** Stable error codes; messages are never shown to Guests. */
export type ErrorCode =
  | 'invalid_input'
  | 'unauthorized'
  | 'not_found'
  | 'invalid_credentials'
  | 'duplicate_credentials'
  | 'server_error';

export const fail = (status: number, code: ErrorCode) => json(status, { error: code });
