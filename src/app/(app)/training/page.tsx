import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { TrainingView } from "./view";

export const metadata: Metadata = { title: "Personal training" };

export default function Page() {
  return <Suspense fallback={<Loading />}><TrainingView /></Suspense>;
}
