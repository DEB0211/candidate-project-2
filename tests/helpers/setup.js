import { beforeAll } from 'vitest';
import { mkdirSync } from 'node:fs';

beforeAll(() => {
  mkdirSync('reports', { recursive: true });
});
