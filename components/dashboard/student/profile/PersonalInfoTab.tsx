// ============================================
// T042: PersonalInfoTab Component
// US3A: Student Completes Profile
// ============================================

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { CalendarIcon, Loader2, AlertCircle, UserCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

import { savePersonalInfo } from "@/app/(dashboard)/dashboard/student/profile/actions";
import type { StudentProfile, ClaimableProfile } from "@/app/(dashboard)/dashboard/student/profile/actions";
import { submitClaimRequest } from "@/app/(dashboard)/dashboard/student/claim/actions";
import {
  savePersonalInfoSchema,
  type SavePersonalInfoInput,
  genders,
} from "@/lib/validations/student-profile";

interface PersonalInfoTabProps {
  profile: StudentProfile;
  readOnly: boolean;
  onSaved: () => void;
}

const genderLabels: Record<string, string> = {
  MALE: "Male",
  FEMALE: "Female",
  OTHER: "Other",
};

export function PersonalInfoTab({ profile, readOnly, onSaved }: PersonalInfoTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [claimable, setClaimable] = useState<ClaimableProfile | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SavePersonalInfoInput>({
    resolver: zodResolver(savePersonalInfoSchema),
    defaultValues: {
      fullName: profile.fullName || "",
      dob: profile.dob ? new Date(profile.dob) : undefined,
      gender: (profile.gender as SavePersonalInfoInput["gender"]) || undefined,
      cnic: profile.cnic || "",
      avatar: profile.avatar || "",
      boardOrUniReg: profile.boardOrUniReg || "",
    },
  });

  const dobValue = watch("dob");
  const genderValue = watch("gender");

  const onSubmit = (data: SavePersonalInfoInput) => {
    setError(null);
    setSuccess(false);
    setClaimable(null);
    startTransition(async () => {
      const result = await savePersonalInfo(data);
      if (result.success) {
        setSuccess(true);
        onSaved();
      } else if ("claimable" in result && result.claimable) {
        // CNIC matches an admin-created manual entry — offer to claim
        setClaimable(result.claimable);
      } else {
        setError(result.error);
      }
    });
  };

  const handleClaimProfile = () => {
    if (!claimable) return;
    setError(null);
    startTransition(async () => {
      const result = await submitClaimRequest(claimable.studentId);
      if (result.success) {
        router.push("/dashboard/student");
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal Information</CardTitle>
        <CardDescription>
          Your basic personal details. All fields marked with * are required.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {success && (
            <Alert>
              <AlertDescription>Personal information saved successfully.</AlertDescription>
            </Alert>
          )}

          {/* Claimable profile detected */}
          {claimable && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-blue-800">
                <UserCheck className="h-5 w-5" />
                <h4 className="font-medium">Profile Found — Created by Administration</h4>
              </div>
              <p className="text-sm text-blue-700">
                A profile with this CNIC was already created by the administration. You can claim it to
                link all existing applications and records to your account.
              </p>
              <div className="grid gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-blue-600">Name</span>
                  <span className="font-medium text-blue-900">{claimable.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-600">CNIC</span>
                  <span className="font-mono text-blue-900">{claimable.cnic}</span>
                </div>
                {claimable.guardianName && (
                  <div className="flex justify-between">
                    <span className="text-blue-600">Guardian</span>
                    <span className="text-blue-900">{claimable.guardianName}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-blue-600">Applications</span>
                  <span className="text-blue-900">{claimable.applicationCount}</span>
                </div>
              </div>
              <Button
                type="button"
                className="w-full"
                onClick={handleClaimProfile}
                disabled={isPending}
              >
                {isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <UserCheck className="mr-2 h-4 w-4" />
                )}
                Claim This Profile
              </Button>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Full Name */}
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name *</Label>
              <Input
                id="fullName"
                {...register("fullName")}
                disabled={readOnly || isPending}
              />
              {errors.fullName && (
                <p className="text-sm text-destructive">{errors.fullName.message}</p>
              )}
            </div>

            {/* Date of Birth */}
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
                    disabled={readOnly || isPending}
                    type="button"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dobValue ? format(new Date(dobValue), "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={dobValue ? new Date(dobValue) : undefined}
                    onSelect={(date) => {
                      if (date) setValue("dob", date, { shouldValidate: true });
                    }}
                    disabled={(date) =>
                      date > new Date() || date < new Date("1940-01-01")
                    }
                    defaultMonth={dobValue ? new Date(dobValue) : new Date(2000, 0)}
                    captionLayout="dropdown"
                    fromYear={1940}
                    toYear={new Date().getFullYear()}
                  />
                </PopoverContent>
              </Popover>
              {errors.dob && (
                <p className="text-sm text-destructive">{errors.dob.message}</p>
              )}
            </div>

            {/* Gender */}
            <div className="space-y-2">
              <Label>Gender *</Label>
              <Select
                value={genderValue || ""}
                onValueChange={(val) =>
                  setValue("gender", val as SavePersonalInfoInput["gender"], {
                    shouldValidate: true,
                  })
                }
                disabled={readOnly || isPending}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  {genders.map((g) => (
                    <SelectItem key={g} value={g}>
                      {genderLabels[g]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.gender && (
                <p className="text-sm text-destructive">{errors.gender.message}</p>
              )}
            </div>

            {/* CNIC */}
            <div className="space-y-2">
              <Label htmlFor="cnic">CNIC (13 digits) *</Label>
              <Input
                id="cnic"
                {...register("cnic")}
                placeholder="1234567890123"
                maxLength={13}
                disabled={readOnly || isPending}
              />
              {errors.cnic && (
                <p className="text-sm text-destructive">{errors.cnic.message}</p>
              )}
            </div>

            {/* Board/Uni Registration */}
            <div className="space-y-2">
              <Label htmlFor="boardOrUniReg">Board/University Reg. No.</Label>
              <Input
                id="boardOrUniReg"
                {...register("boardOrUniReg")}
                disabled={readOnly || isPending}
              />
              {errors.boardOrUniReg && (
                <p className="text-sm text-destructive">{errors.boardOrUniReg.message}</p>
              )}
            </div>

            {/* Avatar URL */}
            <div className="space-y-2">
              <Label htmlFor="avatar">Avatar URL</Label>
              <Input
                id="avatar"
                {...register("avatar")}
                placeholder="https://..."
                disabled={readOnly || isPending}
              />
              {errors.avatar && (
                <p className="text-sm text-destructive">{errors.avatar.message}</p>
              )}
            </div>
          </div>

          {!readOnly && (
            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Personal Info
              </Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
