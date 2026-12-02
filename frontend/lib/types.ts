export interface Me { id: string; email: string | null; roles: string[]; full_name: string | null; preferred_language: string }
export interface ProfileCourseProgress { id: string; title: string; status: "active" | "completed"; lesson_count: number; completed_lessons: number }
export interface ProfileState { profile: Record<string, any> | null; assessment_done: boolean; has_roadmap: boolean; courses: ProfileCourseProgress[] }
export interface Question { id: string; type: "mcq" | "multi" | "short" | "code"; prompt: string; options: { id: string; text: string }[] | null; points: number }
export interface AssessmentResult { score: number; passed?: boolean | null; course_completed?: boolean | null; pass_mark?: number | null; skills: { skill: string; percent: number; level: number }[]; feedback: string; strengths: string[]; gaps: string[]; short_answers_pending: boolean }
export interface Course { id: string; title: string; description: string | null; level: string | null; enrolled: boolean }
export interface CourseLesson { id: string; title: string; content: string | null; position: number; completed_at: string | null }
export interface CourseModule { id: string; title: string; position: number; lessons: CourseLesson[] }
export interface CourseDetail extends Omit<Course, "enrolled"> {
  language: "en" | "sw"; modules: CourseModule[]; enrollment_status: "active" | "completed";
  completed_at: string | null;
  assessment: { title: string; pass_mark: number; best_score: number | null; passed: boolean } | null;
}
export interface ManagedMaterial { id: string; title: string; mime_type: string | null; is_approved: boolean; uploaded_by: string | null; created_at: string }
export interface ManagedCourse {
  id: string; title: string; description: string | null; level: string | null; language: "en" | "sw";
  status: "draft" | "published" | "archived"; created_by: string | null;
  modules: CourseModule[]; learning_materials: ManagedMaterial[];
}
export interface RoadmapItem { position: number; reason: string; status: string; courses: { id: string; title: string; level: string | null } }
export interface Roadmap { id: string; version: number; rationale: string; roadmap_items: RoadmapItem[] }
export interface ProfileAnalysis { summary: string; suggested_level: string; recommended_track: string; focus_skills: string[] }
export interface TutorSource { chunk_id: string; material_id: string; material_title: string; course_id: string | null; course_title: string | null; page_number: number | null; excerpt: string }
export interface TutorReply { answer: string; grounded: boolean; sources: TutorSource[]; practice_exercise: string | null; conversation_id: string | null }
export interface TutorConversationSummary { id: string; course_id: string | null; course_title: string | null; title: string; created_at: string; last_message_at: string | null }
export interface TutorMessage { id: string; role: "user" | "assistant"; content: string; grounded: boolean; sources: TutorSource[]; practice_exercise: string | null; created_at: string }
export interface TutorConversationDetail { id: string; course_id: string | null; course_title: string | null; messages: TutorMessage[] }

export type Role = "admin" | "instructor" | "mentor" | "learner";
export interface UserSummary { id: string; full_name: string | null; email: string | null; roles: Role[] }
