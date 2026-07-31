"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, LogOut, Settings } from "lucide-react";
import Link from "next/link";

import { signOutAction } from "@/app/(auth)/actions";

type UserMenuProps = {
  name: string | null;
  email: string;
  workspaceName: string;
};

export function UserMenu({ name, email, workspaceName }: UserMenuProps) {
  const displayName = name ?? email;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="inline-flex h-9 items-center gap-2 rounded-control border border-border-subtle bg-surface px-2.5 text-[0.875rem] text-ink hover:bg-surface-sunken">
        <span
          aria-hidden="true"
          className="grid size-6 place-items-center rounded-full bg-action-soft text-[0.75rem] font-medium text-action"
        >
          {initials(displayName)}
        </span>
        <span className="hidden max-w-40 truncate sm:inline">{displayName}</span>
        <ChevronDown aria-hidden="true" className="size-4 text-ink-faint" />
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-56 rounded-card border border-border-subtle bg-surface p-1 shadow-lg"
        >
          <div className="px-3 py-2">
            <p className="truncate text-[0.875rem] font-medium text-ink">
              {displayName}
            </p>
            <p className="truncate text-[0.8125rem] text-ink-muted">{email}</p>
            <p className="mt-1 truncate text-[0.8125rem] text-ink-faint">
              {workspaceName}
            </p>
          </div>

          <DropdownMenu.Separator className="my-1 h-px bg-border-subtle" />

          <DropdownMenu.Item asChild>
            <Link
              href="/settings"
              className="flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-[0.875rem] text-ink outline-none data-highlighted:bg-surface-sunken"
            >
              <Settings aria-hidden="true" className="size-4 text-ink-faint" />
              Settings
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="my-1 h-px bg-border-subtle" />

          <DropdownMenu.Item asChild>
            <form action={signOutAction}>
              <button
                type="submit"
                className="flex w-full cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-left text-[0.875rem] text-ink outline-none data-highlighted:bg-surface-sunken"
              >
                <LogOut aria-hidden="true" className="size-4 text-ink-faint" />
                Sign out
              </button>
            </form>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function initials(value: string): string {
  const parts = value.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}
