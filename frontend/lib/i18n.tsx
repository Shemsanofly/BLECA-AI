"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

const en = {
  home: "Home", courses: "Courses", roadmap: "Roadmap", tutor: "AI Tutor", admin: "Admin",
  signOut: "Sign out", login: "Log in", signup: "Create account", email: "Email",
  password: "Password", fullName: "Full name", journey: "Your learning journey",
  stepProfile: "Complete your profile", stepAssessment: "Take the skills assessment",
  stepRoadmap: "Get your AI roadmap", stepCourses: "Enrol in courses", stepTutor: "Ask the AI Tutor",
  start: "Start", done: "Done", continue: "Continue", submit: "Submit", generate: "Generate roadmap",
  ask: "Ask", enroll: "Enrol", enrolled: "Enrolled", loading: "Loading…", welcome: "Welcome",
  noAccount: "No account?", confirmEmail: "Check your email to confirm your account, then log in.",
  startingPoint: "Your starting point", level: "Level", track: "Track", focusSkills: "Focus skills",
  interests: "Interests (comma separated)", interestPlaceholder: "web development, data, AI",
  goals: "Your goals", education: "Education level", educationPlaceholder: "e.g. Diploma, Form 4, Degree",
  currentLevel: "Current level", beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced",
  language: "Language", english: "English", kiswahili: "Kiswahili", consent: "I agree that BLECA may process my learning data to personalise my experience.",
  results: "Your results", strengths: "Strengths", improve: "To improve", pendingReview: "Some written answers could not be graded yet.",
  assessmentIntro: "About 10 questions. This helps us build the right roadmap for you.",
  profileRoadmapIntro: "Your personalised plan is built from your profile and assessment.", regenerate: "Regenerate",
  staffRoles: "Your {roles} tools are on the way. Use the Admin tab to manage content.",
  allEnrolledMaterials: "My enrolled course materials", fromMaterials: "From course materials", generalGuidance: "General guidance",
  practice: "Practice", tutorPlaceholder: "Ask a question…", noEnrolledCourses: "Enrol in a course to ask questions about its materials.",
  approveAndIndex: "Approve and index",
  assignRole: "Assign role", userId: "User ID", role: "Role", roleAssigned: "Role assigned",
  roleMentor: "Mentor", roleInstructor: "Instructor", roleLearner: "Learner", roleAdmin: "Administrator",
  courseManagement: "Manage courses", courseManagementIntro: "Create draft courses, edit their lessons, and upload course materials.",
  createCourse: "Create course", existingCourses: "Your courses", selectCourse: "Select a course to edit",
  courseTitle: "Course title", courseDescription: "Course description", courseLevel: "Course level",
  courseLanguage: "Course language", saveCourse: "Save course details", addModule: "Add module",
  modules: "Modules", publishedReadOnly: "Published course structure is read-only. Uploads can still be added.",
  moduleName: "Module title", saveModule: "Save module", addLesson: "Add lesson", lessonName: "Lesson title",
  lessonContent: "Lesson content", saveLesson: "Save lesson", materials: "Learning materials",
  uploadMaterial: "Upload PDF", materialName: "Material title", choosePdf: "Choose a PDF file",
  noCoursesYet: "No courses yet. Create a draft course to begin.", managerNotAuthorized: "Course management is available to instructors and admins.",
  draft: "Draft", published: "Published", archived: "Archived", publishCourse: "Publish course",
  onlyDraftPublish: "Admins can publish a draft after it has a module and at least one lesson with content.",
  approved: "Approved and indexed", waitingApproval: "Waiting for approval", saved: "Changes saved",
  courseCreated: "Draft course created", moduleAdded: "Module added", lessonAdded: "Lesson added",
  materialUploaded: "PDF uploaded", materialIndexed: "Material approved and indexed", coursePublished: "Course published",
  progress: "Progress", lessons: "lessons", backToCourses: "Back to courses", completed: "Completed",
  noLessons: "This course has no lessons yet.", noLessonContent: "No lesson content has been added yet.",
  saving: "Saving…", markComplete: "Mark complete", courseLoadError: "Could not load this course.",
  progressSaveError: "Could not save lesson progress.",
  myCourses: "My courses", courseProgress: "{done} of {total} lessons", takeAssessment: "Take course assessment",
  assessmentNotReady: "Course assessment is not available yet.", passMark: "Pass mark: {score}%",
  bestScore: "Best score: {score}%", assessmentPassed: "Assessment passed", assessmentNotPassed: "Assessment not passed yet",
  courseCompleted: "Course completed", courseInProgress: "In progress",
  courseAssessment: "Course assessment", assessmentAuthoringHelp: "Add multiple-choice questions. Learners need the pass mark and all lessons completed to finish the course.",
  courseAssessmentIntro: "Answer the questions to check your understanding of this course.", completeLessonsForCourse: "Complete all course lessons to finish the course.",
  assessmentTitle: "Assessment title", passMarkPercent: "Pass mark (%)", questionNumber: "Question {number}",
  singleChoice: "Single correct answer", multipleChoice: "Select all correct answers", questionPrompt: "Question",
  correctAnswer: "Mark correct answer", answerOption: "Option {number}", questionPoints: "Points",
  removeQuestion: "Remove question", addQuestion: "Add question", saveAssessment: "Save assessment", assessmentSaved: "Assessment saved",
} as const;

type Dictionary = Record<keyof typeof en, string>;
const sw: Dictionary = {
  home: "Nyumbani", courses: "Kozi", roadmap: "Ramani", tutor: "Mkufunzi wa AI", admin: "Msimamizi",
  signOut: "Toka", login: "Ingia", signup: "Fungua akaunti", email: "Barua pepe",
  password: "Nenosiri", fullName: "Jina kamili", journey: "Safari yako ya kujifunza",
  stepProfile: "Kamilisha wasifu wako", stepAssessment: "Fanya tathmini ya ujuzi",
  stepRoadmap: "Pata ramani yako ya AI", stepCourses: "Jiunge na kozi", stepTutor: "Muulize Mkufunzi wa AI",
  start: "Anza", done: "Imekamilika", continue: "Endelea", submit: "Wasilisha", generate: "Tengeneza ramani",
  ask: "Uliza", enroll: "Jiunge", enrolled: "Umejiunga", loading: "Inapakia…", welcome: "Karibu",
  noAccount: "Huna akaunti?", confirmEmail: "Angalia barua pepe yako ili kuthibitisha akaunti, kisha uingie.",
  startingPoint: "Mahali pa kuanzia", level: "Kiwango", track: "Mkondo", focusSkills: "Ujuzi wa kuzingatia",
  interests: "Unachopenda (tenganisha kwa koma)", interestPlaceholder: "utengenezaji wa tovuti, data, AI",
  goals: "Malengo yako", education: "Kiwango cha elimu", educationPlaceholder: "mf. Diploma, Kidato cha Nne, Shahada",
  currentLevel: "Kiwango chako", beginner: "Mwanzo", intermediate: "Wastani", advanced: "Juu",
  language: "Lugha", english: "Kiingereza", kiswahili: "Kiswahili", consent: "Ninakubali BLECA ichakate data yangu ya kujifunza ili kubinafsisha huduma yangu.",
  results: "Matokeo yako", strengths: "Nguvu zako", improve: "Ya kuboresha", pendingReview: "Baadhi ya majibu ya maandishi bado hayajawekewa alama.",
  assessmentIntro: "Takriban maswali 10. Hii itatusaidia kukuandalia ramani inayokufaa.",
  profileRoadmapIntro: "Mpango wako binafsi unatokana na wasifu na tathmini yako.", regenerate: "Tengeneza upya",
  staffRoles: "Zana za {roles} zinakuja. Tumia kichupo cha Usimamizi kusimamia maudhui.",
  allEnrolledMaterials: "Nyenzo za kozi nilizojiunga nazo", fromMaterials: "Kutoka kwenye nyenzo za kozi", generalGuidance: "Mwongozo wa jumla",
  practice: "Mazoezi", tutorPlaceholder: "Uliza swali…", noEnrolledCourses: "Jiunge na kozi ili kuuliza maswali kuhusu nyenzo zake.",
  approveAndIndex: "Idhinisha na weka kwenye faharasa",
  assignRole: "Weka jukumu", userId: "Kitambulisho cha mtumiaji", role: "Jukumu", roleAssigned: "Jukumu limewekwa",
  roleMentor: "Mshauri", roleInstructor: "Mkufunzi", roleLearner: "Mwanafunzi", roleAdmin: "Msimamizi",
  courseManagement: "Simamia kozi", courseManagementIntro: "Tengeneza rasimu za kozi, hariri masomo na pakia nyenzo za kozi.",
  createCourse: "Tengeneza kozi", existingCourses: "Kozi zako", selectCourse: "Chagua kozi ya kuhariri",
  courseTitle: "Jina la kozi", courseDescription: "Maelezo ya kozi", courseLevel: "Kiwango cha kozi",
  courseLanguage: "Lugha ya kozi", saveCourse: "Hifadhi maelezo ya kozi", addModule: "Ongeza moduli",
  modules: "Moduli", publishedReadOnly: "Muundo wa kozi iliyochapishwa hauwezi kuhaririwa. Bado unaweza kuongeza nyenzo.",
  moduleName: "Jina la moduli", saveModule: "Hifadhi moduli", addLesson: "Ongeza somo", lessonName: "Jina la somo",
  lessonContent: "Maudhui ya somo", saveLesson: "Hifadhi somo", materials: "Nyenzo za kujifunzia",
  uploadMaterial: "Pakia PDF", materialName: "Jina la nyenzo", choosePdf: "Chagua faili la PDF",
  noCoursesYet: "Bado hakuna kozi. Tengeneza rasimu ya kozi ili kuanza.", managerNotAuthorized: "Walimu na wasimamizi pekee wanaweza kusimamia kozi.",
  draft: "Rasimu", published: "Imechapishwa", archived: "Imehifadhiwa kwenye kumbukumbu", publishCourse: "Chapisha kozi",
  onlyDraftPublish: "Wasimamizi wanaweza kuchapisha rasimu yenye moduli na angalau somo moja lenye maudhui.",
  approved: "Imeidhinishwa na kuwekwa kwenye faharasa", waitingApproval: "Inasubiri idhini", saved: "Mabadiliko yamehifadhiwa",
  courseCreated: "Rasimu ya kozi imetengenezwa", moduleAdded: "Moduli imeongezwa", lessonAdded: "Somo limeongezwa",
  materialUploaded: "PDF imepakiwa", materialIndexed: "Nyenzo imeidhinishwa na kuwekwa kwenye faharasa", coursePublished: "Kozi imechapishwa",
  progress: "Maendeleo", lessons: "masomo", backToCourses: "Rudi kwenye kozi", completed: "Imekamilika",
  noLessons: "Kozi hii bado haina masomo.", noLessonContent: "Maudhui ya somo hili bado hayajaongezwa.",
  saving: "Inahifadhi…", markComplete: "Weka kuwa limekamilika", courseLoadError: "Imeshindikana kupakia kozi hii.",
  progressSaveError: "Imeshindikana kuhifadhi maendeleo ya somo.",
  myCourses: "Kozi zangu", courseProgress: "Masomo {done} kati ya {total}", takeAssessment: "Fanya tathmini ya kozi",
  assessmentNotReady: "Tathmini ya kozi bado haipatikani.", passMark: "Alama ya kufaulu: {score}%",
  bestScore: "Alama bora: {score}%", assessmentPassed: "Tathmini imefaulu", assessmentNotPassed: "Tathmini bado haijafaulu",
  courseCompleted: "Kozi imekamilika", courseInProgress: "Inaendelea",
  courseAssessment: "Tathmini ya kozi", assessmentAuthoringHelp: "Ongeza maswali ya kuchagua. Mwanafunzi anahitaji kufikia alama ya kufaulu na kukamilisha masomo yote ili kumaliza kozi.",
  courseAssessmentIntro: "Jibu maswali ili kupima uelewa wako wa kozi hii.", completeLessonsForCourse: "Kamilisha masomo yote ya kozi ili kumaliza kozi.",
  assessmentTitle: "Jina la tathmini", passMarkPercent: "Alama ya kufaulu (%)", questionNumber: "Swali {number}",
  singleChoice: "Jibu moja sahihi", multipleChoice: "Chagua majibu yote sahihi", questionPrompt: "Swali",
  correctAnswer: "Weka alama kwenye jibu sahihi", answerOption: "Chaguo {number}", questionPoints: "Alama",
  removeQuestion: "Ondoa swali", addQuestion: "Ongeza swali", saveAssessment: "Hifadhi tathmini", assessmentSaved: "Tathmini imehifadhiwa",
};

type Lang = "en" | "sw";
export type TranslationKey = keyof typeof en;
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} });

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    const saved = localStorage.getItem("lang");
    if (saved === "en" || saved === "sw") setLangState(saved);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = (l: Lang) => { setLangState(l); localStorage.setItem("lang", l); };
  const dict = lang === "sw" ? sw : en;
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>;
}

export function useT() {
  const { lang, setLang } = useContext(Ctx);
  const dict = lang === "sw" ? sw : en;
  const t = useCallback((key: keyof typeof en) => dict[key], [dict]);
  return { t, lang, setLang };
}
