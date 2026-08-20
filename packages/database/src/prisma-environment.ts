export function requireDatabaseUrl(environment: Record<string, string | undefined>): string {
  const databaseUrl = environment.DATABASE_URL;
  try {
    if (!databaseUrl) {
      throw new Error("missing");
    }
    const protocol = new URL(databaseUrl).protocol;
    if (protocol !== "postgresql:" && protocol !== "postgres:") {
      throw new Error("protocol");
    }
    return databaseUrl;
  } catch {
    throw new Error("Invalid Prisma configuration: DATABASE_URL must be a PostgreSQL URL.");
  }
}
