// @strudel/web ships without TypeScript types. Declare just what we use; see src/controller/strudelEngine.ts.
declare module '@strudel/web' {
  export function initStrudel(options?: unknown): Promise<unknown> | unknown;
  export function evaluate(code: string): Promise<unknown>;
  export function hush(): void;
  export function samples(source: string): Promise<void>;
}
