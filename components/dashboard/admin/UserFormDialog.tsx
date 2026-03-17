// ============================================
// T057: UserForm Dialog Component for Create/Edit
// Following /nextjs-form-builder patterns
// Admin User Management Feature (US6)
// ============================================

"use client";

import { useState, useTransition, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  createUser,
  updateUser,
  type UserWithoutPassword,
} from "@/app/(dashboard)/dashboard/admin/users/actions";
import {
  userFormSchema,
  type UserFormInput,
  userRoles,
} from "@/lib/validations/user";

// Role display names
const roleDisplayNames: Record<string, string> = {
  ADMIN: "Admin",
  FACULTY: "Faculty",
  STUDENT: "Student",
  STAFF: "Staff",
  PARENT: "Parent",
};

interface UserFormDialogProps {
  open: boolean;
  user: UserWithoutPassword | null;
  onClose: (success?: boolean) => void;
}

export function UserFormDialog({ open, user, onClose }: UserFormDialogProps) {
  const isEditing = !!user;
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<UserFormInput>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "STUDENT",
    },
  });

  // Watch role for controlled select
  const selectedRole = watch("role");

  // Reset form when user changes
  useEffect(() => {
    if (user) {
      reset({
        name: user.name || "",
        email: user.email,
        password: "", // Don't populate password when editing
        role: user.role,
      });
    } else {
      reset({
        name: "",
        email: "",
        password: "",
        role: "STUDENT",
      });
    }
    setError(null);
  }, [user, reset]);

  const onSubmit = async (data: UserFormInput) => {
    setError(null);

    startTransition(async () => {
      try {
        if (isEditing) {
          // Update existing user (only name and email)
          const result = await updateUser({
            id: user.id,
            name: data.name,
            email: data.email,
          });

          if (!result.success) {
            setError(result.error);
            return;
          }
        } else {
          // Create new user
          if (!data.password) {
            setError("Password is required for new users");
            return;
          }

          const result = await createUser({
            name: data.name,
            email: data.email,
            password: data.password,
            role: data.role,
          });

          if (!result.success) {
            setError(result.error);
            return;
          }
        }

        onClose(true);
      } catch {
        setError("An unexpected error occurred");
      }
    });
  };

  const handleClose = () => {
    if (!isPending) {
      reset();
      setError(null);
      onClose(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit User" : "Create New User"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update user information. Password cannot be changed here."
              : "Fill in the details to create a new user account."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Error Alert */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Name Field */}
          <div className="space-y-2">
            <Label htmlFor="name">
              Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="name"
              placeholder="Enter full name"
              disabled={isPending}
              aria-invalid={errors.name ? "true" : "false"}
              aria-describedby={errors.name ? "name-error" : undefined}
              {...register("name")}
            />
            {errors.name && (
              <p id="name-error" className="text-sm text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Email Field */}
          <div className="space-y-2">
            <Label htmlFor="email">
              Email <span className="text-destructive">*</span>
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="Enter email address"
              disabled={isPending}
              aria-invalid={errors.email ? "true" : "false"}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email")}
            />
            {errors.email && (
              <p id="email-error" className="text-sm text-destructive">
                {errors.email.message}
              </p>
            )}
          </div>

          {/* Password Field - Only for new users */}
          {!isEditing && (
            <div className="space-y-2">
              <Label htmlFor="password">
                Password <span className="text-destructive">*</span>
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter password"
                disabled={isPending}
                aria-invalid={errors.password ? "true" : "false"}
                aria-describedby={errors.password ? "password-error" : "password-hint"}
                {...register("password")}
              />
              {errors.password ? (
                <p id="password-error" className="text-sm text-destructive">
                  {errors.password.message}
                </p>
              ) : (
                <p id="password-hint" className="text-sm text-muted-foreground">
                  Min 8 characters with uppercase, lowercase, and number
                </p>
              )}
            </div>
          )}

          {/* Role Field - Only for new users (role changes via separate action) */}
          {!isEditing && (
            <div className="space-y-2">
              <Label htmlFor="role">
                Role <span className="text-destructive">*</span>
              </Label>
              <Select
                value={selectedRole}
                onValueChange={(value) =>
                  setValue("role", value as (typeof userRoles)[number])
                }
                disabled={isPending}
              >
                <SelectTrigger id="role">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {userRoles.map((role) => (
                    <SelectItem key={role} value={role}>
                      {roleDisplayNames[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.role && (
                <p className="text-sm text-destructive">{errors.role.message}</p>
              )}
            </div>
          )}

          {isEditing && (
            <p className="text-sm text-muted-foreground">
              To change the user&apos;s role or reset their password, use the
              actions menu in the user list.
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isEditing ? "Saving..." : "Creating..."}
                </>
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Create User"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
