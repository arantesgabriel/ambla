import { PgBoss } from "pg-boss";

export const AMBLA_COMPLEX_QUEUE = "ambla.complex";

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
