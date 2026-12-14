import axiosAPI from "@/services/axiosApi";
import { cleanParams } from "@/services/types/api";

/** What a dashboard is read for (App\Support\ReportScope): days or a picker's instants, and one shop or every one. */
export interface ScopeParams {
  from?: string;
  to?: string;
  shop_id?: string;
}

/** A headline figure and the same number of days just before. */
export interface Compared {
  value: number;
  previous: number;
}

/** The days a figure covers and the same number of days just before (the API's `period`). */
export interface Period {
  from: string;
  to: string;
  days: number;
  bucket: "day" | "week" | "month";
  previous: { from: string; to: string };
  shop_id: string | null;
}

export type AttentionKey = "waiting" | "refunds" | "failed_payouts" | "owing" | "my_debt" | "vendors" | "shops" | "category_requests" | "place_requests";

/** GET dashboard/overview (docs/dashboard.md). */
export interface Overview {
  period: Period;
  figures: {
    orders: Compared;
    ordered_value: Compared;
    average_order: Compared;
    handed_over: Compared;
    handed_over_value: Compared;
    stopped: Compared;
    commission: Compared;
  };
  trend: { key: string; label: string; from: string; to: string; orders: number; value: number }[];
  statuses: { status: string; orders: number }[];
  payment_methods: { method: string; orders: number; value: number }[];
  /** Null when the figures cover one shop. */
  top_shops: { id: string; name: string; orders: number; value: number }[] | null;
  top_products: { id: string; name: string; quantity: number; value: number }[];
  attention: { key: AttentionKey; count: number; amount: number | null; href: string }[];
}

export async function getOverview(params: ScopeParams) {
  const { data } = await axiosAPI.get<{ data: Overview }>("/v1/dashboard/overview", { params: cleanParams({ ...params }) });
  return data.data;
}
