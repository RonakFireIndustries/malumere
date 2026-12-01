const startedAt = Date.now();

export function log(...args) {
  const line = `[ml-backend ${new Date().toISOString()}] ${args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' ')}`;
  console.log(line);
}

export function logError(...args) {
  console.error(`[ml-backend ${new Date().toISOString()}]`, ...args);
}

export function requestLog(method, url, status, durationMs) {
  log(`${method} ${url} ${status} ${durationMs}ms`);
}

export function getUptimeSeconds() {
  return Math.floor((Date.now() - startedAt) / 1000);
}
