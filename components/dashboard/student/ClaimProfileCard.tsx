// ============================================
// ClaimProfileCard Component
// Shows when student has no student record
// Allows searching by CNIC to claim a manual profile
// ============================================

"use client";

import { useState, useTransition } from "react";
import {
  Loader2,
  AlertCircle,
  CheckCircle2,
  Search,
  UserCheck,
  Clock,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

import {
  searchByCnic,
  submitClaimRequest,
  type ClaimSearchResult,
  type ClaimStatus,
} from "@/app/(dashboard)/dashboard/student/claim/actions";

interface ClaimProfileCardProps {
  claimStatus: ClaimStatus;
}

export function ClaimProfileCard({ claimStatus }: ClaimProfileCardProps) {
  const [isPending, startTransition] = useTransition();
  const [cnic, setCnic] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<ClaimSearchResult | null>(null);
  const [noMatch, setNoMatch] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [claimSubmitted, setClaimSubmitted] = useState(false);

  // If there's already a pending claim, show status
  if (claimStatus.hasPendingClaim && claimStatus.claim) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-yellow-600" />
            Profile Claim Pending
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert className="border-yellow-200 bg-yellow-50">
            <Clock className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              Your claim request for <strong>{claimStatus.claim.targetStudentName}</strong>
              {claimStatus.claim.targetStudentCnic && (
                <> (CNIC: {claimStatus.claim.targetStudentCnic})</>
              )}{" "}
              is pending admin review. You will be notified once it&apos;s processed.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  // If claim was just submitted
  if (claimSubmitted) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Alert className="border-green-200 bg-green-50">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Claim request submitted successfully! An admin will review your request shortly.
              You will gain access to your applications once the claim is approved.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const handleSearch = () => {
    setError(null);
    setSearchResult(null);
    setNoMatch(false);

    if (!cnic || cnic.length !== 13) {
      setError("Please enter a valid 13-digit CNIC");
      return;
    }

    startTransition(async () => {
      const result = await searchByCnic(cnic);
      if (result.success) {
        if (result.data) {
          setSearchResult(result.data);
        } else {
          setNoMatch(true);
        }
      } else {
        setError(result.error);
      }
    });
  };

  const handleSubmitClaim = () => {
    if (!searchResult) return;

    startTransition(async () => {
      const result = await submitClaimRequest(searchResult.studentId);
      if (result.success) {
        setClaimSubmitted(true);
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserCheck className="h-5 w-5" />
          Claim Your Profile
        </CardTitle>
        <CardDescription>
          If the administration has already created your profile, you can claim it by entering your CNIC.
          Once approved, your applications and records will be linked to your account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2">
          <div className="flex-1 space-y-2">
            <Label htmlFor="claimCnic">CNIC (13 digits)</Label>
            <Input
              id="claimCnic"
              value={cnic}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, "").slice(0, 13);
                setCnic(val);
                setSearchResult(null);
                setNoMatch(false);
                setError(null);
              }}
              placeholder="Enter your 13-digit CNIC"
              maxLength={13}
            />
          </div>
          <div className="flex items-end">
            <Button
              type="button"
              onClick={handleSearch}
              disabled={isPending || cnic.length !== 13}
            >
              {isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Search className="mr-2 h-4 w-4" />
              )}
              Search
            </Button>
          </div>
        </div>

        {/* No match found */}
        {noMatch && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              No matching profile found for this CNIC. If you believe your profile was created by the administration,
              please contact them for assistance.
            </AlertDescription>
          </Alert>
        )}

        {/* Match found — show profile preview */}
        {searchResult && (
          <div className="rounded-lg border p-4 space-y-3">
            <h4 className="font-medium">Profile Found</h4>
            <div className="grid gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Name</span>
                <span className="font-medium">{searchResult.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">CNIC</span>
                <span className="font-mono">{searchResult.cnic}</span>
              </div>
              {searchResult.contact && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Contact</span>
                  <span>{searchResult.contact}</span>
                </div>
              )}
              {searchResult.guardianName && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Guardian</span>
                  <span>{searchResult.guardianName}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Applications</span>
                <span>{searchResult.applicationCount}</span>
              </div>
            </div>
            <Button
              className="w-full"
              onClick={() => setShowConfirmDialog(true)}
              disabled={isPending}
            >
              <UserCheck className="mr-2 h-4 w-4" />
              Claim This Profile
            </Button>
          </div>
        )}
      </CardContent>

      {/* Confirm Dialog */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Profile Claim</AlertDialogTitle>
            <AlertDialogDescription>
              You are claiming the profile for <strong>{searchResult?.fullName}</strong> (CNIC: {searchResult?.cnic}).
              <br /><br />
              An admin will review your request. Once approved, this student profile
              (including all applications and records) will be linked to your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSubmitClaim} disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit Claim
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
