"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui";

export const PrintButton = () => (
  <Button onClick={() => window.print()}>
    <Printer size={18} aria-hidden="true" /> Print or save as PDF
  </Button>
);
