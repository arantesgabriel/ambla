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

export class PrivacyPolicyError extends Error {
  public constructor(
    message = "Ambla is unavailable because the privacy policy cannot be enforced.",
  ) {
    super(message);
    this.name = "PrivacyPolicyError";
  }
}

export class BlockedInboxUrlError extends Error {
  public constructor(message = "That link cannot be fetched safely.") {
    super(message);
    this.name = "BlockedInboxUrlError";
  }
}
