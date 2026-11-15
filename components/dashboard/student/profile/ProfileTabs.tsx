// ============================================
// T041: ProfileTabs Container Component
// US3A: Student Completes Profile
// ============================================

"use client";

import { useCallback, useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { StudentProfile } from "@/app/(dashboard)/dashboard/student/profile/actions";
import { PersonalInfoTab } from "./PersonalInfoTab";
import { ContactDetailsTab } from "./ContactDetailsTab";
import { GuardianInfoTab } from "./GuardianInfoTab";
import { AcademicRecordsTab } from "./AcademicRecordsTab";

interface ProfileTabsProps {
  profile: StudentProfile;
  readOnly: boolean;
  onSaved: () => void | Promise<void>;
}

const tabs = [
  { value: "personal", label: "Personal" },
  { value: "contact", label: "Contact" },
  { value: "guardian", label: "Guardian" },
  { value: "academicRecords", label: "Academic Records" },
] as const;

type TabKey = (typeof tabs)[number]["value"];

const isTabKey = (value: string): value is TabKey => tabs.some((t) => t.value === value);

export function ProfileTabs({ profile, readOnly, onSaved }: ProfileTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("personal");

  // After a successful save, refresh the profile, then move to the next tab.
  // Awaiting the refresh matters: inactive tabs unmount and re-read defaultValues
  // from `profile` on mount, so switching first could show stale data.
  const saveAndAdvance = useCallback(
    async (current: TabKey) => {
      await onSaved();
      const next = tabs[tabs.findIndex((t) => t.value === current) + 1];
      if (next) setActiveTab(next.value);
    },
    [onSaved]
  );

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => isTabKey(value) && setActiveTab(value)}
      className="w-full"
    >
      <TabsList className="grid w-full grid-cols-4">
        {tabs.map((tab) => {
          const isComplete = profile.tabCompletion[tab.value];
          return (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="flex items-center gap-2"
            >
              {isComplete ? (
                <CheckCircle2 className={cn("h-4 w-4 text-green-600")} />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground" />
              )}
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.label.split(" ")[0]}</span>
            </TabsTrigger>
          );
        })}
      </TabsList>

      <TabsContent value="personal">
        <PersonalInfoTab
          profile={profile}
          readOnly={readOnly}
          onSaved={() => saveAndAdvance("personal")}
        />
      </TabsContent>

      <TabsContent value="contact">
        <ContactDetailsTab
          profile={profile}
          readOnly={readOnly}
          onSaved={() => saveAndAdvance("contact")}
        />
      </TabsContent>

      <TabsContent value="guardian">
        <GuardianInfoTab
          profile={profile}
          readOnly={readOnly}
          onSaved={() => saveAndAdvance("guardian")}
        />
      </TabsContent>

      {/* Last tab: add/edit/delete stay in place (no auto-advance) */}
      <TabsContent value="academicRecords">
        <AcademicRecordsTab profile={profile} readOnly={readOnly} onSaved={onSaved} />
      </TabsContent>
    </Tabs>
  );
}
