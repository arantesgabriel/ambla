export class ProviderUnavailableError extends Error {
  public constructor(
    readonly capability: string,
    message = `${capability} is temporarily unavailable.`,
  ) {
    super(message);
    this.name = "ProviderUnavailableError";
  }
}

export class ProviderTimeoutError extends ProviderUnavailableError {
  public constructor(capability: string) {
    super(capability, `${capability} timed out. Continue with what you already entered.`);
    this.name = "ProviderTimeoutError";
  }
}
