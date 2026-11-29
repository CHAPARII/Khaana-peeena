const base = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:4000/api');

export const money = value => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: Number.isInteger(value) ? 0 : 2
}).format(value);

export async function request(path, options = {}) {
  const { body, headers, ...rest } = options;
  const response = await fetch(base + path, {
    credentials: 'include',
    ...rest,
    headers: body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (response.status === 204) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) {
    const error = new Error(result?.message || 'The café is temporarily unavailable. Please try again.');
    error.status = response.status;
    throw error;
  }
  return result;
}
