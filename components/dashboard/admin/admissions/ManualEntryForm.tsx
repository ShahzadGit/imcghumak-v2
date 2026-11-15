// ============================================
// T072: ManualEntryForm Component (US5A)
// Admin enters manual student + up to 3 application choices
// ============================================

"use client";

import { useState, useTransition, useEffect, useCallback } from "react";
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
  AlertTriangle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

import {
  createManualEntry,
  createManualApplicationForExisting,
  checkCnicExists,
  getCoursesForWindow,
  type WindowOption,
  type CourseOption,
  type ElectiveLimits,
} from "@/app/(dashboard)/dashboard/admin/admissions/manual-entry/actions";

// ============================================
// Form Schema
// ============================================

const choiceSchema = z.object({
  admissionWindowId: z.coerce.number().int().positive("Select an admission window"),
  preferenceOrder: z.coerce.number().int().positive().max(10),
  selectedElectiveCourseIds: z.array(z.number()).default([]),
});

const formSchema = z.object({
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
  choices: z
    .array(choiceSchema)
    .min(1, "At least one application choice is required")
    .max(3),
});

type FormData = z.infer<typeof formSchema>;

// ============================================
// Props
// ============================================

interface ManualEntryFormProps {
  windows: WindowOption[];
}

const genderLabels: Record<string, string> = {
  MALE: "Male",
  FEMALE: "Female",
  OTHER: "Other",
};

// ============================================
// Per-Choice Course State
// ============================================

interface ChoiceCourseState {
  compulsory: CourseOption[];
  elective: CourseOption[];
  limits: ElectiveLimits;
  selectedElectives: number[];
}

const emptyChoiceCourseState: ChoiceCourseState = {
  compulsory: [],
  elective: [],
  limits: { min: 0, max: 0 },
  selectedElectives: [],
};

// ============================================
// Component
// ============================================

export function ManualEntryForm({ windows }: ManualEntryFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    studentId: string;
    applications: { applicationId: string; windowLabel: string; preferenceOrder: number }[];
  } | null>(null);

  // CNIC duplicate detection
  const [cnicWarning, setCnicWarning] = useState<{
    studentId: string;
    fullName: string;
    userId: string | null;
    applicationCount: number;
  } | null>(null);
  const [showCnicDialog, setShowCnicDialog] = useState(false);
  const [useExistingProfile, setUseExistingProfile] = useState(false);

  // Per-choice course state
  const [choiceCourses, setChoiceCourses] = useState<ChoiceCourseState[]>([
    { ...emptyChoiceCourseState },
  ]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors },
  } = useForm<z.input<typeof formSchema>, unknown, FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: "",
      cnic: "",
      contact: "",
      contactWtp: "",
      presentAddress: "",
      boardOrUniReg: "",
      guardianName: "",
      guardianContact: "",
      guardianCNIC: "",
      guardianOccupation: "",
      guardianAddress: "",
      academicRecords: [
        {
          degreeName: "",
          boardName: "",
          passingYear: new Date().getFullYear(),
          boardRollNo: "",
          totalMarks: 0,
          marksObtained: 0,
          grade: "",
        },
      ],
      choices: [
        {
          admissionWindowId: 0,
          preferenceOrder: 1,
          selectedElectiveCourseIds: [],
        },
      ],
    },
  });

  const {
    fields: academicFields,
    append: appendAcademic,
    remove: removeAcademic,
  } = useFieldArray({ control, name: "academicRecords" });

  const {
    fields: choiceFields,
    append: appendChoice,
    remove: removeChoice,
  } = useFieldArray({ control, name: "choices" });

  const dobValue = watch("dob");
  const genderValue = watch("gender");
  const choicesValue = watch("choices");

  // Load courses when a choice's window changes
  const loadCoursesForChoice = useCallback(
    async (index: number, windowId: number) => {
      if (!windowId || windowId <= 0) {
        setChoiceCourses((prev) => {
          const next = [...prev];
          next[index] = { ...emptyChoiceCourseState };
          return next;
        });
        return;
      }
      const result = await getCoursesForWindow(windowId);
      if (result.success) {
        setChoiceCourses((prev) => {
          const next = [...prev];
          next[index] = {
            compulsory: result.data.compulsory,
            elective: result.data.elective,
            limits: result.data.electiveLimits,
            selectedElectives: [],
          };
          return next;
        });
      }
    },
    []
  );

  // Track window changes per choice
  useEffect(() => {
    choicesValue?.forEach((choice, index) => {
      const prevWindowId = choiceCourses[index]
        ? // Check if we already loaded for this window
          undefined
        : undefined;
      // We use a simple approach: the effect runs whenever choicesValue changes
      // We only reload if the window actually changed
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Initial only — we handle reloads via onValueChange

  const handleElectiveToggle = useCallback(
    (choiceIndex: number, courseId: number) => {
      setChoiceCourses((prev) => {
        const next = [...prev];
        const state = next[choiceIndex];
        if (!state) return prev;
        const isSelected = state.selectedElectives.includes(courseId);
        const updated = isSelected
          ? state.selectedElectives.filter((id) => id !== courseId)
          : state.selectedElectives.length < state.limits.max
            ? [...state.selectedElectives, courseId]
            : state.selectedElectives;
        next[choiceIndex] = { ...state, selectedElectives: updated };
        return next;
      });
    },
    []
  );

  // CNIC debounce check
  const cnicValue = watch("cnic");
  useEffect(() => {
    if (!cnicValue || cnicValue.length !== 13) {
      setCnicWarning(null);
      setUseExistingProfile(false);
      return;
    }

    const timer = setTimeout(async () => {
      const result = await checkCnicExists(cnicValue);
      if (result.success && result.data.exists && result.data.student) {
        setCnicWarning({
          studentId: result.data.student.id,
          fullName: result.data.student.fullName,
          userId: result.data.student.userId,
          applicationCount: result.data.student.applicationCount,
        });
      } else {
        setCnicWarning(null);
        setUseExistingProfile(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [cnicValue]);

  // Build submission data with elective IDs from local state
  const buildChoicesWithElectives = (): { admissionWindowId: number; preferenceOrder: number; selectedElectiveCourseIds: number[] }[] => {
    return (choicesValue || []).map((c, i) => ({
      admissionWindowId: c.admissionWindowId,
      preferenceOrder: c.preferenceOrder,
      selectedElectiveCourseIds: choiceCourses[i]?.selectedElectives ?? [],
    }));
  };

  const onSubmit = (data: FormData) => {
    setError(null);
    const choices = buildChoicesWithElectives();

    // If CNIC exists and user wants to use existing profile
    if (cnicWarning && useExistingProfile) {
      startTransition(async () => {
        const result = await createManualApplicationForExisting({
          studentId: cnicWarning.studentId,
          choices,
        });

        if (result.success) {
          setSuccess({
            studentId: cnicWarning.studentId,
            applications: result.data.applications.map((a) => ({
              ...a,
              windowLabel: "",
            })),
          });
        } else {
          setError(result.error);
        }
      });
      return;
    }

    // If CNIC exists but user hasn't acknowledged, show dialog
    if (cnicWarning && !useExistingProfile) {
      setShowCnicDialog(true);
      return;
    }

    // Normal flow
    submitNewEntry(data);
  };

  const submitNewEntry = (data: FormData) => {
    const choices = buildChoicesWithElectives();
    startTransition(async () => {
      const result = await createManualEntry({
        ...data,
        choices,
      });

      if (result.success) {
        setSuccess({
          studentId: result.data.studentId,
          applications: result.data.applications,
        });
      } else {
        setError(result.error);
      }
    });
  };

  // Ensure choiceCourses array stays in sync with choiceFields
  const addChoice = () => {
    appendChoice({
      admissionWindowId: 0,
      preferenceOrder: choiceFields.length + 1,
      selectedElectiveCourseIds: [],
    });
    setChoiceCourses((prev) => [...prev, { ...emptyChoiceCourseState }]);
  };

  const removeChoiceAt = (index: number) => {
    removeChoice(index);
    setChoiceCourses((prev) => prev.filter((_, i) => i !== index));
  };

  // Success view
  if (success) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Alert className="border-green-200 bg-green-50">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Manual entry created successfully.
              <br />
              Student ID: <code>{success.studentId}</code>
              {success.applications.map((app, i) => (
                <span key={app.applicationId}>
                  <br />
                  Choice {i + 1} (Preference {app.preferenceOrder}): <code>{app.applicationId}</code>
                  {app.windowLabel && <> &mdash; {app.windowLabel}</>}
                </span>
              ))}
            </AlertDescription>
          </Alert>
          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setSuccess(null);
                setError(null);
                setCnicWarning(null);
                setUseExistingProfile(false);
                setChoiceCourses([{ ...emptyChoiceCourseState }]);
                router.refresh();
              }}
            >
              Add Another
            </Button>
            <Button onClick={() => router.push("/dashboard/admin/admissions/manual-entry")}>
              View Manual Entries
            </Button>
            <Button variant="outline" onClick={() => router.push("/dashboard/admin/admissions/applications")}>
              View Applications
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* ===== Section 1: Personal Information ===== */}
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>Student&apos;s personal details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name *</Label>
                <Input id="fullName" {...register("fullName")} placeholder="Full name" />
                {errors.fullName && (
                  <p className="text-sm text-destructive">{errors.fullName.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="cnic">CNIC *</Label>
                <Input id="cnic" {...register("cnic")} placeholder="1234567890123" maxLength={13} />
                {errors.cnic && (
                  <p className="text-sm text-destructive">{errors.cnic.message}</p>
                )}
                {cnicWarning && (
                  <Alert className="mt-2 border-yellow-200 bg-yellow-50">
                    <AlertTriangle className="h-4 w-4 text-yellow-600" />
                    <AlertDescription className="text-yellow-800 text-sm">
                      A student with this CNIC already exists: <strong>{cnicWarning.fullName}</strong>
                      {" "}({cnicWarning.applicationCount} application(s))
                      {cnicWarning.userId ? " — linked to a user account" : " — manual entry (no user account)"}
                    </AlertDescription>
                  </Alert>
                )}
                {cnicWarning && !cnicWarning.userId && (
                  <div className="flex items-center gap-2 mt-2">
                    <Checkbox
                      id="useExisting"
                      checked={useExistingProfile}
                      onCheckedChange={(checked) => setUseExistingProfile(!!checked)}
                    />
                    <Label htmlFor="useExisting" className="text-sm font-normal">
                      Use existing profile (add application only)
                    </Label>
                  </div>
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
                    setValue("gender", val as FormData["gender"], { shouldValidate: true })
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
                <Input id="boardOrUniReg" {...register("boardOrUniReg")} placeholder="Optional" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ===== Section 2: Contact Information ===== */}
        <Card>
          <CardHeader>
            <CardTitle>Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contact">Phone Number *</Label>
                <Input id="contact" {...register("contact")} placeholder="03001234567" />
                {errors.contact && (
                  <p className="text-sm text-destructive">{errors.contact.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="contactWtp">WhatsApp Number</Label>
                <Input id="contactWtp" {...register("contactWtp")} placeholder="Optional" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="presentAddress">Present Address</Label>
              <Textarea id="presentAddress" {...register("presentAddress")} placeholder="Optional" rows={2} />
            </div>
          </CardContent>
        </Card>

        {/* ===== Section 3: Guardian Information ===== */}
        <Card>
          <CardHeader>
            <CardTitle>Guardian Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="guardianName">Guardian Name *</Label>
                <Input id="guardianName" {...register("guardianName")} placeholder="Guardian full name" />
                {errors.guardianName && (
                  <p className="text-sm text-destructive">{errors.guardianName.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="guardianContact">Guardian Phone *</Label>
                <Input id="guardianContact" {...register("guardianContact")} placeholder="03001234567" />
                {errors.guardianContact && (
                  <p className="text-sm text-destructive">{errors.guardianContact.message}</p>
                )}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="guardianCNIC">Guardian CNIC</Label>
                <Input id="guardianCNIC" {...register("guardianCNIC")} placeholder="Optional" maxLength={13} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guardianOccupation">Occupation</Label>
                <Input id="guardianOccupation" {...register("guardianOccupation")} placeholder="Optional" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guardianAddress">Guardian Address</Label>
                <Input id="guardianAddress" {...register("guardianAddress")} placeholder="Optional" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ===== Section 4: Academic Records ===== */}
        <Card>
          <CardHeader>
            <CardTitle>Academic Records</CardTitle>
            <CardDescription>Add at least one academic record</CardDescription>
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
                    <Input
                      {...register(`academicRecords.${index}.degreeName`)}
                      placeholder="e.g., Matric"
                    />
                    {errors.academicRecords?.[index]?.degreeName && (
                      <p className="text-xs text-destructive">
                        {errors.academicRecords[index].degreeName?.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label>Board/University *</Label>
                    <Input
                      {...register(`academicRecords.${index}.boardName`)}
                      placeholder="e.g., FBISE"
                    />
                    {errors.academicRecords?.[index]?.boardName && (
                      <p className="text-xs text-destructive">
                        {errors.academicRecords[index].boardName?.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label>Passing Year *</Label>
                    <Input
                      type="number"
                      {...register(`academicRecords.${index}.passingYear`)}
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="space-y-1">
                    <Label>Board Roll No.</Label>
                    <Input {...register(`academicRecords.${index}.boardRollNo`)} placeholder="Optional" />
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
                    <Input {...register(`academicRecords.${index}.grade`)} placeholder="Optional" />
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

        {/* ===== Section 5: Application Choices (1-3) ===== */}
        <Card>
          <CardHeader>
            <CardTitle>Application Choices</CardTitle>
            <CardDescription>
              Add up to 3 application choices with different windows and preferences
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {choiceFields.map((field, index) => {
              const courseState = choiceCourses[index] ?? emptyChoiceCourseState;
              const choiceWindowId = choicesValue?.[index]?.admissionWindowId;

              return (
                <div key={field.id} className="rounded-lg border p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold">
                      Choice {index + 1}
                    </h4>
                    {choiceFields.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeChoiceAt(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Admission Window *</Label>
                      <Select
                        value={choiceWindowId ? String(choiceWindowId) : ""}
                        onValueChange={(val) => {
                          const numVal = Number(val);
                          setValue(`choices.${index}.admissionWindowId`, numVal, { shouldValidate: true });
                          loadCoursesForChoice(index, numVal);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select window" />
                        </SelectTrigger>
                        <SelectContent>
                          {windows.map((w) => (
                            <SelectItem key={w.id} value={String(w.id)}>
                              {w.program.name} — {w.discipline.name} ({w.session.name})
                              {w.status === "DRAFT" ? " [DRAFT]" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.choices?.[index]?.admissionWindowId && (
                        <p className="text-sm text-destructive">
                          {errors.choices[index].admissionWindowId?.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Preference Order *</Label>
                      <Select
                        value={
                          choicesValue?.[index]?.preferenceOrder
                            ? String(choicesValue[index].preferenceOrder)
                            : ""
                        }
                        onValueChange={(val) =>
                          setValue(`choices.${index}.preferenceOrder`, Number(val), {
                            shouldValidate: true,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select preference" />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <SelectItem key={n} value={String(n)}>
                              {n === 1
                                ? "1st Choice"
                                : n === 2
                                  ? "2nd Choice"
                                  : n === 3
                                    ? "3rd Choice"
                                    : `${n}th Choice`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.choices?.[index]?.preferenceOrder && (
                        <p className="text-sm text-destructive">
                          {errors.choices[index].preferenceOrder?.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Compulsory Courses */}
                  {courseState.compulsory.length > 0 && (
                    <div className="space-y-2">
                      <Label>Compulsory Courses (auto-included)</Label>
                      <div className="flex flex-wrap gap-2">
                        {courseState.compulsory.map((c) => (
                          <span
                            key={c.id}
                            className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
                          >
                            {c.name} ({c.code})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Elective Courses */}
                  {courseState.elective.length > 0 && (
                    <div className="space-y-2">
                      <Label>
                        Elective Courses (select {courseState.limits.min}–{courseState.limits.max})
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Selected: {courseState.selectedElectives.length} of {courseState.limits.max}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {courseState.elective.map((c) => {
                          const isSelected = courseState.selectedElectives.includes(c.id);
                          const isDisabled =
                            !isSelected &&
                            courseState.selectedElectives.length >= courseState.limits.max;
                          return (
                            <div
                              key={c.id}
                              className={cn(
                                "flex items-center gap-2 rounded-lg border p-3 transition-colors",
                                isSelected && "border-primary bg-primary/5",
                                isDisabled && "opacity-50"
                              )}
                            >
                              <Checkbox
                                id={`choice-${index}-elective-${c.id}`}
                                checked={isSelected}
                                disabled={isDisabled}
                                onCheckedChange={() => handleElectiveToggle(index, c.id)}
                              />
                              <Label
                                htmlFor={`choice-${index}-elective-${c.id}`}
                                className="text-sm font-normal cursor-pointer"
                              >
                                {c.name} ({c.code})
                                {c.creditHours ? ` — ${c.creditHours} CH` : ""}
                              </Label>
                            </div>
                          );
                        })}
                      </div>
                      {courseState.selectedElectives.length < courseState.limits.min && (
                        <p className="text-sm text-destructive">
                          Select at least {courseState.limits.min} elective(s)
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {errors.choices?.root && (
              <p className="text-sm text-destructive">{errors.choices.root.message}</p>
            )}

            {choiceFields.length < 3 && (
              <Button type="button" variant="outline" size="sm" onClick={addChoice}>
                <Plus className="mr-2 h-4 w-4" />
                Add Choice
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Submit */}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {useExistingProfile
              ? "Add Applications to Existing Student"
              : `Create Manual Entry (${choiceFields.length} choice${choiceFields.length > 1 ? "s" : ""})`}
          </Button>
        </div>
      </form>

      {/* CNIC Duplicate Dialog */}
      <AlertDialog open={showCnicDialog} onOpenChange={setShowCnicDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>CNIC Already Exists</AlertDialogTitle>
            <AlertDialogDescription>
              A student with CNIC <strong>{cnicValue}</strong> already exists:
              <br />
              <strong>{cnicWarning?.fullName}</strong> ({cnicWarning?.applicationCount} application(s))
              <br />
              <br />
              Do you want to create a new student record anyway? This may cause duplicate profiles.
              To add applications to the existing profile, cancel and check &quot;Use existing profile&quot;.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowCnicDialog(false);
                handleSubmit(submitNewEntry)();
              }}
            >
              Create New Student Anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
