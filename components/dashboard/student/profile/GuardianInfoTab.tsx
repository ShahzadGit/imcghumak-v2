// ============================================
// T044: GuardianInfoTab Component
// US3A: Student Completes Profile
// ============================================

"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

import { saveGuardian } from "@/app/(dashboard)/dashboard/student/profile/actions";
import type { StudentProfile } from "@/app/(dashboard)/dashboard/student/profile/actions";
import {
  saveGuardianSchema,
  type SaveGuardianInput,
} from "@/lib/validations/student-profile";

interface GuardianInfoTabProps {
  profile: StudentProfile;
  readOnly: boolean;
  onSaved: () => void;
}

export function GuardianInfoTab({ profile, readOnly, onSaved }: GuardianInfoTabProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SaveGuardianInput>({
    resolver: zodResolver(saveGuardianSchema),
    defaultValues: {
      guardianName: profile.guardianName || "",
      guardianContact: profile.guardianContact || "",
      guardianCNIC: profile.guardianCNIC || "",
      guardianOccupation: profile.guardianOccupation || "",
      guardianAddress: profile.guardianAddress || "",
    },
  });

  const onSubmit = (data: SaveGuardianInput) => {
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const result = await saveGuardian(data);
      if (result.success) {
        setSuccess(true);
        onSaved();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Guardian Information</CardTitle>
        <CardDescription>
          Parent/guardian details. Name and contact are required.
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
              <AlertDescription>Guardian information saved successfully.</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Guardian Name */}
            <div className="space-y-2">
              <Label htmlFor="guardianName">Guardian Name *</Label>
              <Input
                id="guardianName"
                {...register("guardianName")}
                disabled={readOnly || isPending}
              />
              {errors.guardianName && (
                <p className="text-sm text-destructive">{errors.guardianName.message}</p>
              )}
            </div>

            {/* Guardian Contact */}
            <div className="space-y-2">
              <Label htmlFor="guardianContact">Guardian Phone *</Label>
              <Input
                id="guardianContact"
                {...register("guardianContact")}
                placeholder="03001234567"
                disabled={readOnly || isPending}
              />
              {errors.guardianContact && (
                <p className="text-sm text-destructive">{errors.guardianContact.message}</p>
              )}
            </div>

            {/* Guardian CNIC */}
            <div className="space-y-2">
              <Label htmlFor="guardianCNIC">Guardian CNIC</Label>
              <Input
                id="guardianCNIC"
                {...register("guardianCNIC")}
                placeholder="1234567890123"
                maxLength={13}
                disabled={readOnly || isPending}
              />
              {errors.guardianCNIC && (
                <p className="text-sm text-destructive">{errors.guardianCNIC.message}</p>
              )}
            </div>

            {/* Guardian Occupation */}
            <div className="space-y-2">
              <Label htmlFor="guardianOccupation">Occupation</Label>
              <Input
                id="guardianOccupation"
                {...register("guardianOccupation")}
                disabled={readOnly || isPending}
              />
              {errors.guardianOccupation && (
                <p className="text-sm text-destructive">{errors.guardianOccupation.message}</p>
              )}
            </div>
          </div>

          {/* Guardian Address */}
          <div className="space-y-2">
            <Label htmlFor="guardianAddress">Guardian Address</Label>
            <Textarea
              id="guardianAddress"
              {...register("guardianAddress")}
              placeholder="Enter guardian's address"
              rows={3}
              disabled={readOnly || isPending}
            />
            {errors.guardianAddress && (
              <p className="text-sm text-destructive">{errors.guardianAddress.message}</p>
            )}
          </div>

          {!readOnly && (
            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Guardian Info
              </Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
