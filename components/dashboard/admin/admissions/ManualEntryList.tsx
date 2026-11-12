// ============================================
// ManualEntryList Component
// Displays manual entries with edit/view links
// ============================================

"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Pencil, Eye, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ManualEntryListItem } from "@/app/(dashboard)/dashboard/admin/admissions/manual-entry/actions";

interface ManualEntryListProps {
  entries: ManualEntryListItem[];
}

const statusColors: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800",
  UNDER_REVIEW: "bg-blue-100 text-blue-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
  WAITLISTED: "bg-purple-100 text-purple-800",
  WITHDRAWN: "bg-gray-100 text-gray-800",
};

export function ManualEntryList({ entries }: ManualEntryListProps) {
  const [search, setSearch] = useState("");

  const filtered = entries.filter((e) => {
    const term = search.toLowerCase();
    return (
      e.fullName.toLowerCase().includes(term) ||
      e.cnic?.includes(term) ||
      e.contact?.includes(term)
    );
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Manual Entries ({entries.length})</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, CNIC, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            {entries.length === 0
              ? "No manual entries yet. Click 'New Entry' to create one."
              : "No entries match your search."}
          </div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>CNIC</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Applications</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-medium">{entry.fullName}</TableCell>
                    <TableCell className="font-mono text-sm">{entry.cnic || "—"}</TableCell>
                    <TableCell>{entry.contact || "—"}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {entry.applications.length === 0 ? (
                          <span className="text-muted-foreground text-sm">None</span>
                        ) : (
                          entry.applications.map((app) => (
                            <div key={app.id} className="flex items-center gap-2 text-sm">
                              <Badge variant="outline" className="text-xs">
                                P{app.preferenceOrder}
                              </Badge>
                              <span className="truncate max-w-[200px]">
                                {app.window.program} — {app.window.discipline}
                              </span>
                              <Badge className={statusColors[app.status] || "bg-gray-100 text-gray-800"}>
                                {app.status}
                              </Badge>
                            </div>
                          ))
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(entry.createdAt), "PP")}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" asChild title="Edit">
                          <Link href={`/dashboard/admin/admissions/manual-entry/${entry.id}/edit`}>
                            <Pencil className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button variant="ghost" size="icon" asChild title="View Applications">
                          <Link href={`/dashboard/admin/admissions/applications?studentId=${entry.id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
