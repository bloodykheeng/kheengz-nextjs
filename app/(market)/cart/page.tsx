import type { Metadata } from "next";
import CartPage from "./CartPage";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

/** The cart lives in the browser (D33); the page is a shell that reads it there. */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="shop-heading text-2xl font-bold">Your cart</h1>
      <CartPage />
    </div>
  );
}
