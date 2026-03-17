// ============================================
// T141: StatusNoticeView Component
// Displays notice for SUSPENDED/WITHDRAWN/EXPELLED students
// ============================================

import {
  AlertTriangle,
  LogOut,
  ShieldX,
  Phone,
  Mail,
  MapPin,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type NoticeStatus = "SUSPENDED" | "WITHDRAWN" | "EXPELLED";

interface StatusNoticeViewProps {
  status: NoticeStatus;
}

const statusConfig: Record<
  NoticeStatus,
  {
    title: string;
    description: string;
    icon: React.ReactNode;
    bgClass: string;
    textClass: string;
    borderClass: string;
    iconBgClass: string;
  }
> = {
  SUSPENDED: {
    title: "Account Suspended",
    description:
      "Your student account has been temporarily suspended. During suspension, access to academic features is restricted. Please contact the administration to resolve this matter.",
    icon: <AlertTriangle className="h-6 w-6 text-yellow-600" />,
    bgClass: "bg-yellow-50/50",
    textClass: "text-yellow-900",
    borderClass: "border-yellow-200",
    iconBgClass: "bg-yellow-100",
  },
  WITHDRAWN: {
    title: "Enrollment Withdrawn",
    description:
      "Your enrollment has been withdrawn. If you believe this is in error or wish to discuss re-enrollment options, please reach out to the admissions office.",
    icon: <LogOut className="h-6 w-6 text-orange-600" />,
    bgClass: "bg-orange-50/50",
    textClass: "text-orange-900",
    borderClass: "border-orange-200",
    iconBgClass: "bg-orange-100",
  },
  EXPELLED: {
    title: "Enrollment Terminated",
    description:
      "Your enrollment has been terminated. Access to academic features is permanently restricted. Please contact the administration for further information.",
    icon: <ShieldX className="h-6 w-6 text-red-600" />,
    bgClass: "bg-red-50/50",
    textClass: "text-red-900",
    borderClass: "border-red-200",
    iconBgClass: "bg-red-100",
  },
};

export function StatusNoticeView({ status }: StatusNoticeViewProps) {
  const config = statusConfig[status];

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <Card className={`${config.borderClass} ${config.bgClass}`}>
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className={`rounded-full p-2 ${config.iconBgClass}`}>
              {config.icon}
            </div>
            <div className="flex-1">
              <h2 className={`text-lg font-semibold ${config.textClass}`}>
                {config.title}
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                {config.description}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Contact Administration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Phone className="h-5 w-5" aria-hidden="true" />
            Contact Administration
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            For any queries regarding your account status, please contact:
          </p>
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
              <Phone className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <span>051-2602907</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Mail className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <span>info@imcghumak.edu.pk</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <MapPin className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <span>IMCG Humak, Islamabad</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Support Resources */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Support Resources</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
              Visit the Student Affairs office during working hours (Mon-Fri, 8:00 AM - 2:00 PM).
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
              Request a meeting with the administration through the front desk.
            </li>
            {status === "SUSPENDED" && (
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
                Suspension may be lifted after review — ensure all requirements are met.
              </li>
            )}
            {status === "WITHDRAWN" && (
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" />
                Re-enrollment may be possible — inquire at the admissions office.
              </li>
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
