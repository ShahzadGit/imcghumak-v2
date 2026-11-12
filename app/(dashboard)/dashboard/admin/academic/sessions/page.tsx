// ============================================
// T037: Sessions Management Page
// US1: Admin Manages Lookup Data
// ============================================

"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import { Plus, MoreHorizontal, AlertCircle } from "lucide-react";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  listSessions,
  toggleSessionActive,
  type SessionItem,
} from "./actions";
import { SessionForm } from "@/components/dashboard/admin/academic/SessionForm";

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<SessionItem | null>(null);

  const loadData = useCallback(() => {
    startTransition(async () => {
      const result = await listSessions();
      if (result.success) {
        setSessions(result.data);
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleActive = useCallback(
    (id: number, isActive: boolean) => {
      startTransition(async () => {
        const result = await toggleSessionActive({ id, isActive: !isActive });
        if (result.success) {
          loadData();
        } else {
          setError(result.error);
        }
      });
    },
    [loadData]
  );

  const handleEdit = useCallback((session: SessionItem) => {
    setEditingSession(session);
    setDialogOpen(true);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingSession(null);
    setDialogOpen(true);
  }, []);

  const handleDialogClose = useCallback(
    (success?: boolean) => {
      setDialogOpen(false);
      setEditingSession(null);
      if (success) loadData();
    },
    [loadData]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Academic Sessions</h2>
          <p className="text-muted-foreground">
            Manage academic sessions with start and end dates.
          </p>
        </div>
        <Button onClick={handleCreate} disabled={isPending}>
          <Plus className="mr-2 h-4 w-4" />
          Add Session
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Start Date</TableHead>
              <TableHead>End Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[70px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sessions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  No sessions found. Create your first academic session to get started.
                </TableCell>
              </TableRow>
            ) : (
              sessions.map((session) => (
                <TableRow key={session.id}>
                  <TableCell className="font-medium">{session.name}</TableCell>
                  <TableCell>{format(new Date(session.startDate), "MMM d, yyyy")}</TableCell>
                  <TableCell>{format(new Date(session.endDate), "MMM d, yyyy")}</TableCell>
                  <TableCell>
                    <Badge variant={session.isActive ? "default" : "secondary"}>
                      {session.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Open menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(session)}>
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleToggleActive(session.id, session.isActive)}
                          disabled={isPending}
                        >
                          {session.isActive ? "Deactivate" : "Activate"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <SessionForm
        open={dialogOpen}
        session={editingSession}
        onClose={handleDialogClose}
      />
    </div>
  );
}
