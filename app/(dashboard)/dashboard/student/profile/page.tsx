// ============================================
// T046: Student Profile Page
// US3A: Student Completes Profile
// ============================================

"use client";

import { useState, useEffect, useCallback } from "react";
import { AlertCircle, Lock, AlertTriangle, Info } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ProfileTabs } from "@/components/dashboard/student/profile/ProfileTabs";
import {
  getProfile,
  type StudentProfile,
} from "./actions";

export default function StudentProfilePage() {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    const result = await getProfile();
    if (result.success) {
      setProfile(result.data);
      setError(null);
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (loading) {
    return (
      <div className="space-y-6 p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 bg-muted rounded" />
          <div className="h-4 w-96 bg-muted rounded" />
          <div className="h-64 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="space-y-6 p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error || "Failed to load profile"}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const isApplicant = profile.status === "APPLICANT";
  const readOnly = !isApplicant || profile.profileLocked;

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Profile</h1>
          <p className="text-muted-foreground">
            {readOnly
              ? "Your profile information (read-only)."
              : "Complete your profile information to apply for admission."}
          </p>
        </div>
        <Badge variant={isApplicant && !profile.profileLocked ? "default" : "secondary"}>
          {profile.profileLocked ? "Claimed" : profile.status}
        </Badge>
      </div>

      {/* Lock message for claimed profile */}
      {profile.profileLocked && (
        <Alert>
          <Lock className="h-4 w-4" />
          <AlertDescription>
            This profile was created by the administration and is <strong>locked</strong>.
            Contact the administration if you need to make changes.
          </AlertDescription>
        </Alert>
      )}

      {/* Lock message for non-APPLICANT (not claimed) */}
      {!profile.profileLocked && !isApplicant && (
        <Alert>
          <Lock className="h-4 w-4" />
          <AlertDescription>
            Your profile is locked because your status is <strong>{profile.status}</strong>.
            Contact the administration if you need to make changes.
          </AlertDescription>
        </Alert>
      )}

      {/* Claim hint for editable applicants */}
      {isApplicant && !profile.profileLocked && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            If the administration has already created your profile, enter your <strong>CNIC</strong> in
            the Personal tab and save. If a matching record is found, you will be able to claim it.
          </AlertDescription>
        </Alert>
      )}

      {/* Caution notice for APPLICANT */}
      {isApplicant && !profile.isComplete && !profile.profileLocked && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Please complete all tabs before applying for admission. Incomplete profiles
            cannot submit applications.
          </AlertDescription>
        </Alert>
      )}

      {isApplicant && profile.isComplete && !profile.profileLocked && (
        <Alert>
          <AlertDescription>
            Your profile is complete. You can now apply for admission.
          </AlertDescription>
        </Alert>
      )}

      <ProfileTabs profile={profile} readOnly={readOnly} onSaved={loadProfile} />
    </div>
  );
}
