// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  Button,
  Dialog,
  FormField,
  IconButton,
  Link,
  Menu,
  Popover,
  Sheet,
  StatusLabel,
  Tabs,
  TextField,
} from "./index.js";

async function expectNoAccessibilityViolations(container: HTMLElement): Promise<void> {
  const results = await axe(container, {
    rules: { "color-contrast": { enabled: false } },
  });
  expect(results.violations).toEqual([]);
}

afterEach(cleanup);

describe("interactive primitive contracts", () => {
  it("exposes button, icon button, link, field and status semantics", async () => {
    const onPress = vi.fn();
    const { container } = render(
      <>
        <Button isPending onPress={onPress}>
          Save trip
        </Button>
        <IconButton aria-label="Close preview">×</IconButton>
        <Link href="/trips">View trips</Link>
        <FormField
          description="Visible to your travel companions"
          error="Choose a nickname"
          htmlFor="nickname"
          label="Nickname"
          isRequired
        >
          <input id="nickname" />
        </FormField>
        <TextField errorMessage="Enter a valid email" isInvalid label="Email" type="email" />
        <StatusLabel tone="warning">Needs review</StatusLabel>
      </>,
    );

    expect(screen.getByRole("button", { name: "Save trip" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("button", { name: "Save trip" })).toHaveAttribute("data-pending");
    expect(screen.getByRole("button", { name: "Close preview" })).toBeEnabled();
    expect(screen.getByRole("link", { name: "View trips" })).toHaveAttribute("href", "/trips");
    expect(screen.getByRole("textbox", { name: "Nickname" })).toBeRequired();
    expect(screen.getByRole("textbox", { name: "Nickname" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("textbox", { name: "Nickname" })).toHaveAccessibleDescription(
      "Visible to your travel companions Choose a nickname",
    );
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Enter a valid email")).toBeVisible();
    expect(screen.getByText("Needs review")).toBeVisible();
    expect(onPress).not.toHaveBeenCalled();
    await expectNoAccessibilityViolations(container);
  });

  it.each([
    ["dialog", Dialog],
    ["sheet", Sheet],
  ] as const)("opens and closes the %s with focus restored", async (_name, Overlay) => {
    const user = userEvent.setup();
    const { container } = render(
      <Overlay title="Trip details" trigger={<Button>Open details</Button>}>
        <p>Private trip information</p>
      </Overlay>,
    );
    const trigger = screen.getByRole("button", { name: "Open details" });

    await user.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Trip details" });
    expect(dialog).toBeVisible();
    expect(dialog).toHaveFocus();
    await expectNoAccessibilityViolations(container);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Trip details" })).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("moves tabs with the keyboard and exposes selection state", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Tabs
        aria-label="Trip sections"
        defaultSelectedKey="overview"
        items={[
          { content: "Overview content", id: "overview", label: "Overview" },
          { content: "Bookings content", id: "bookings", label: "Bookings" },
        ]}
      />,
    );

    const overview = screen.getByRole("tab", { name: "Overview" });
    overview.focus();
    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("tab", { name: "Bookings" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Bookings" })).toBeVisible();
    await expectNoAccessibilityViolations(container);
  });

  it("opens menus and popovers from the keyboard with accessible names", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const { container } = render(
      <>
        <Menu
          aria-label="Trip actions"
          items={[{ id: "archive", label: "Archive trip" }]}
          onAction={onAction}
          trigger={<Button>More actions</Button>}
        />
        <Popover title="Sharing" trigger={<Button>Open sharing</Button>}>
          <p>Only invited travelers can access this trip.</p>
        </Popover>
      </>,
    );

    screen.getByRole("button", { name: "More actions" }).focus();
    await user.keyboard("{Enter}");
    await user.keyboard("{Enter}");
    expect(onAction.mock.calls[0]?.[0]).toBe("archive");

    screen.getByRole("button", { name: "Open sharing" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog", { name: "Sharing" })).toBeVisible();
    await expectNoAccessibilityViolations(container);
  });
});
