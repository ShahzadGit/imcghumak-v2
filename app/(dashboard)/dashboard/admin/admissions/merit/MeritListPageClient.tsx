// ============================================
// T080: MeritListPageClient — Client-side window selector + merit list
// ============================================

"use client";

import { useState, useTransition, useCallback } from "react";
import { ListOrdered } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

import { MeritList } from "@/components/dashboard/admin/admissions/MeritList";
import {
  generateMeritList,
  type ClosedWindowOption,
  type MeritListResult,
} from "./actions";

interface MeritListPageClientProps {
  closedWindows: ClosedWindowOption[];
}

export function MeritListPageClient({
  closedWindows,
}: MeritListPageClientProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedWindowId, setSelectedWindowId] = useState<number | null>(null);
  const [meritData, setMeritData] = useState<MeritListResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMeritList = useCallback(
    (windowId: number) => {
      setError(null);
      startTransition(async () => {
        const result = await generateMeritList({ windowId });
        if (result.success) {
          setMeritData(result.data);
        } else {
          setError(result.error);
          setMeritData(null);
        }
      });
    },
    []
  );

  function handleWindowChange(value: string) {
    const wId = parseInt(value, 10);
    setSelectedWindowId(wId);
    loadMeritList(wId);
  }

  function handleRefresh() {
    if (selectedWindowId !== null) {
      loadMeritList(selectedWindowId);
    }
  }

  if (closedWindows.length === 0) {
    return (
      <Alert>
        <AlertDescription>
          No closed admission windows found. Merit lists can only be generated
          for windows with status &quot;CLOSED&quot;.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Window Selector */}
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5 min-w-[300px]">
          <label
            htmlFor="window-select"
            className="text-sm font-medium leading-none"
          >
            Admission Window
          </label>
          <Select
            value={selectedWindowId?.toString() ?? ""}
            onValueChange={handleWindowChange}
          >
            <SelectTrigger id="window-select">
              <SelectValue placeholder="Select a closed window..." />
            </SelectTrigger>
            <SelectContent>
              {closedWindows.map((w) => (
                <SelectItem key={w.id} value={w.id.toString()}>
                  {w.label}
                  {w.maxSeats !== null && ` (${w.maxSeats} seats)`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedWindowId !== null && (
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={isPending}
            className="gap-2"
          >
            <ListOrdered className="h-4 w-4" />
            {isPending ? "Loading..." : "Refresh"}
          </Button>
        )}
      </div>

      {/* Error */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Loading */}
      {isPending && !meritData && (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          Generating merit list...
        </div>
      )}

      {/* Merit List */}
      {meritData && <MeritList data={meritData} onRefresh={handleRefresh} />}
    </div>
  );
}
