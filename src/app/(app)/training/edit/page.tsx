import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { EditTrainingView } from "./view";

export const metadata: Metadata = { title: "Training plan" };

export default function Page() {
  return <Suspense fallback={<Loading />}><EditTrainingView /></Suspense>;
}
