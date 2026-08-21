/** @vitest-environment jsdom */

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { describe, expect, it } from "vitest";

import { PrivacyRightsView } from "./index.js";

describe("PrivacyRightsView", () => {
  it("exposes access, correction, export, and deletion without AI credits", async () => {
    const { container } = render(
      <PrivacyRightsView
        categories={[
          {
            id: "operational-logs",
            legalBasis: "LGPD Art. 7, IX — legitimate interest in security and reliability",
            purpose: "Correlate requests without tokens or precise location.",
            retention: "30 days by default",
            title: "Operational logs",
          },
        ]}
        displayName="Ana"
        onCorrect={() => undefined}
        onDelete={() => undefined}
        onExport={() => undefined}
        purgeDueAt="20 Sep 2026"
      />,
    );

    expect(screen.getByRole("heading", { name: "Your data, your rights" })).toBeVisible();
    expect(screen.getByLabelText("Display name")).toHaveValue("Ana");
    expect(screen.getByRole("button", { name: "Save name" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Export my data" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Delete my account" })).toBeVisible();
    expect(screen.getByText(/Primary data purge scheduled/)).toBeVisible();
    expect(screen.queryByText(/credit/i)).not.toBeInTheDocument();
    const results = await axe(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});
