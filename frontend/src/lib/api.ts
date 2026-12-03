export type ApiIssue = { path: string; message: string };

type Envelope<T> = { success: boolean; message: string; data?: T; issues?: ApiIssue[] };

export class ApiRequestError extends Error {
  readonly status: number;
  readonly issues: ApiIssue[];

  constructor(status: number, message: string, issues: ApiIssue[] = []) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.issues = issues;
  }

  /** The server's message for one field, e.g. "city" for the issue at "body.city". */
  issueFor(field: string) {
    return this.issues.find((i) => i.path.replace(/^(body|query|params)\./, '') === field)?.message;
  }
}

const parse = async <T>(response: Response): Promise<Envelope<T>> => {
  const text = await response.text();
  if (!text) return { success: response.ok, message: response.statusText };
  try {
    return JSON.parse(text) as Envelope<T>;
  } catch {
    // A proxy error page or a crash: not our JSON envelope.
    return { success: false, message: response.ok ? 'Unexpected response' : `Server error (${response.status})` };
  }
};

type RequestOptions = {
  method?: 'GET' | 'POST';
  body?: unknown;
  signal?: AbortSignal;
};

/** Calls the API and unwraps `data`; throws ApiRequestError with the server's message otherwise. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options;

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      signal,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (isAbort(err)) throw err;
    throw new ApiRequestError(0, 'Cannot reach the server. Check that the API is running.');
  }

  const envelope = await parse<T>(response);
  if (!response.ok || !envelope.success) {
    throw new ApiRequestError(response.status, envelope.message || 'Request failed', envelope.issues);
  }
  return envelope.data as T;
}

export const errorMessage = (err: unknown, fallback = 'Something went wrong') =>
  err instanceof Error && err.message ? err.message : fallback;

export const isAbort = (err: unknown) => err instanceof DOMException && err.name === 'AbortError';
