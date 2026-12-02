"use client";

import { useParams } from "next/navigation";
import { AssessmentForm } from "@/components/assessment-form";

export default function CourseAssessmentPage() {
  const params = useParams<{ courseId: string }>();
  return <AssessmentForm courseId={params.courseId} />;
}
