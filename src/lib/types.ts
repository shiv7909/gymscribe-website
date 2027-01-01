import type { Database, Tables } from "./database.types";

type Fn = Database["public"]["Functions"];

export type GymProfile = Tables<"gym_profiles">;
export type Plan = Tables<"gym_membership_plans">;
export type GymStatus = Fn["get_my_gym_status"]["Returns"][number];
export type AppPlan = Fn["get_app_plans"]["Returns"][number];
export type DashboardSummary = Fn["get_dashboard_summary"]["Returns"][number];

/** The generator marks function results as never null; these columns can be. */
type Nullable<T, K extends keyof T> = Omit<T, K> & { [P in K]: T[P] | null };

export type MemberRow = Nullable<
  Fn["get_members_list"]["Returns"][number],
  "gender" | "profile_url" | "plan_name" | "start_date" | "expiry_date" | "days_remaining"
>;
export type ExpiringRow = Fn["get_members_expiring_between"]["Returns"][number];
export type PendingRow = Fn["get_members_with_pending_payments"]["Returns"][number];

export type MembershipStatus = "Active" | "Expired" | "Inactive";

/** Shape of the JSON returned by get_member_details. */
export type MemberDetails = {
  member: Omit<Tables<"members">, "status"> & { status: MembershipStatus };
  summary: {
    total_billed: number;
    total_paid: number;
    total_due: number;
    payments_count: number;
  };
  subscriptions: MemberSubscription[];
  payments: MemberPayment[];
  actions: {
    membership_status: MembershipStatus;
    days_remaining: number | null;
    is_overdue: boolean;
    overdue_days: number | null;
    has_pending: boolean;
    pending_amount: number;
    pending_subscriptions: PendingSubscription[];
    primary_action: "PAY_PENDING" | "ACTIVATE" | "RENEW" | "NONE";
    can_renew: boolean;
    can_activate: boolean;
    can_make_inactive: boolean;
  };
};

export type MemberSubscription = {
  id: string;
  plan_name: string;
  start_date: string;
  expiry_date: string;
  total_amount: number;
  discount_amount: number | null;
  final_amount: number;
  amount_paid: number;
  pending_amount: number;
  payment_status: string | null;
  is_active: boolean | null;
} & Pick<Tables<"member_subscriptions">, "kind" | "concession_amount" | "concession_date" | "gym_plan_id">;

export type MemberPayment = {
  id: string;
  subscription_id: string;
  amount_paid: number;
  payment_date: string;
};

export type PendingSubscription = {
  subscription_id: string;
  plan_name: string;
  total_amount: number;
  amount_paid: number;
  pending_amount: number;
  expiry_date: string;
};

export const ENQUIRY_STATUS = { new: "New", called: "Called", joined: "Joined", closed: "Not joining" } as const;
export type EnquiryStatus = keyof typeof ENQUIRY_STATUS;
export type Enquiry = Omit<Tables<"website_enquiries">, "gym_profile_id" | "status"> & { status: EnquiryStatus };

/** What every form action returns to its form. */
export type ActionResult = {
  error?: string;
  /** Short message shown once the change is saved. */
  notice?: string;
  /** Where to go next. */
  href?: string;
};
export type FormAction = (form: FormData) => Promise<ActionResult>;
