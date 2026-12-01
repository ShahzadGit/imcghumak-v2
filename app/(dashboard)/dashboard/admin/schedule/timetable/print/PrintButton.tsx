"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** The browser's print dialog is the export path (print or save as PDF, SC-008). */
export function PrintButton() {
  return (
    <Button type="button" onClick={() => window.print()} className="print:hidden">
      <Printer className="mr-1 size-4" aria-hidden="true" />
      Print or save as PDF
    </Button>
  );
}
