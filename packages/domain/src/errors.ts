export class DomainError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export class OwnerInvariantError extends DomainError {
  public constructor(message = "A trip must have exactly one active owner.") {
    super(message);
    this.name = "OwnerInvariantError";
  }
}

export class InvalidTripStateError extends DomainError {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidTripStateError";
  }
}

export class InvalidTripItemError extends DomainError {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidTripItemError";
  }
}
