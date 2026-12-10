import type { NavGroup } from "@/types/navigation";

/**
 * Sidebar navigation. Every `href` must exist in `lib/routeAccess.ts` under each role allowed
 * to reach it; `permission` is the second gate, applied in AppSidebar. Each Phase 1 module adds
 * its entries (shops, products, orders, payouts) to the groups below.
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
    // Reviewers: every vendor and shop (D31, D35).
    id: "marketplace",
    label: "Marketplace",
    items: [
      { id: "vendors", label: "Vendors", href: "/dashboard/vendors", iconName: "people", permission: "view vendors" },
      { id: "shops", label: "Shops", href: "/dashboard/shops", iconName: "shop", permission: "view vendors" },
      { id: "orders", label: "Orders", href: "/dashboard/orders", iconName: "orders", permission: "view orders" },
      { id: "delivery-areas", label: "Delivery areas", href: "/dashboard/delivery-areas", iconName: "delivery", permission: "manage delivery areas" },
    ],
  },
  {
    // Kheengz's money (D41; docs/payments.md): balances and debts, payments, payouts, refunds owed to buyers.
    id: "money",
    label: "Money",
    items: [
      { id: "money", label: "Overview", href: "/dashboard/money", iconName: "wallet", permission: "view payments" },
      { id: "payments", label: "Payments", href: "/dashboard/payments", iconName: "payments", permission: "view payments" },
      { id: "payouts", label: "Payouts", href: "/dashboard/payouts", iconName: "ledger", permission: "view payments" },
      { id: "refunds", label: "Refunds", href: "/dashboard/refunds", iconName: "counter", permission: "view payments" },
    ],
  },
  {
    // The marketplace's own lists, kept by the Admin (D32).
    id: "catalogue",
    label: "Catalogue",
    items: [
      { id: "categories", label: "Categories", href: "/dashboard/catalogue/categories", iconName: "category", permission: "manage catalogue" },
      { id: "attributes", label: "Attributes", href: "/dashboard/catalogue/attributes", iconName: "products", permission: "manage catalogue" },
      { id: "units", label: "Units", href: "/dashboard/catalogue/units", iconName: "ledger", permission: "manage catalogue" },
      { id: "category-requests", label: "Category requests", href: "/dashboard/catalogue/requests", iconName: "bell", permission: "manage catalogue" },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    items: [
      { id: "users", label: "Users", href: "/dashboard/users", iconName: "people", permission: "view users" },
      {
        id: "settings",
        label: "Settings",
        iconName: "settings",
        children: [
          { id: "roles", label: "Roles & permissions", href: "/dashboard/roles", iconName: "shield", permission: "manage roles" },
          { id: "queues", label: "Queues", href: "/dashboard/queues", iconName: "queue", permission: "view queue" },
          { id: "audit-trail", label: "Audit trail", href: "/dashboard/audit-trail", iconName: "history", permission: "view activity logs" },
          { id: "platform-settings", label: "Platform settings", href: "/dashboard/platform-settings", iconName: "wallet", permission: "manage settings" },
        ],
      },
    ],
  },
];
