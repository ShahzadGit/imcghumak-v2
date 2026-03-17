// ============================================
// T138: AdmittedView Component
// Displays admission confirmation for ADMITTED students
// ============================================

import {
  CheckCircle2,
  ClipboardList,
  Calendar,
  CreditCard,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AdmittedViewProps {
  admissionDate: Date | null;
  studentName: string;
}

export function AdmittedView({ admissionDate, studentName }: AdmittedViewProps) {
  return (
    <div className="space-y-6">
      {/* Admission Confirmation Card */}
      <Card className="border-green-200 bg-green-50/50">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="rounded-full bg-green-100 p-2">
              <CheckCircle2 className="h-6 w-6 text-green-600" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-green-900">
                Congratulations, {studentName}!
              </h2>
              <p className="text-sm text-green-700 mt-1">
                Your admission has been approved. Please complete the enrollment
                process by following the steps below.
              </p>
              {admissionDate && (
                <p className="text-xs text-green-600 mt-2 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Admitted on{" "}
                  {new Date(admissionDate).toLocaleDateString("en-PK", {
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

      {/* Enrollment Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
            Enrollment Steps
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Complete the following steps to finalize your enrollment:
          </p>
          <ol className="space-y-4">
            {[
              {
                step: 1,
                title: "Submit Original Documents",
                description:
                  "Bring original documents to the admissions office for verification.",
                done: false,
              },
              {
                step: 2,
                title: "Pay Admission Fee",
                description:
                  "Complete the admission fee payment at the accounts office or online.",
                done: false,
              },
              {
                step: 3,
                title: "Collect Student ID Card",
                description:
                  "Once enrollment is confirmed, collect your student ID from the admin office.",
                done: false,
              },
              {
                step: 4,
                title: "Attend Orientation",
                description:
                  "Attend the orientation session to learn about campus, rules, and schedule.",
                done: false,
              },
            ].map((item) => (
              <li key={item.step} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {item.step}
                </span>
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Next Steps */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-5 w-5" aria-hidden="true" />
              Fee Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Fee details will be available after enrollment is complete.
            </p>
            <div className="mt-4 rounded-md bg-muted/50 p-3 text-xs text-muted-foreground flex items-center gap-2">
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Contact accounts office for fee structure and payment options.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-5 w-5" aria-hidden="true" />
              Important Dates
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Academic calendar and important dates will be shared after enrollment.
            </p>
            <div className="mt-4 rounded-md bg-muted/50 p-3 text-xs text-muted-foreground flex items-center gap-2">
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Check notice board or contact administration for updates.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
