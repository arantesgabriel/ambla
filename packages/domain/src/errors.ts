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

export class ForbiddenCollaborationError extends DomainError {
  public constructor(message = "You cannot do that on this trip.") {
    super(message);
    this.name = "ForbiddenCollaborationError";
  }
}

export class InactiveShareError extends DomainError {
  public constructor(message = "This share link is no longer available.") {
    super(message);
    this.name = "InactiveShareError";
  }
}

export class InvalidPlaceError extends DomainError {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidPlaceError";
  }
}

export class InvalidTravelLegError extends DomainError {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidTravelLegError";
  }
}

export class InvalidAmblaOutputError extends DomainError {
  public constructor(message = "Ambla returned a result that cannot be used.") {
    super(message);
    this.name = "InvalidAmblaOutputError";
  }
}

export class InvalidProposalError extends DomainError {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidProposalError";
  }
}

export class InvalidInboxEntryError extends DomainError {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidInboxEntryError";
  }
}

export class UnsafeInboxUrlError extends DomainError {
  public constructor(message = "That link cannot be fetched safely.") {
    super(message);
    this.name = "UnsafeInboxUrlError";
  }
}

export class InvalidRoutePlanError extends DomainError {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidRoutePlanError";
  }
}
