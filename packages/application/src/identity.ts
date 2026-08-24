import { createOpaqueId, establishUser, type AuthIdentity, type User } from "@ambla/domain";

export interface UserRepository {
  establish(user: User): Promise<User>;
  findByAuthUserId(authUserId: string): Promise<User | undefined>;
  findById(id: string): Promise<User | undefined>;
  saveProfile(user: User): Promise<User>;
}

export interface Clock {
  now(): Date;
}

export function createEstablishRegisteredUser(options: { clock?: Clock; users: UserRepository }) {
  const clock = options.clock ?? { now: () => new Date() };

  return async function establishRegisteredUser(identity: AuthIdentity): Promise<User> {
    const existing = await options.users.findByAuthUserId(identity.authUserId);
    if (existing) {
      return existing;
    }

    return options.users.establish(
      establishUser({
        authIdentity: identity,
        createdAt: clock.now(),
        id: createOpaqueId(clock.now().getTime()),
      }),
    );
  };
}
