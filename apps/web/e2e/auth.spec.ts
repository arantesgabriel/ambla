import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("draft value appears before account, then Magic Link stays generic", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /hydration|server rendered html/i.test(message.text())) {
      hydrationErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    if (/hydration|server rendered html/i.test(error.message)) {
      hydrationErrors.push(error.message);
    }
  });
  await page.route("**/v1/auth/methods", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ google: true, magicLink: true, password: false }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });
  await page.route("**/v1/auth/magic-link", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        detail: "If that email can receive mail, we sent a sign-in link.",
        status: "accepted",
      }),
      contentType: "application/json",
    });
  });

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/trips/new");
  await page.getByLabel("Trip name").fill("Lisbon together");
  await page.getByLabel("Destination").fill("Lisbon");
  await expect(page.getByRole("heading", { name: "Lisbon together" })).toBeVisible();
  await page.getByRole("button", { name: "Save trip" }).click();
  await expect(page.getByLabel(/password/i)).toHaveCount(0);
  await page.getByLabel("Email").fill("ana@example.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(
    "If that email can receive mail, we sent a sign-in link.",
  );

  await page.reload();
  await expect(page.getByLabel("Trip name")).toHaveValue("Lisbon together");
  expect(hydrationErrors).toEqual([]);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});

test("an occupied Guest preserves the exact additional-Trip intent before passwordless auth", async ({
  page,
}) => {
  let preserved:
    | {
        action: string;
        destination: string;
        draft: { destination?: string; name: string };
        kind: string;
      }
    | undefined;
  const authCallbacks: string[] = [];
  await page.route("**/v1/experience**", (route) =>
    route.fulfill({
      body: JSON.stringify({
        actor: { guestIdentityId: "guest-1", kind: "guest" },
        capabilities: [
          {
            id: "CREATE_TRIP",
            reason: "REGISTER_TO_CREATE_ANOTHER_TRIP",
            state: "REGISTRATION_REQUIRED",
          },
        ],
        destination: "/trips/trip-existing/itinerary",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "GUEST",
      }),
      contentType: "application/json",
    }),
  );
  await page.route("**/v1/me", (route) =>
    route.fulfill({ body: "{}", contentType: "application/json", status: 401 }),
  );
  await page.route("**/v1/auth/methods", (route) =>
    route.fulfill({
      body: JSON.stringify({ google: true, magicLink: true, password: false }),
      contentType: "application/json",
    }),
  );
  await page.route("**/v1/entry-intents/additional-trip", async (route) => {
    if (route.request().method() === "PUT") {
      preserved = route.request().postDataJSON();
    }
    if (!preserved) {
      await route.fulfill({ body: "{}", status: 404 });
      return;
    }
    await route.fulfill({
      body: JSON.stringify({
        ...preserved,
        expiresAt: "2026-08-25T12:00:00.000Z",
      }),
      contentType: "application/json",
      status: route.request().method() === "PUT" ? 201 : 200,
    });
  });
  await page.route("**/v1/auth/sign-in/social", async (route) => {
    authCallbacks.push((route.request().postDataJSON() as { callbackURL: string }).callbackURL);
    await route.fulfill({ body: "{}", contentType: "application/json" });
  });
  await page.route("**/v1/auth/magic-link", async (route) => {
    authCallbacks.push((route.request().postDataJSON() as { callbackURL: string }).callbackURL);
    await route.fulfill({
      body: JSON.stringify({ detail: "Check your email.", status: "accepted" }),
      contentType: "application/json",
    });
  });

  await page.goto("/trips/new");
  await page.getByLabel("Trip name").fill("Japan together");
  await page.getByLabel("Destination").fill("Osaka");
  await page.getByRole("button", { name: "Save trip" }).click();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  expect(preserved).toMatchObject({
    action: "CREATE_TRIP",
    destination: "/trips/new",
    draft: { destination: "Osaka", name: "Japan together" },
    kind: "plan-trip",
  });

  await page.getByRole("button", { name: "Continue with Google" }).click();
  await page.getByLabel("Email").fill("ana@example.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  expect(authCallbacks).toHaveLength(2);
  for (const callback of authCallbacks) {
    expect(callback).toContain("returnTo=%2Ftrips%2Fnew%3Fresume%3Dadditional-trip");
    expect(callback).not.toMatch(/Japan|Osaka|token|secret/i);
  }

  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.getByLabel("Trip name")).toHaveValue("Japan together");
  await expect(page.getByLabel("Destination")).toHaveValue("Osaka");
});

test("passwordless completion resumes the exact additional Trip after atomic upgrade", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "ambla.trip-draft.v1",
      JSON.stringify({ defaultCurrency: "USD", destination: "Osaka", name: "Japan together" }),
    );
  });
  await page.route("**/v1/me", (route) =>
    route.fulfill({
      body: JSON.stringify({ displayName: "Ana", id: "user-1" }),
      contentType: "application/json",
    }),
  );
  await page.route("**/v1/identity/upgrade", (route) =>
    route.fulfill({
      body: JSON.stringify({
        affectedTripIds: ["trip-existing"],
        continuation: {
          action: "CREATE_TRIP",
          destination: "/trips/trip-resumed/itinerary",
          tripId: "trip-resumed",
        },
        outcome: "upgraded",
        status: "registered",
      }),
      contentType: "application/json",
    }),
  );

  await page.goto("/login?returnTo=%2Ftrips%2Fnew%3Fresume%3Dadditional-trip");

  await expect(page).toHaveURL(/\/trips\/trip-resumed\/itinerary$/);
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("ambla.trip-draft.v1")))
    .toBeNull();
});

test("an expired product request preserves a safe destination in one recovery transition", async ({
  page,
}) => {
  await page.route("**/v1/experience**", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        actor: {
          kind: "user",
          user: {
            createdAt: "2026-08-23T12:00:00.000Z",
            displayName: "Ana",
            id: "user-1",
          },
        },
        capabilities: [],
        destination: "/home",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "REGISTERED",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/home", async (route) => {
    await route.fulfill({ body: JSON.stringify({ detail: "Sign in to continue." }), status: 401 });
  });
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });
  await page.route("**/v1/auth/methods", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ google: false, magicLink: true, password: false }),
      contentType: "application/json",
    });
  });

  await page.goto("/home?from=trip");

  await expect(page).toHaveURL(/\/login\?returnTo=%2Fhome%3Ffrom%3Dtrip$/);
});

test("a Registered User can sign out from the shared product root", async ({ page }) => {
  await page.route("**/v1/experience**", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        actor: {
          kind: "user",
          user: {
            createdAt: "2026-08-23T12:00:00.000Z",
            displayName: "Ana",
            id: "user-1",
          },
        },
        capabilities: [],
        destination: "/home",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "REGISTERED",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/home", async (route) => {
    await route.fulfill({ body: JSON.stringify({ context: "empty" }), contentType: "application/json" });
  });
  await page.route("**/v1/auth/sign-out", async (route) => {
    await route.fulfill({ body: JSON.stringify({ success: true }), contentType: "application/json" });
  });
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });

  await page.goto("/home");
  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page).toHaveURL("/");
});

test("a Guest signs out only this device and stale browser state is cleared", async ({ page }) => {
  let logoutCalls = 0;
  await page.addInitScript(() => {
    if (location.pathname === "/") return;
    sessionStorage.setItem("ambla.trip-draft.v1", JSON.stringify({ name: "Private draft" }));
    sessionStorage.setItem("ambla.was-offline", "1");
  });
  await page.route("**/v1/experience**", (route) =>
    route.fulfill({
      body: JSON.stringify({
        actor: { guestIdentityId: "guest-1", kind: "guest" },
        capabilities: [],
        destination: "/trips/trip-1",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "GUEST",
      }),
      contentType: "application/json",
    }),
  );
  await page.route("**/v1/home", (route) =>
    route.fulfill({ body: JSON.stringify({ context: "empty" }), contentType: "application/json" }),
  );
  await page.route("**/v1/identity/guest/sign-out", (route) => {
    logoutCalls += 1;
    return route.fulfill({ body: "", status: 204 });
  });

  await page.goto("/home");
  await page.getByRole("button", { name: "Sign out of this device" }).click();

  await expect(page).toHaveURL("/");
  expect(logoutCalls).toBe(1);
  await expect.poll(() => page.evaluate(() => sessionStorage.length)).toBe(0);
});

test("a Visitor persists the first Trip as Guest and reload sends the GuestSession", async ({
  page,
}) => {
  let reopenedWithGuestCookie = false;
  let onboardingCompleted = false;
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });
  await page.route("**/v1/auth/methods", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ google: false, magicLink: true, password: false }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/experience**", async (route) => {
    const guest = (await route.request().headerValue("cookie"))?.includes("ambla.guest_session");
    await route.fulfill({
      body: JSON.stringify({
        actor: guest ? { guestIdentityId: "guest-1", kind: "guest" } : { kind: "visitor" },
        capabilities: guest
          ? []
          : [{ id: "PERSIST_FIRST_TRIP", state: "AVAILABLE" }],
        destination: "/home",
        onboarding: {
          currentVersion: 1,
          required: Boolean(guest && !onboardingCompleted),
          requiredSteps: guest && !onboardingCompleted
            ? ["identity-continuity", "guest-trip-basics"]
            : [],
        },
        registration: guest ? "GUEST" : "VISITOR",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/guest/trips", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ id: "trip-guest-1" }),
      contentType: "application/json",
      headers: {
        "set-cookie": [
          "ambla.guest_session=guest-secret; Path=/; HttpOnly; SameSite=Lax",
          "ambla.guest_recovery=recovery-secret; Path=/; HttpOnly; SameSite=Lax",
        ].join("\n"),
      },
      status: 201,
    });
  });
  await page.route("**/v1/onboarding/complete", async (route) => {
    onboardingCompleted = true;
    await route.fulfill({
      body: JSON.stringify({
        completedAt: "2026-08-23T12:00:00.000Z",
        completedIntents: ["plan-trip"],
        completedVersion: 1,
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-guest-1", async (route) => {
    reopenedWithGuestCookie = Boolean(
      (await route.request().headerValue("cookie"))?.includes("ambla.guest_session=guest-secret"),
    );
    await route.fulfill({ body: JSON.stringify({ detail: "fixture" }), status: 503 });
  });

  await page.goto("/trips/new");
  await expect(page.getByText(/save it as a guest in this browser/i)).toBeVisible();
  await page.getByLabel("Trip name").fill("Lisbon together");
  await page.getByRole("button", { name: "Save trip" }).click();
  await page.getByLabel("Your name").fill("Mia");
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/\/trips\/trip-guest-1\/itinerary$/);
  await page.reload();
  await expect.poll(() => reopenedWithGuestCookie).toBe(true);
  await expect(page.getByRole("heading", { name: "This trip stays with this browser" })).toBeFocused();
  await page.getByRole("button", { name: "Continue to trip" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Guest recovery restores the session without showing the secret", async ({ page }) => {
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });
  await page.route("**/v1/experience**", async (route) => {
    const recovered = (await route.request().headerValue("cookie"))?.includes(
      "ambla.guest_session=session-2",
    );
    await route.fulfill({
      body: JSON.stringify({
        actor: recovered
          ? { guestIdentityId: "guest-1", kind: "guest" }
          : { kind: "visitor" },
        capabilities: recovered ? [] : [{ id: "PERSIST_FIRST_TRIP", state: "AVAILABLE" }],
        destination: "/home",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: recovered ? "GUEST" : "VISITOR",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/identity/guest/recover", async (route) => {
    await route.fulfill({
      body: "",
      headers: {
        "set-cookie":
          "ambla.guest_session=session-2; Path=/; HttpOnly; SameSite=Lax\nambla.guest_recovery=rotated; Path=/; HttpOnly; SameSite=Lax",
      },
      status: 204,
    });
  });
  await page.goto("/recover?returnTo=/trips/new");
  await expect(page).toHaveURL(/\/trips\/new/);
  await expect(page.getByText(/recovery-secret|rotated/i)).toHaveCount(0);
});

test("failed Guest recovery is generic and offers account creation", async ({ page }) => {
  await page.route("**/v1/identity/guest/recover", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        detail: "This recovery request could not be completed.",
      }),
      contentType: "application/json",
      status: 401,
    });
  });
  await page.goto("/recover?returnTo=/home");
  await expect(page.getByRole("alert")).toContainText(/couldn.t restore a guest session/i);
  await expect(page.getByRole("link", { name: "Sign in or create an account" })).toBeVisible();
  await expect(page.getByText(/guest-1|Mia/i)).toHaveCount(0);
});

test("Visitor cannot save as guest when first-Trip persist is off", async ({ page }) => {
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });
  await page.route("**/v1/auth/methods", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ google: true, magicLink: true, password: false }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/experience**", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        actor: { kind: "visitor" },
        capabilities: [{ id: "PERSIST_FIRST_TRIP", state: "REGISTRATION_REQUIRED" }],
        destination: "/home",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "VISITOR",
      }),
      contentType: "application/json",
    });
  });
  await page.goto("/trips/new");
  await expect(page.getByText(/guest save is not offered/i)).toBeVisible();
  await page.getByLabel("Trip name").fill("Lisbon together");
  await page.getByRole("button", { name: "Save trip" }).click();
  await expect(page.getByText(/sign in or create an account to save this trip/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue as guest" })).toHaveCount(0);
});
