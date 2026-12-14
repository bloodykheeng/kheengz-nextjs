"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { canAccessRoute } from "@/lib/routeAccess";
import type { Permission } from "@/lib/permissions";
import { PageHeader } from "@/components/dashboard/ui";
import Overview from "@/components/dashboard/insights/Overview";
import { useTimeGreeting } from "@/hooks/useTimeGreeting";

interface Shortcut {
  href: string;
  label: string;
  body: string;
  icon: string;
  permission: Permission;
}

// Only pages that exist: each Phase 1 module adds its own (orders, products, payouts) and the
// figures for this page (sales today, orders waiting, money paid out).
// In the sidebar's order (lib/menuItems.ts). The reviewer's card comes before the vendor's for the same page, so
// an Admin, who also holds "run shops", sees "Shops", not "My shops" (the first card per page wins below).
const SHORTCUTS: Shortcut[] = [
  { href: "/dashboard/vendors", label: "Vendors", body: "Check applications and papers, approve or suspend.", icon: "pi-id-card", permission: "view vendors" },
  { href: "/dashboard/shops", label: "Shops", body: "Review shops waiting to open.", icon: "pi-shop", permission: "view vendors" },
  { href: "/dashboard/orders", label: "Orders", body: "Every shop's orders, and the ones waiting too long.", icon: "pi-shopping-bag", permission: "view orders" },
  { href: "/dashboard/money", label: "Money", body: "What shops are owed or owe, refunds and failed payouts.", icon: "pi-wallet", permission: "view payments" },
  { href: "/dashboard/users", label: "Users", body: "Add Admins, Staff and vendors, and turn accounts on or off.", icon: "pi-users", permission: "view users" },
  { href: "/dashboard/catalogue/requests", label: "Category requests", body: "Shops asking for a category the tree lacks.", icon: "pi-inbox", permission: "manage catalogue" },
  { href: "/dashboard/catalogue/categories", label: "Categories", body: "The marketplace's tree and what buyers filter by.", icon: "pi-sitemap", permission: "manage catalogue" },
  { href: "/dashboard/delivery-areas", label: "Delivery areas", body: "The places shops deliver to, from country down to village.", icon: "pi-map-marker", permission: "manage delivery areas" },
  { href: "/dashboard/platform-settings", label: "Platform settings", body: "Commission, fees, debt limits, ways to pay.", icon: "pi-sliders-h", permission: "manage settings" },
  { href: "/dashboard/roles", label: "Roles & permissions", body: "Choose what each role may see and do.", icon: "pi-shield", permission: "manage roles" },
  { href: "/dashboard/audit-trail", label: "Audit trail", body: "Who changed what, when, and from where.", icon: "pi-history", permission: "view activity logs" },
  { href: "/dashboard/queues", label: "Queues", body: "Emails, SMS and other work waiting or failed.", icon: "pi-list", permission: "view queue" },
  { href: "/dashboard/vendor", label: "My business", body: "Your papers, where you are paid, your people.", icon: "pi-briefcase", permission: "run shops" },
  { href: "/dashboard/shops", label: "My shops", body: "Open shops and send each for review.", icon: "pi-shop", permission: "run shops" },
  { href: "/dashboard/orders", label: "Orders", body: "Confirm, pack and send out what buyers ordered.", icon: "pi-shopping-bag", permission: "run shops" },
  { href: "/dashboard/riders", label: "Riders", body: "The boda riders who take your orders out.", icon: "pi-truck", permission: "run shops" },
];

/** Greets the person, links to what their role can open, and holds the place for the shop's figures. */
export default function DashboardHome() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const greeting = useTimeGreeting();
  // One card per page: a reviewer who also runs shops sees "Shops" once.
  const shortcuts = SHORTCUTS.filter((s) => can(s.permission) && canAccessRoute(user?.role, s.href))
    .filter((s, i, all) => all.findIndex((o) => o.href === s.href) === i);

  return (
    <div className="space-y-6">
      <PageHeader title={`${greeting}, ${user?.name?.split(" ")[0] ?? "there"}`} subtitle="Everything you look after, in one place." />

      {/* The figures, for those who see orders: every shop for Kheengz, theirs for a vendor's people (docs/dashboard.md). */}
      {(can("view orders") || can("run shops")) && (
        // It reads its period and shop from the address: in its own boundary, so the page's shell is prerendered.
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-(--border-color)" aria-busy="true" />}>
          <Overview />
        </Suspense>
      )}

      {shortcuts.length > 0 && <h2 className="m-0 text-lg font-semibold text-(--text-primary)">Go to</h2>}
      {shortcuts.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {shortcuts.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="group flex min-h-11 flex-col gap-2 rounded-2xl border border-(--border-color) bg-(--bg-card) p-5 shadow-(--shadow-sm) transition-colors hover:border-(--brand-mid)"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-(--brand-light) text-(--brand-ink)">
                <span className={`pi ${s.icon}`} aria-hidden />
              </span>
              <span className="font-semibold text-(--text-primary) group-hover:text-(--brand-ink)">{s.label}</span>
              <span className="text-sm text-(--text-muted)">{s.body}</span>
            </Link>
          ))}
        </div>
      )}

    </div>
  );
}
