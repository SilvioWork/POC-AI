declare module 'node:test' {
  export function test(name: string, fn: () => void | Promise<void>): void;
}

declare module 'node:assert/strict' {
  interface Assert {
    equal(actual: unknown, expected: unknown, message?: string | Error): void;
    deepEqual(actual: unknown, expected: unknown, message?: string | Error): void;
    throws(block: () => unknown, error?: RegExp | { name?: string }): void;
    rejects(
      block: Promise<unknown> | (() => Promise<unknown>),
      error?: RegExp | { name?: string },
    ): Promise<void>;
  }

  const assert: Assert;
  export default assert;
}

declare module 'node:crypto' {
  export function randomUUID(): string;
  export function createHash(algorithm: 'sha256'): { update(value: string): { digest(encoding: 'hex'): string } };
}

declare module 'node:fs' {
  export function readdirSync(path: URL): string[];
  export function readFileSync(path: URL, encoding: 'utf8'): string;
}
