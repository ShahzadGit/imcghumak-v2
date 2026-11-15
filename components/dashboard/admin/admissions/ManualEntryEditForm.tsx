// ============================================
// ManualEntryEditForm Component
// Admin can update personal, contact, guardian, and academic records
// Applications are shown read-only (edited via applications page)
// ============================================

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import {
  Loader2,
  AlertCircle,
  CheckCircle2,
  CalendarIcon,
  Plus,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

import {
  updateManualEntry,
  type ManualEntryDetail,
} from "@/app/(dashboard)/dashboard/admin/admissions/manual-entry/actions";

// ============================================
// Form Schema
// ============================================

const editSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters").max(200),
  dob: z.coerce.date({ required_error: "Date of birth is required" }),
  gender: z.enum(["MALE", "FEMALE", "OTHER"], {
    errorMap: () => ({ message: "Please select a gender" }),
  }),
  cnic: z.string().regex(/^\d{13}$/, "CNIC must be exactly 13 digits"),
  contact: z.string().min(7, "Phone must be at least 7 digits").max(20),
  contactWtp: z.string().max(20).optional().or(z.literal("")),
  presentAddress: z.string().max(500).optional().or(z.literal("")),
  boardOrUniReg: z.string().max(50).optional().or(z.literal("")),
  guardianName: z.string().min(2, "Guardian name must be at least 2 characters").max(200),
  guardianContact: z.string().min(7, "Phone must be at least 7 digits").max(20),
  guardianCNIC: z.string().optional().or(z.literal("")),
  guardianOccupation: z.string().max(100).optional().or(z.literal("")),
  guardianAddress: z.string().max(500).optional().or(z.literal("")),
  academicRecords: z
    .array(
      z.object({
        id: z.string().optional(),
        degreeName: z.string().min(1, "Required"),
        boardName: z.string().min(1, "Required"),
        passingYear: z.coerce.number().int().min(1950).max(new Date().getFullYear() + 1),
        boardRollNo: z.string().max(50).optional().or(z.literal("")),
        totalMarks: z.coerce.number().positive("Must be positive"),
        marksObtained: z.coerce.number().min(0),
        grade: z.string().max(10).optional().or(z.literal("")),
      })
    )
    .min(1, "At least one academic record required"),
});

type EditFormData = z.infer<typeof editSchema>;

interface ManualEntryEditFormProps {
  entry: ManualEntryDetail;
}

const genderLabels: Record<string, string> = {
  MALE: "Male",
  FEMALE: "Female",
  OTHER: "Other",
};

const statusColors: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800",
  UNDER_REVIEW: "bg-blue-100 text-blue-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
  WAITLISTED: "bg-purple-100 text-purple-800",
  WITHDRAWN: "bg-gray-100 text-gray-800",
};

export function ManualEntryEditForm({ entry }: ManualEntryEditFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors },
  } = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      fullName: entry.fullName,
      dob: entry.dob ? new Date(entry.dob) : undefined,
      gender: (entry.gender as EditFormData["gender"]) || undefined,
      cnic: entry.cnic || "",
      contact: entry.contact || "",
      contactWtp: entry.contactWtp || "",
      presentAddress: entry.presentAddress || "",
      boardOrUniReg: entry.boardOrUniReg || "",
      guardianName: entry.guardianName || "",
      guardianContact: entry.guardianContact || "",
      guardianCNIC: entry.guardianCNIC || "",
      guardianOccupation: entry.guardianOccupation || "",
      guardianAddress: entry.guardianAddress || "",
      academicRecords: entry.academicRecords.map((rec) => ({
        id: String(rec.id),
        degreeName: rec.degreeName ?? "",
        boardName: rec.boardName ?? "",
        // Nullable legacy values fall back to 0 so validation flags them for correction
        passingYear: rec.passingYear ?? 0,
        boardRollNo: rec.boardRollNo || "",
        totalMarks: rec.totalMarks ?? 0,
        marksObtained: rec.marksObtained ?? 0,
        grade: rec.grade || "",
      })),
    },
  });

  const {
    fields: academicFields,
    append: appendAcademic,
    remove: removeAcademic,
  } = useFieldArray({ control, name: "academicRecords" });

  const dobValue = watch("dob");
  const genderValue = watch("gender");

  const onSubmit = (data: EditFormData) => {
    setError(null);
    setSuccess(false);

    startTransition(async () => {
      const result = await updateManualEntry({
        studentId: entry.id,
        ...data,
      });

      if (result.success) {
        setSuccess(true);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            Manual entry updated successfully.
          </AlertDescription>
        </Alert>
      )}

      {/* ===== Applications (read-only) ===== */}
      {entry.admissionApplications.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Applications</CardTitle>
            <CardDescription>
              Applications are managed from the Applications page
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {entry.admissionApplications.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center gap-3 rounded-lg border p-3"
                >
                  <Badge variant="outline">P{app.preferenceOrder}</Badge>
                  <span className="text-sm">
                    {app.admissionWindow.program.name} — {app.admissionWindow.discipline.name}{" "}
                    ({app.admissionWindow.session.name})
                  </span>
                  <Badge className={statusColors[app.status] || "bg-gray-100 text-gray-800"}>
                    {app.status}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {app.source}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ===== Personal Information ===== */}
      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name *</Label>
              <Input id="fullName" {...register("fullName")} />
              {errors.fullName && (
                <p className="text-sm text-destructive">{errors.fullName.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="cnic">CNIC *</Label>
              <Input id="cnic" {...register("cnic")} maxLength={13} />
              {errors.cnic && (
                <p className="text-sm text-destructive">{errors.cnic.message}</p>
              )}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Date of Birth *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !dobValue && "text-muted-foreground"
                    )}
                    type="button"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dobValue ? format(new Date(dobValue), "PPP") : "Select date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={dobValue ? new Date(dobValue) : undefined}
                    onSelect={(date) => date && setValue("dob", date, { shouldValidate: true })}
                    disabled={(date) => date > new Date()}
                    captionLayout="dropdown"
                    fromYear={1970}
                    toYear={new Date().getFullYear()}
                  />
                </PopoverContent>
              </Popover>
              {errors.dob && (
                <p className="text-sm text-destructive">{errors.dob.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Gender *</Label>
              <Select
                value={genderValue || ""}
                onValueChange={(val) =>
                  setValue("gender", val as EditFormData["gender"], { shouldValidate: true })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(genderLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.gender && (
                <p className="text-sm text-destructive">{errors.gender.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="boardOrUniReg">Board/Uni Reg No.</Label>
              <Input id="boardOrUniReg" {...register("boardOrUniReg")} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ===== Contact Information ===== */}
      <Card>
        <CardHeader>
          <CardTitle>Contact Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="contact">Phone Number *</Label>
              <Input id="contact" {...register("contact")} />
              {errors.contact && (
                <p className="text-sm text-destructive">{errors.contact.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactWtp">WhatsApp Number</Label>
              <Input id="contactWtp" {...register("contactWtp")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="presentAddress">Present Address</Label>
            <Textarea id="presentAddress" {...register("presentAddress")} rows={2} />
          </div>
        </CardContent>
      </Card>

      {/* ===== Guardian Information ===== */}
      <Card>
        <CardHeader>
          <CardTitle>Guardian Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="guardianName">Guardian Name *</Label>
              <Input id="guardianName" {...register("guardianName")} />
              {errors.guardianName && (
                <p className="text-sm text-destructive">{errors.guardianName.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="guardianContact">Guardian Phone *</Label>
              <Input id="guardianContact" {...register("guardianContact")} />
              {errors.guardianContact && (
                <p className="text-sm text-destructive">{errors.guardianContact.message}</p>
              )}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="guardianCNIC">Guardian CNIC</Label>
              <Input id="guardianCNIC" {...register("guardianCNIC")} maxLength={13} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="guardianOccupation">Occupation</Label>
              <Input id="guardianOccupation" {...register("guardianOccupation")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="guardianAddress">Guardian Address</Label>
              <Input id="guardianAddress" {...register("guardianAddress")} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ===== Academic Records ===== */}
      <Card>
        <CardHeader>
          <CardTitle>Academic Records</CardTitle>
          <CardDescription>Update, add, or remove academic records</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {academicFields.map((field, index) => (
            <div key={field.id} className="rounded-lg border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium">Record {index + 1}</h4>
                {academicFields.length > 1 && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => removeAcademic(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>Degree *</Label>
                  <Input {...register(`academicRecords.${index}.degreeName`)} />
                  {errors.academicRecords?.[index]?.degreeName && (
                    <p className="text-xs text-destructive">
                      {errors.academicRecords[index].degreeName?.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label>Board/University *</Label>
                  <Input {...register(`academicRecords.${index}.boardName`)} />
                  {errors.academicRecords?.[index]?.boardName && (
                    <p className="text-xs text-destructive">
                      {errors.academicRecords[index].boardName?.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label>Passing Year *</Label>
                  <Input type="number" {...register(`academicRecords.${index}.passingYear`)} />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <Label>Board Roll No.</Label>
                  <Input {...register(`academicRecords.${index}.boardRollNo`)} />
                </div>
                <div className="space-y-1">
                  <Label>Total Marks *</Label>
                  <Input type="number" {...register(`academicRecords.${index}.totalMarks`)} />
                </div>
                <div className="space-y-1">
                  <Label>Marks Obtained *</Label>
                  <Input type="number" {...register(`academicRecords.${index}.marksObtained`)} />
                </div>
                <div className="space-y-1">
                  <Label>Grade</Label>
                  <Input {...register(`academicRecords.${index}.grade`)} />
                </div>
              </div>
            </div>
          ))}
          {errors.academicRecords?.root && (
            <p className="text-sm text-destructive">{errors.academicRecords.root.message}</p>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              appendAcademic({
                degreeName: "",
                boardName: "",
                passingYear: new Date().getFullYear(),
                boardRollNo: "",
                totalMarks: 0,
                marksObtained: 0,
                grade: "",
              })
            }
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Record
          </Button>
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/dashboard/admin/admissions/manual-entry")}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save Changes
        </Button>
      </div>
    </form>
  );
}
