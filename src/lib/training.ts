import { addDays } from "@/lib/format";

/** What to do in one exercise. The amount is free text: "4 × 10", "20 min". */
export type Move = { name: string; amount: string };
/** A day with no title is a rest day. */
export type Day = { title: string; moves: Move[] };

export type TrainingPlan = {
  id: string;
  member_id: string;
  member: { name: string; status: string };
  name: string;
  trainer: string | null;
  session_time: string | null;
  start_date: string;
  weeks: number;
  /** The Sunday of the last week. */
  end_date: string;
  /** Seven days, Monday first. */
  week: Day[];
  /** Weeks that differ from `week`, by number. */
  changes: Record<string, Day[]>;
  stopped_at: string | null;
  /** By date: true for done, false for missed. */
  marks: Record<string, boolean>;
};

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const REST: Day = { title: "", moves: [] };
export const isRest = (day: Day) => !day.title;

const DAY = 86_400_000;
/** 0 for Monday to 6 for Sunday. */
export const dayIndex = (date: string) => (new Date(date).getUTCDay() + 6) % 7;
export const mondayOf = (date: string) => addDays(date, -dayIndex(date));
/** The same as the database works out: the Sunday of the last week. */
export const endOf = (start: string, weeks: number) => addDays(mondayOf(start), weeks * 7 - 1);

export const isRunning = (plan: TrainingPlan, today: string) =>
  !plan.stopped_at && plan.end_date >= today && plan.member.status !== "Inactive";

/** Which week of the plan a date is in, kept between the first and the last. */
export const weekNumber = (plan: TrainingPlan, date: string) =>
  Math.min(plan.weeks, Math.max(1, Math.floor((Date.parse(date) - Date.parse(mondayOf(plan.start_date))) / DAY / 7) + 1));

export const weekDays = (plan: TrainingPlan, number: number) => plan.changes[number] ?? plan.week;

export type Session = Day & {
  date: string;
  /** "open" is a day that has come and is not marked yet. */
  state: "done" | "missed" | "open" | "coming" | "rest";
};

/** The seven days of a week with what happened on each. Days before the plan starts count as rest. */
export function sessions(plan: TrainingPlan, number: number, today: string): Session[] {
  const monday = addDays(mondayOf(plan.start_date), (number - 1) * 7);
  return weekDays(plan, number).map((day, i) => {
    const date = addDays(monday, i);
    if (date < plan.start_date) return { ...REST, date, state: "rest" };
    const mark = plan.marks[date];
    const state = mark === true ? "done" : mark === false ? "missed" : isRest(day) ? "rest" : date > today ? "coming" : "open";
    return { ...day, date, state };
  });
}

/** What the member does on a date, or undefined for a rest day or a day outside the plan. */
export function sessionOn(plan: TrainingPlan, date: string, today: string) {
  if (date < plan.start_date || date > plan.end_date) return undefined;
  const found = sessions(plan, weekNumber(plan, date), today)[dayIndex(date)];
  return found.state === "rest" ? undefined : found;
}

export function tally(list: Session[]) {
  const count = (state: Session["state"]) => list.filter((s) => s.state === state).length;
  return { done: count("done"), missed: count("missed"), open: count("open"), total: list.length - count("rest") };
}
export const allSessions = (plan: TrainingPlan, today: string) =>
  Array.from({ length: plan.weeks }, (_, i) => sessions(plan, i + 1, today)).flat();

/** "06:30:00" to "6:30 am". */
export function formatTime(value: string | null) {
  if (!value) return "";
  const [hour, minute] = value.split(":");
  return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? "am" : "pm"}`;
}

/** Tidies what was typed: blank exercises go, "4x10" reads "4 × 10", and a day with exercises gets a title. */
export const tidyWeek = (week: Day[]): Day[] => week.map((day) => {
  const moves = day.moves
    .map(({ name, amount }) => ({ name: name.trim(), amount: amount.trim().replace(/(\d)\s*[x*×]\s*(?=\d)/gi, "$1 × ") }))
    .filter((move) => move.name);
  return { title: day.title.trim() || (moves.length ? "Workout" : ""), moves };
});

/** The week a form sent, or null when it isn't seven days. The database checks the rest. */
export function readWeek(json: string): Day[] | null {
  try {
    const week = JSON.parse(json);
    const ok = Array.isArray(week) && week.length === 7 && week.every((day) =>
      typeof day?.title === "string" && Array.isArray(day.moves) &&
      day.moves.every((move: Move) => typeof move?.name === "string" && typeof move.amount === "string"));
    return ok ? tidyWeek(week.map((day: Day) => ({ title: day.title, moves: day.moves.map(({ name, amount }) => ({ name, amount })) }))) : null;
  } catch {
    return null;
  }
}

const day = (title: string, ...moves: [name: string, amount: string][]): Day => ({ title, moves: moves.map(([name, amount]) => ({ name, amount })) });

/** Ready plans to start from. The owner changes them to fit the member. */
export const READY: { id: string; name: string; note: string; week: Day[] }[] = [
  {
    id: "beginner", name: "Beginner", note: "3 days a week",
    week: [
      day("Full body", ["Treadmill walk", "10 min"], ["Bodyweight squat", "3 × 12"], ["Machine chest press", "3 × 12"], ["Lat pulldown", "3 × 12"], ["Plank", "3 × 20 sec"]),
      REST,
      day("Full body", ["Cycling", "10 min"], ["Leg press", "3 × 12"], ["Dumbbell shoulder press", "3 × 10"], ["Seated row", "3 × 12"], ["Crunches", "3 × 15"]),
      REST,
      day("Full body", ["Treadmill walk", "10 min"], ["Lunges", "3 × 10"], ["Push-ups", "3 × 8"], ["Dumbbell curl", "3 × 12"], ["Triceps pushdown", "3 × 12"]),
      REST, REST,
    ],
  },
  {
    id: "weight-loss", name: "Weight loss", note: "5 days a week",
    week: [
      day("Cardio and legs", ["Treadmill", "20 min"], ["Bodyweight squat", "3 × 15"], ["Lunges", "3 × 12"], ["Plank", "3 × 30 sec"]),
      day("Upper body", ["Cycling", "15 min"], ["Machine chest press", "3 × 15"], ["Lat pulldown", "3 × 15"], ["Shoulder press", "3 × 12"]),
      day("Cardio", ["Treadmill", "30 min"], ["Cross trainer", "10 min"], ["Crunches", "3 × 20"]),
      day("Full body", ["Cycling", "15 min"], ["Leg press", "3 × 15"], ["Seated row", "3 × 15"], ["Push-ups", "3 × 10"]),
      day("Cardio and stomach", ["Treadmill", "25 min"], ["Mountain climbers", "3 × 20"], ["Leg raise", "3 × 12"], ["Plank", "3 × 30 sec"]),
      REST, REST,
    ],
  },
  {
    id: "muscle-gain", name: "Muscle gain", note: "6 days a week",
    week: [
      day("Chest", ["Bench press", "4 × 10"], ["Incline dumbbell press", "3 × 10"], ["Cable fly", "3 × 12"], ["Push-ups", "3 × 15"]),
      day("Back", ["Lat pulldown", "4 × 10"], ["Barbell row", "4 × 10"], ["Seated row", "3 × 12"], ["Back extension", "3 × 15"]),
      day("Legs", ["Squat", "4 × 10"], ["Leg press", "4 × 12"], ["Leg curl", "3 × 12"], ["Calf raise", "4 × 15"]),
      day("Shoulders", ["Shoulder press", "4 × 10"], ["Side raise", "3 × 12"], ["Rear fly", "3 × 12"], ["Shrugs", "3 × 15"]),
      day("Arms", ["Barbell curl", "4 × 10"], ["Triceps pushdown", "4 × 12"], ["Hammer curl", "3 × 12"], ["Dips", "3 × 10"]),
      day("Cardio and stomach", ["Treadmill", "20 min"], ["Crunches", "3 × 20"], ["Leg raise", "3 × 15"], ["Plank", "3 × 45 sec"]),
      REST,
    ],
  },
];

/** Suggested while typing an exercise. */
export const MOVES = [...new Set([...READY.flatMap((plan) => plan.week.flatMap((d) => d.moves.map((m) => m.name))), "Deadlift", "Pull-ups", "Skipping", "Rowing machine", "Hip thrust", "Leg extension", "Chest dips", "Face pull", "Stretching"])].sort();
