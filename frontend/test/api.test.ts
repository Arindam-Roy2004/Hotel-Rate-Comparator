import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError, request } from '@/lib/api';

const respond = (body: string, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status }));

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => expect.fail('expected the request to fail'),
    (err: unknown) => err,
  );

afterEach(() => vi.restoreAllMocks());

describe('request', () => {
  it('posts JSON and unwraps data from the envelope', async () => {
    const fetchSpy = respond(JSON.stringify({ success: true, message: 'ok', data: { a: 1 } }));

    await expect(request('/api/x', { method: 'POST', body: { q: 1 } })).resolves.toEqual({ a: 1 });
    const [, init] = fetchSpy.mock.calls[0]!;
    expect(init?.body).toBe('{"q":1}');
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
  });

  it("throws the server's message, status and issues", async () => {
    respond(JSON.stringify({ success: false, message: 'Validation failed', issues: [{ path: 'body.city', message: 'is required' }] }), 400);

    const err = await failure(request('/api/x'));
    expect(err).toBeInstanceOf(ApiRequestError);
    expect((err as ApiRequestError).status).toBe(400);
    expect((err as ApiRequestError).issueFor('city')).toBe('is required');
  });

  it('explains a response that is not our JSON', async () => {
    respond('<html>Bad gateway</html>', 502);
    await expect(request('/api/x')).rejects.toThrow('Server error (502)');
  });

  it('explains when the server cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(request('/api/x')).rejects.toThrow('Cannot reach the server');
  });

  it('lets an abort through unchanged', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new DOMException('Aborted', 'AbortError'));
    const err = await failure(request('/api/x'));
    expect((err as DOMException).name).toBe('AbortError');
  });
});
