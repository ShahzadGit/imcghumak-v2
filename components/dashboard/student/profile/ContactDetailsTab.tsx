// ============================================
// T043: ContactDetailsTab Component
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

import { saveContact } from "@/app/(dashboard)/dashboard/student/profile/actions";
import type { StudentProfile } from "@/app/(dashboard)/dashboard/student/profile/actions";
import {
  saveContactSchema,
  type SaveContactInput,
} from "@/lib/validations/student-profile";

interface ContactDetailsTabProps {
  profile: StudentProfile;
  readOnly: boolean;
  onSaved: () => void;
}

export function ContactDetailsTab({ profile, readOnly, onSaved }: ContactDetailsTabProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SaveContactInput>({
    resolver: zodResolver(saveContactSchema),
    defaultValues: {
      contact: profile.contact || "",
      contactWtp: profile.contactWtp || "",
      presentAddress: profile.presentAddress || "",
    },
  });

  const onSubmit = (data: SaveContactInput) => {
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const result = await saveContact(data);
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
        <CardTitle>Contact Details</CardTitle>
        <CardDescription>
          Your contact information. Phone number is required.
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
              <AlertDescription>Contact details saved successfully.</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Contact Phone */}
            <div className="space-y-2">
              <Label htmlFor="contact">Phone Number *</Label>
              <Input
                id="contact"
                {...register("contact")}
                placeholder="03001234567"
                disabled={readOnly || isPending}
              />
              {errors.contact && (
                <p className="text-sm text-destructive">{errors.contact.message}</p>
              )}
            </div>

            {/* WhatsApp */}
            <div className="space-y-2">
              <Label htmlFor="contactWtp">WhatsApp Number</Label>
              <Input
                id="contactWtp"
                {...register("contactWtp")}
                placeholder="03001234567"
                disabled={readOnly || isPending}
              />
              {errors.contactWtp && (
                <p className="text-sm text-destructive">{errors.contactWtp.message}</p>
              )}
            </div>
          </div>

          {/* Present Address */}
          <div className="space-y-2">
            <Label htmlFor="presentAddress">Present Address</Label>
            <Textarea
              id="presentAddress"
              {...register("presentAddress")}
              placeholder="Enter your current address"
              rows={3}
              disabled={readOnly || isPending}
            />
            {errors.presentAddress && (
              <p className="text-sm text-destructive">{errors.presentAddress.message}</p>
            )}
          </div>

          {!readOnly && (
            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Contact Details
              </Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
