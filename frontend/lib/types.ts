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
export type IngestStatus = "pending" | "processing" | "ready" | "failed";
export interface ManagedMaterial {
  id: string; title: string; mime_type: string | null; is_approved: boolean;
  ingest_status: IngestStatus; ingest_error: string | null; uploaded_by: string | null; created_at: string;
}
export interface ManagedCourse {
  id: string; title: string; description: string | null; level: string | null; language: "en" | "sw";
  status: "draft" | "published" | "archived"; created_by: string | null;
  modules: CourseModule[]; learning_materials: ManagedMaterial[];
}
export interface RoadmapItem { position: number; reason: string; status: string; courses: { id: string; title: string; level: string | null } }
export interface Roadmap { id: string; version: number; rationale: string; roadmap_items: RoadmapItem[] }
export interface ProfileAnalysis { summary: string; suggested_level: string; recommended_track: string; focus_skills: string[] }
export interface TutorSource { chunk_id: string; material_id: string; material_title: string; course_id: string | null; course_title: string | null; page_number: number | null; excerpt: string }
export interface EvidenceExcerpt { rank: number; similarity: number; material_title: string; page_number: number | null; excerpt: string; above_threshold: boolean; cited: boolean }
/** How an answer was checked against course materials (see backend grounding_verdict). */
export interface TutorEvidence { verdict: "grounded" | "no_materials" | "below_threshold" | "not_supported"; threshold: number; retrieved: EvidenceExcerpt[] }
export interface TutorReply { answer: string; grounded: boolean; sources: TutorSource[]; practice_exercise: string | null; follow_ups: string[]; conversation_id: string | null; message_id: string | null; evidence?: TutorEvidence | null }
export interface TutorConversationSummary { id: string; course_id: string | null; course_title: string | null; title: string; created_at: string; last_message_at: string | null }
export interface TutorMessage { id: string; role: "user" | "assistant"; content: string; grounded: boolean; sources: TutorSource[]; practice_exercise: string | null; follow_ups: string[]; helpful: boolean | null; feedback_comment: string | null; evidence?: TutorEvidence | null; created_at: string }
export interface TutorFeedback { helpful: boolean | null; comment: string | null }
export type TutorReviewFilter = "unhelpful" | "ungrounded" | "helpful";
export interface TutorReviewItem { id: string; question: string | null; answer: string; grounded: boolean; helpful: boolean | null; comment: string | null; course_id: string | null; course_title: string | null; created_at: string }
export interface TutorReview { summary: { days: number; answers: number; ungrounded: number; rated: number; helpful: number; unhelpful: number }; items: TutorReviewItem[] }
export interface TutorConversationDetail { id: string; course_id: string | null; course_title: string | null; messages: TutorMessage[] }

export type Role = "admin" | "instructor" | "mentor" | "learner";
export interface UserSummary { id: string; full_name: string | null; email: string | null; roles: Role[] }
export interface WrittenGrade { points: number; max: number; source: "auto" | "ai" | "staff" | "pending"; comment: string | null }
export interface ReviewSummary { id: string; learner_name: string; assessment_title: string; assessment_type: string | null; score: number | null; submitted_at: string; reviewed_at: string | null; needs_review: boolean }
export interface ReviewQuestion { id: string; type: "mcq" | "multi" | "short" | "code"; prompt: string; points: number; skill: string | null; answer: unknown; reference_answer: unknown; grade: WrittenGrade | null }
export interface ReviewDetail extends ReviewSummary { questions: ReviewQuestion[] }
export interface MentorSession { id: string; assignment_id: string; scheduled_at: string; notes: string | null }
export interface MentorProfile { user_id: string; bio: string | null; expertise: string[]; capacity: number; is_active: boolean }
export interface Mentee { assignment_id: string; started_at: string | null; learner_id: string; full_name: string; email: string | null; goals: string | null; interests: string[]; courses_active: number; courses_completed: number; sessions: MentorSession[] }
export interface MyMentor { assignment_id: string; started_at: string | null; mentor_id: string; full_name: string; email: string | null; bio: string; expertise: string[]; sessions: MentorSession[] }
export interface MentorSuggestion { mentor_id: string; full_name: string; bio: string; expertise: string[]; active_mentees: number; capacity: number; match_score: number }
export interface Mentorship { id: string; status: string; started_at: string | null; learner_id: string; learner_name: string; mentor_id: string; mentor_name: string }
export interface Certificate { code: string; status: "issued" | "revoked"; issued_at: string | null; course_id: string; course_title: string; learner_name: string }
export type NotificationKind = "review_completed" | "mentor_assigned" | "mentee_assigned" | "session_scheduled" | "mentorship_ended" | "certificate_issued";
export interface AppNotification { id: string; kind: NotificationKind; params: Record<string, string | number | null>; link: string | null; read_at: string | null; created_at: string }
export interface NotificationList { items: AppNotification[]; unread: number; email_enabled: boolean; email_notifications: boolean }
export interface WrittenFeedback { prompt: string; answer: unknown; max: number; points: number | null; source: string | null; comment: string | null }
export interface ResultItem { id: string; assessment_title: string; assessment_type: "placement" | "quiz" | "assignment" | null; course_id: string | null; course_title: string | null; score: number | null; pass_mark: number | null; passed: boolean | null; submitted_at: string; needs_review: boolean; reviewed_at: string | null; written: WrittenFeedback[] }
export interface CourseAnalytics {
  course_id: string; title: string; status: ManagedCourse["status"];
  enrolled: number; started: number; completed: number; completion_rate: number; average_progress: number; lesson_count: number;
  weekly: { week_start: string; enrolled: number; completed: number }[];
  lessons: { id: string; title: string; module_title: string; completed: number; percent: number }[];
  quiz: {
    title: string; pass_mark: number; attempts: number; learners_attempted: number; learners_passed: number; pass_rate: number;
    average_best_score: number | null;
    questions: { id: string; prompt: string; position: number; answered: number; correct: number; percent_correct: number }[];
  } | null;
  generated_at: string;
}
