"use client";

import { FocusShell, Link, Stack } from "@ambla/ui";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { recoverGuestIdentity, sanitizeReturnTo } from "../../../lib/auth";
import { AuthPanel } from "../components/auth-panel";

function RecoverPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"));
  const [state, setState] = useState<"trying" | "failed">("trying");

  useEffect(() => {
    void recoverGuestIdentity().then((ok) => {
      if (ok) {
        router.replace(returnTo);
        return;
      }
      setState("failed");
    });
  }, [returnTo, router]);

  return (
    <FocusShell title="Restore this browser">
      <Stack gap={4}>
        {state === "trying" ? (
          <p role="status">Checking whether this browser can continue as a guest.</p>
        ) : (
          <>
            <p role="alert">
              We couldn&apos;t restore a guest session from this browser. Nickname or trip details
              cannot prove access. Create an account to keep planning.
            </p>
            <AuthPanel returnTo={returnTo} />
            <p>
              <Link href="/login">Sign in or create an account</Link>
              {" · "}
              <Link href="/">Back to ambla</Link>
            </p>
          </>
        )}
      </Stack>
    </FocusShell>
  );
}

export default function RecoverRoute() {
  return (
    <Suspense fallback={null}>
      <RecoverPage />
    </Suspense>
  );
}
