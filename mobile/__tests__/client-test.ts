import { ApiError, API_URL, buildHeaders, request } from '@/api/client';
import { mockFetch } from '@/test-utils';

it('builds the URL with query params, skipping undefined ones', async () => {
  const calls = mockFetch(() => ({ body: [] }));
  await request('GET', '/tasks', { query: { status: 'todo', area: undefined, project_id: 3 } });
  expect(calls[0].url).toBe(`${API_URL}/tasks?status=todo&project_id=3`);
});

it('sends JSON bodies and returns the parsed response', async () => {
  const calls = mockFetch(() => ({ status: 201, body: { id: 1 } }));
  await expect(request('POST', '/tasks', { body: { title: 'x' } })).resolves.toEqual({ id: 1 });
  expect(calls[0]).toMatchObject({ method: 'POST', body: { title: 'x' } });
  expect(calls[0].headers['Content-Type']).toBe('application/json');
});

it('omits Content-Type when there is no body', async () => {
  const calls = mockFetch(() => ({ body: [] }));
  await request('GET', '/tasks');
  expect(calls[0].headers['Content-Type']).toBeUndefined();
});

describe('buildHeaders', () => {
  it('adds a bearer token when one is configured', () => {
    expect(buildHeaders(true, 'abc')).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer abc',
    });
    expect(buildHeaders(false, 'abc')).toEqual({ Authorization: 'Bearer abc' });
  });

  it.each([undefined, ''])('sends no Authorization header for token %p', (token) => {
    expect(buildHeaders(false, token)).toEqual({});
  });
});

it('surfaces a rejected token as a 401 ApiError', async () => {
  mockFetch(() => ({ status: 401, body: { detail: 'Missing or invalid API token' } }));
  const error = await request('GET', '/tasks').catch((e: ApiError) => e);
  expect(error).toMatchObject({ status: 401, message: 'Missing or invalid API token' });
});

it('returns undefined for 204', async () => {
  mockFetch(() => ({ status: 204 }));
  await expect(request('DELETE', '/tasks/1')).resolves.toBeUndefined();
});

it.each([
  [{ detail: 'Task 9 not found' }, 'Task 9 not found'],
  [{ detail: [{ loc: ['body', 'title'], msg: 'String too short' }] }, 'String too short'],
  [null, 'Request failed (500)'],
])('turns error body %p into an ApiError', async (body, message) => {
  mockFetch(() => ({ status: body ? 422 : 500, body }));
  await expect(request('GET', '/x')).rejects.toThrow(new ApiError(0, message));
});

it('reports network failures clearly', async () => {
  mockFetch(() => new TypeError('Network request failed'));
  const error = await request('GET', '/tasks').catch((e: ApiError) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect((error as ApiError).status).toBe(0);
  expect((error as ApiError).message).toContain("Can't reach the server");
});
