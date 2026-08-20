import type { User } from "@ambla/domain";

export type Actor =
  | { readonly kind: "guest"; readonly guestIdentityId: string }
  | { readonly kind: "user"; readonly user: User };

export function actorFromUser(user: User): Actor {
  return { kind: "user", user };
}

export function resolveActor(input: { actor?: Actor; user?: User }): Actor {
  if (input.actor) {
    return input.actor;
  }
  if (input.user) {
    return actorFromUser(input.user);
  }
  throw new Error("An actor is required.");
}
