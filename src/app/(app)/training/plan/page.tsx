import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { TrainingPlanView } from "./view";

export const metadata: Metadata = { title: "Training plan" };

export default function Page() {
  return <Suspense fallback={<Loading />}><TrainingPlanView /></Suspense>;
}
