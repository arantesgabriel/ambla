import { PgBoss } from "pg-boss";

export const AMBLA_COMPLEX_QUEUE = "ambla.complex";
export const PRIVACY_PURGE_QUEUE = "ambla.privacy-purge";
export const PRIVACY_PURGE_CRON = "* * * * *";

export async function startAmblaJobBoss(url: string): Promise<PgBoss> {
  const boss = new PgBoss({ connectionString: url });
  await boss.start();
  await boss.createQueue(AMBLA_COMPLEX_QUEUE, {
    expireInSeconds: 60,
    retryBackoff: true,
    retryLimit: 3,
  });
  return boss;
}

export async function registerPrivacyPurgeWorker(
  boss: PgBoss,
  completeDuePurges: () => Promise<unknown>,
): Promise<void> {
  await boss.createQueue(PRIVACY_PURGE_QUEUE, {
    expireInSeconds: 300,
    retryBackoff: true,
    retryLimit: 3,
  });
  await boss.schedule(PRIVACY_PURGE_QUEUE, PRIVACY_PURGE_CRON, {});
  await boss.work(PRIVACY_PURGE_QUEUE, { localConcurrency: 1 }, async () => {
    await completeDuePurges();
  });
}
