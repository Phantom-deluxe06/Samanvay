// Tiny stand-in for the parts of vitest our tests use, mapped onto node:test, for no-install runs.
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
export { describe, it };
export const beforeAll = before;
export function expect(actual: any) {
  return {
    toBe: (v: any) => assert.strictEqual(actual, v),
    toEqual: (v: any) => assert.deepStrictEqual(actual, v),
    toBeTruthy: () => assert.ok(actual),
    toBeGreaterThan: (v: number) => assert.ok(actual > v, `${actual} > ${v}`),
    toBeGreaterThanOrEqual: (v: number) => assert.ok(actual >= v, `${actual} >= ${v}`),
    toBeLessThanOrEqual: (v: number) => assert.ok(actual <= v, `${actual} <= ${v}`),
    toBeDefined: () => assert.ok(actual !== undefined),
    toBeNull: () => assert.strictEqual(actual, null),
    toBeLessThan: (v: number) => assert.ok(actual < v, `${actual} < ${v}`),
    toBeCloseTo: (v: number, d = 2) => assert.ok(Math.abs(actual - v) < 10 ** -d / 2, `${actual} ≈ ${v}`),
    toContain: (v: any) => assert.ok(actual.includes(v), `contains ${v}`),
    toMatchObject: (v: any) => { for (const k of Object.keys(v)) assert.deepStrictEqual(actual[k], v[k]); },
  };
}
