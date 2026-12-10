import type { Metadata } from "next";
import MyOrders from "./MyOrders";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="shop-heading text-2xl font-bold">My orders</h1>
      <MyOrders />
    </div>
  );
}
