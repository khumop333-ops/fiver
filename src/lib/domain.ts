/** Internal domain error used to roll back a database transaction. */
export class DomainError extends Error {
  constructor(public readonly reason: string) {
    super(reason);
    this.name = "DomainError";
  }
}

export function fail(reason: string): never {
  throw new DomainError(reason);
}

export function domainErrorResult(error: unknown): { ok: false; reason: string } | null {
  if (error instanceof DomainError) {
    return { ok: false, reason: error.reason };
  }
  return null;
}
