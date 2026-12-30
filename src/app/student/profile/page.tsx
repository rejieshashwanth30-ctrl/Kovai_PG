"use client";

import { useEffect, useState } from "react";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useMarketplace } from "@/context/marketplace-context";
import { DEMO_COLLEGES } from "@/data/locations";

export default function StudentProfilePage() {
  const { currentStudent, updateStudentProfile } = useMarketplace();
  const [name, setName] = useState(currentStudent.name);
  const [email, setEmail] = useState(currentStudent.email);
  const [collegeId, setCollegeId] = useState(currentStudent.collegeId ?? "");
  const [moveInMonth, setMoveInMonth] = useState(currentStudent.moveInMonth ?? "January 2027");

  useEffect(() => {
    setName(currentStudent.name);
    setEmail(currentStudent.email);
    setCollegeId(currentStudent.collegeId ?? "");
    setMoveInMonth(currentStudent.moveInMonth ?? "January 2027");
  }, [currentStudent.id, currentStudent.name, currentStudent.email, currentStudent.collegeId, currentStudent.moveInMonth]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    updateStudentProfile({ name, email, collegeId, moveInMonth });
  }

  return (
    <StudentShell>
      <div className="max-w-xl space-y-6">
        <header className="border-b border-border pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your student details used when sending enquiries.
          </p>
        </header>

        <form onSubmit={handleSave} className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-[var(--shadow-subtle)] space-y-4">
          <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input type="email" label="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Select label="College" value={collegeId} onChange={(e) => setCollegeId(e.target.value)}>
            <option value="">Select college</option>
            {DEMO_COLLEGES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.shortName})
              </option>
            ))}
          </Select>
          <Input
            label="Target move-in month"
            value={moveInMonth}
            onChange={(e) => setMoveInMonth(e.target.value)}
          />
          <Button type="submit" size="md">
            Save profile
          </Button>
        </form>
      </div>
    </StudentShell>
  );
}
