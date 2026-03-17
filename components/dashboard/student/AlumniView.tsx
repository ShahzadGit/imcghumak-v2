// ============================================
// T140: AlumniView Component
// Displays alumni/graduated student view
// ============================================

import {
  GraduationCap,
  Calendar,
  FileText,
  Award,
  BookOpen,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface AlumniViewProps {
  graduationDate: Date | null;
  studentClass: string | null;
  rollNumber: string | null;
  session: string | null;
  studentName: string;
}

export function AlumniView({
  graduationDate,
  studentClass,
  rollNumber,
  session,
  studentName,
}: AlumniViewProps) {
  return (
    <div className="space-y-6">
      {/* Graduation Banner */}
      <Card className="border-amber-200 bg-amber-50/50">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="rounded-full bg-amber-100 p-2">
              <GraduationCap className="h-6 w-6 text-amber-600" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-amber-900">
                Alumni — {studentName}
              </h2>
              <p className="text-sm text-amber-700 mt-1">
                You have successfully graduated. This is a read-only view of
                your academic record.
              </p>
              {graduationDate && (
                <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Graduated on{" "}
                  {new Date(graduationDate).toLocaleDateString("en-PK", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Academic Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Award className="h-5 w-5" aria-hidden="true" />
            Academic Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            {studentClass && (
              <Badge variant="secondary" className="text-sm">
                Class: {studentClass}
              </Badge>
            )}
            {rollNumber && (
              <Badge variant="secondary" className="text-sm">
                Roll #: {rollNumber}
              </Badge>
            )}
            {session && (
              <Badge variant="secondary" className="text-sm">
                Session: {session}
              </Badge>
            )}
          </div>
          <div className="rounded-md bg-muted/50 p-4 text-center text-sm text-muted-foreground">
            <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-50" aria-hidden="true" />
            <p>Detailed academic history will be available in a future update.</p>
          </div>
        </CardContent>
      </Card>

      {/* Transcript */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-5 w-5" aria-hidden="true" />
            Transcript
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md bg-muted/50 p-4 text-center text-sm text-muted-foreground">
            <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" aria-hidden="true" />
            <p>Transcript download will be available in a future update.</p>
            <p className="text-xs mt-1">
              Contact the administration office for official transcripts.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
