import type { User } from "@ambla/domain";

import type { Actor } from "./actor.js";

export type GuestActor = Extract<Actor, { kind: "guest" }>;

export type ActorContext =
  | { readonly kind: "visitor" }
  | { readonly actor: GuestActor; readonly kind: "guest" }
  | {
      readonly actor: Extract<Actor, { kind: "user" }>;
      readonly guestActor?: GuestActor;
      readonly kind: "user";
    };

export function resolveActorContext(input: {
  readonly guestActor?: GuestActor;
  readonly user?: User;
}): ActorContext {
  if (input.user) {
    return {
      actor: { kind: "user", user: input.user },
      ...(input.guestActor ? { guestActor: input.guestActor } : {}),
      kind: "user",
    };
  }
  if (input.guestActor) {
    return { actor: input.guestActor, kind: "guest" };
  }
  return { kind: "visitor" };
}
