export class ApplicationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "ApplicationError";
  }
}

export class UnauthenticatedError extends ApplicationError {
  public constructor(message = "Sign in to continue.") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}

export class NotFoundError extends ApplicationError {
  public constructor(message = "The trip was not found.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export class ForbiddenError extends ApplicationError {
  public constructor(message = "You cannot access this trip.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class ConflictError extends ApplicationError {
  public constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export class RateLimitedError extends ApplicationError {
  public constructor(
    message = "Too many attempts. Try again later.",
    readonly retryAfterSeconds = 60,
  ) {
    super(message);
    this.name = "RateLimitedError";
  }
}
