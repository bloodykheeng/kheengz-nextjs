import type { NavGroup } from "@/types/navigation";

/**
 * Sidebar navigation. Every `href` must exist in `lib/routeAccess.ts` under each role allowed
 * to reach it; `permission` is the second gate, applied in AppSidebar.
 *
 * Few headings, related pages folded under one parent (Letshego's and NICE's sidebars): folded,
 * the whole menu fits a laptop screen without scrolling (the user, 10 Dec 2026). What people open
 * every day stands alone (Vendors, Shops, Orders, Users); what they open now and then folds (Money,
 * Catalogue, Setup, System). A parent with `children` opens itself on one of its pages (SidebarItem),
 * never repeats its heading's word, and disappears with the last child the reader may open. Children
 * show a dot, not an icon, so they carry none. docs/dashboard-patterns.md §24.
 */
export const menuGroups: NavGroup[] = [
  {
    id: "main",
    items: [{ id: "dashboard", label: "Dashboard", href: "/dashboard", iconName: "dashboard", exact: true }],
  },
  {
    // A vendor's people: their business and the shops they run.
    id: "selling",
    label: "Selling",
    items: [
      { id: "my-business", label: "My business", href: "/dashboard/vendor", iconName: "shop", permission: "run shops" },
      { id: "my-shops", label: "My shops", href: "/dashboard/shops", iconName: "shop", permission: "run shops", hideWithPermission: "view vendors" },
      { id: "my-orders", label: "Orders", href: "/dashboard/orders", iconName: "orders", permission: "run shops", hideWithPermission: "view orders" },
      { id: "riders", label: "Riders", href: "/dashboard/riders", iconName: "delivery", permission: "run shops", hideWithPermission: "view orders" },
    ],
  },
  {
    // Reviewers: every vendor and shop (D31, D35), their orders, and Kheengz's money (D41; docs/payments.md).
    id: "marketplace",
    label: "Marketplace",
    items: [
      { id: "vendors", label: "Vendors", href: "/dashboard/vendors", iconName: "vendors", permission: "view vendors" },
      { id: "shops", label: "Shops", href: "/dashboard/shops", iconName: "shop", permission: "view vendors" },
      { id: "orders", label: "Orders", href: "/dashboard/orders", iconName: "orders", permission: "view orders" },
      {
        // Balances and debts first, then the money in, out to the shops, and back to buyers.
        id: "money",
        label: "Money",
        iconName: "wallet",
        children: [
          { id: "money-overview", label: "Overview", href: "/dashboard/money", permission: "view payments" },
          { id: "payments", label: "Payments", href: "/dashboard/payments", permission: "view payments" },
          { id: "payouts", label: "Payouts", href: "/dashboard/payouts", permission: "view payments" },
          { id: "refunds", label: "Refunds", href: "/dashboard/refunds", permission: "view payments" },
        ],
      },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    items: [
      { id: "users", label: "Users", href: "/dashboard/users", iconName: "people", permission: "view users" },
      {
        // The marketplace's own lists, kept by the Admin (D32); the requests that wait on them first.
        id: "catalogue",
        label: "Catalogue",
        iconName: "category",
        children: [
          { id: "category-requests", label: "Category requests", href: "/dashboard/catalogue/requests", permission: "manage catalogue" },
          { id: "categories", label: "Categories", href: "/dashboard/catalogue/categories", permission: "manage catalogue" },
          { id: "attributes", label: "Attributes", href: "/dashboard/catalogue/attributes", permission: "manage catalogue" },
          { id: "units", label: "Units", href: "/dashboard/catalogue/units", permission: "manage catalogue" },
        ],
      },
      {
        // What the marketplace runs on: where it delivers, its fees and ways to pay.
        id: "setup",
        label: "Setup",
        iconName: "tune",
        children: [
          { id: "place-requests", label: "Place requests", href: "/dashboard/delivery-areas/requests", permission: "manage delivery areas" },
          { id: "delivery-areas", label: "Delivery areas", href: "/dashboard/delivery-areas", permission: "manage delivery areas" },
          { id: "platform-settings", label: "Platform settings", href: "/dashboard/platform-settings", permission: "manage settings" },
        ],
      },
      {
        // What keeps the system running, opened far less often than the entries above.
        id: "system",
        label: "System",
        iconName: "settings",
        children: [
          { id: "roles", label: "Roles & permissions", href: "/dashboard/roles", permission: "manage roles" },
          { id: "audit-trail", label: "Audit trail", href: "/dashboard/audit-trail", permission: "view activity logs" },
          { id: "queues", label: "Queues", href: "/dashboard/queues", permission: "view queue" },
        ],
      },
    ],
  },
];
