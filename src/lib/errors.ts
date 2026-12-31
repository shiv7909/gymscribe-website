/**
 * Database functions raise codes such as "PHONE_ALREADY_EXISTS: ...".
 * Order matters where one code contains another.
 */
const messages: [code: string, message: string][] = [
  ["SUBSCRIPTION_EXPIRED", "Your GymScribe plan has ended. Renew it to make changes."],
  ["NO_GYM_PROFILE", "Set up your gym profile first."],
  ["PHONE_ALREADY_EXISTS", "Another member already uses this phone number."],
  ["INVALID_PHONE", "Enter a 10-digit mobile number."],
  ["NAME_AND_PHONE_REQUIRED", "Enter a name and a phone number."],
  ["INVALID_GENDER", "Choose Male, Female or Other."],
  ["INVALID_DOB", "Date of birth can't be in the future."],
  ["PLAN_NOT_FOUND", "That plan is no longer available. Choose another one."],
  ["DISCOUNT_EXCEEDS_PRICE", "The discount can't be more than the plan price."],
  ["PAYMENT_EXCEEDS_AMOUNT", "The amount paid can't be more than the total."],
  ["PAYMENT_EXCEEDS_BALANCE", "The amount can't be more than the balance due."],
  ["INVALID_PAYMENT_DATE", "The payment date can't be in the future."],
  ["INVALID_AMOUNT", "Enter an amount above zero."],
  ["TRAINING_NOT_FOUND", "This training plan was stopped or no longer exists."],
  ["TRAINING_MEMBER_LEFT", "This member has left the gym. Make them active first."],
  ["TRAINING_INVALID", "Check the plan name, start date, weeks and exercises."],
  ["TRAINING_EMPTY", "Fill in at least one training day."],
  ["TRAINING_RUNNING", "This member already has a training plan. Change that one, or stop it first."],
  ["TRAINING_DAY", "Only days of the plan that have already come can be marked."],
  ["PENDING_PAYMENT", "Collect the pending balance first."],
  ["ACTIVE_PLAN_RUNNING", "This member's plan is still running, so they can't be marked as left yet."],
  ["ALREADY_LEFT", "This member is already marked as left."],
  ["NOT_LEFT", "This member has already rejoined."],
  ["INVALID_LAST_DAY", "The last day must be after the plan ended, and not in the future."],
  ["ADDRESS_TAKEN", "Another gym has this address. Try adding your area, like irontemple-kondapur."],
  ["ADDRESS_INVALID", "Use 3 to 40 letters and numbers for your address."],
  ["START_BEFORE_PLAN_ENDS", "The new plan can't start before the days already paid for end. Choose a later start date."],
  ["PAID_MORE_THAN_PLAN", "They have already paid more than this total. Correct the payment first."],
  ["NOT_CURRENT_MEMBERSHIP", "Only the current membership can be corrected."],
  ["FIRST_MEMBERSHIP", "This is their first membership, so there is no renewal to undo."],
  ["PAYMENT_NOT_FOUND", "This payment no longer exists."],
  ["PLAN_REQUIRED", "Choose a plan to make this member active."],
  ["MEMBER_NOT_FOUND", "This member no longer exists."],
  ["SUBSCRIPTION_NOT_FOUND", "This membership no longer exists."],
  ["gym_membership_plans_gym_profile_id_plan_name_key", "You already have a plan with this name."],
  ["JWT", "Your session has ended. Sign in again."],
];

export function friendlyError(error: { message?: string } | null | undefined): string {
  const raw = error?.message ?? "";
  const known = messages.find(([code]) => raw.includes(code));
  if (known) return known[1];
  if (/fetch failed|network|timeout/i.test(raw)) {
    return "Couldn't reach the server. Check your connection and try again.";
  }
  return "Something went wrong and nothing was saved. Try again.";
}
