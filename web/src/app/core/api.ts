/** The types of the HTTP API of boussole-server, one for each of its views. */

export type SessionKind = 'lesson' | 'review' | 'exam';
export type Verdict = 'correct' | 'partly' | 'wrong';

export interface CourseSummary {
  id: string;
  name: string;
  lang: string;
  description: string | null;
  planned: number;
  written: number;
  finished: number;
  /** When the learner last answered or finished something here, ISO 8601. */
  lastStudied: string | null;
  resume: ResumePoint | null;
  /** The languages the track exists in; {@link lang} is the one shown. */
  languages: string[];
  /** A track shipped inside Boussole: shown apart, and it earns no experience. */
  builtIn: boolean;
  /** The built-in guide a new Boussole opens on, shown beside the session to resume. */
  starter: boolean;
  /** Its place in the palette of the tracks, from 0 (shared/subject-color.ts): given once, then kept. */
  color: number;
  /** Its field of knowledge (`domain` of subject.yaml), when it says. */
  domain: string | null;
  /** Its chapters in order, for the ribbon of the home page. */
  chapters: ChapterSummary[];
}

/** A chapter of a track in the list: its sessions planned and finished; `current` holds the session to resume. */
export interface ChapterSummary {
  title: string;
  planned: number;
  finished: number;
  current: boolean;
}

/** The session to resume in a subject: the one in progress, or else the next one. */
export interface ResumePoint {
  id: string;
  title: string;
  kind: SessionKind;
  duration: number;
  chapterTitle: string;
  /** How many of its questions the learner has answered, out of all. */
  answered: number;
  questions: number;
}

export interface Course {
  id: string;
  name: string;
  /** The language the track is followed in, one of its {@link languages}. */
  lang: string;
  languages: string[];
  description: string | null;
  sourcesDir: string;
  chapters: Chapter[];
  lexicon: LexiconTerm[];
  resume: ResumePoint | null;
  authors: Credit[];
  contributors: Credit[];
  writtenWith: Writer[];
  /** How demanding it is (discovery … research) and its field, when the track says. */
  level: string | null;
  domain: string | null;
  score: TrackScore;
}

/** The points of a track: earned, missed for good, out of all it gives. */
export interface TrackScore {
  earned: number;
  missed: number;
  possible: number;
}

export interface Chapter {
  id: string;
  title: string;
  /** The chapters it waits for, those another path gives left out: what the map draws. */
  after: string[];
  /** Those of them not finished yet: guided mode opens the chapter once they are, free mode advises them. */
  waitingFor: ChapterWait[];
  sessions: SessionEntry[];
}

/** A chapter to finish first: its title, and the session of it to go on with. */
export interface ChapterWait {
  id: string;
  title: string;
  next: string | null;
}

export interface SessionEntry {
  id: string;
  title: string;
  kind: SessionKind;
  duration: number;
  goal: string;
  written: boolean;
  finished: boolean;
  /** The sessions of its chapter it needs, finished or not: what the map of the chapter draws. */
  after: string[];
  /** Its questions (those asked again included), how many the learner answered, how many right. */
  questions: number;
  answered: number;
  right: number;
  /** The stars of the first answers to its own questions that earn points, out of 3 for each of them. */
  stars: number;
  possibleStars: number;
  /** Its prerequisites not finished yet: guided mode opens it once they are, free mode advises them. */
  waitingFor: Prerequisite[];
}

/** A session to finish first: of this track (its title) or of another (its full ID as title). */
export interface Prerequisite {
  subject: string;
  session: string;
  title: string;
}

export interface LexiconTerm {
  id: string;
  term: string;
  aliases: string[];
  definition: string;
  see: string[];
}

/** Who wrote, revised or translated a session: an AI ({@link model}, {@link tool}) or a person ({@link name}). */
export interface Authorship {
  model: string | null;
  tool: string | null;
  name: string | null;
  /** 2026-10-21, or null. */
  date: string | null;
  role: 'wrote' | 'revised' | 'translated';
}

/** An author or a contributor of a track. */
export interface Credit {
  name: string;
  organisation: boolean;
  role: string | null;
  url: string | null;
}

/** A model or a person, and how many sessions of the track they wrote. */
export interface Writer {
  who: string;
  model: boolean;
  sessions: number;
}

export interface Session {
  subject: string;
  /** The language the session is shown in, one of the {@link languages} of its track. */
  lang: string;
  languages: string[];
  id: string;
  title: string;
  kind: SessionKind;
  duration: number;
  goal: string;
  chapterId: string;
  chapterTitle: string;
  file: string;
  objectives: string[];
  prerequisites: string[];
  sources: { path: string; page: number | null }[];
  parts: SessionPart[];
  /** Kept in view beside the steps: those the session names, then those it writes. */
  landmarks: LandmarkBlockView[];
  questionMinutes: number;
  previous: string | null;
  next: string | null;
  writtenBy: Authorship[];
  /** False when the track shows its code in black and white, as its exam prints it. */
  codeColors: boolean;
}

export interface SessionPart {
  kind: 'text' | 'warmup' | 'notion' | 'checkpoint' | 'practice';
  id: string | null;
  title: string | null;
  blocks: BlockView[];
}

export type BlockView =
  | ProseBlockView
  | ExampleBlockView
  | LandmarkBlockView
  | WalkthroughBlockView
  | RecallBlockView
  | CalloutBlockView
  | VideoBlockView
  | PdfBlockView
  | LinkBlockView
  | ProjectBlockView
  | GraphBlockView
  | PlaneBlockView
  | AlgorithmBlockView
  | McqBlockView
  | ExerciseBlockView
  | MissingRefBlockView;

/**
 * A block that takes time to read: its minutes at a normal pace, unrounded, so that a step adds up
 * its blocks (`learn/step-time.ts`). A question has its minutes too.
 */
export interface TimedBlock {
  minutes: number;
}

export interface ProseBlockView {
  type: 'prose';
  markdown: string;
  /** As for a {@link TimedBlock}; absent on a piece the interface cuts from a text, already counted in it. */
  minutes?: number;
}

export interface ExampleBlockView extends TimedBlock {
  type: 'example';
  label: string;
  blocks: BlockView[];
}

/** What the track keeps coming back to: shown in place, and kept in view beside the steps. */
export interface LandmarkBlockView extends TimedBlock {
  type: 'landmark';
  id: string;
  title: string;
  blocks: BlockView[];
}

/** An explanation shown one stage at a time: each stage a state, and the move that leads to it. */
export interface WalkthroughBlockView extends TimedBlock {
  type: 'walkthrough';
  title: string;
  stages: WalkthroughStageView[];
}

export interface WalkthroughStageView {
  title: string;
  blocks: BlockView[];
}

export interface RecallBlockView extends TimedBlock {
  type: 'recall';
  blocks: BlockView[];
}

export interface CalloutBlockView extends TimedBlock {
  type: 'callout';
  kind: 'note' | 'tip' | 'warning' | 'beyond';
  blocks: BlockView[];
}

/** A video from YouTube ({@link youtubeId}) or a file of the sources ({@link path}); the other is null. */
export interface VideoBlockView {
  type: 'video';
  label: string;
  youtubeId: string | null;
  path: string | null;
  start: number | null;
  end: number | null;
}

/** A web page cited by the course, opened beside the text. */
export interface LinkBlockView {
  type: 'link';
  label: string;
  url: string;
}

/** Files to work on in the learner's own editor, in `cursus/projects/<folder>/` of the track. */
export interface ProjectBlockView {
  type: 'project';
  label: string;
  folder: string;
}

/** What Boussole learned of a web page: may it show beside the text, and its title. */
export interface PagePreview {
  reachable: boolean;
  embeddable: boolean;
  title: string | null;
}

/** A small graph drawn by Boussole; places are in grid units, one unit between neighbours. */
/** Pseudo-code, one line per step; the interface numbers the lines. */
export interface AlgorithmBlockView extends TimedBlock {
  type: 'algorithm';
  /** Empty when the algorithm has no title. */
  label: string;
  /** {@code text} may hold $…$ and end with a comment after // or ▷. */
  lines: { depth: number; text: string }[];
}

export interface GraphBlockView extends TimedBlock {
  type: 'graph';
  label: string;
  nodes: GraphNodeView[];
  edges: GraphEdgeView[];
  width: number;
  height: number;
}

export interface GraphNodeView {
  id: string;
  /** Its label, or else its ID. */
  text: string;
  x: number;
  y: number;
  emphasized: boolean;
}

export interface GraphEdgeView {
  from: string;
  to: string;
  directed: boolean;
  label: string | null;
  emphasized: boolean;
}

/** A plane with its axes, in the units of the axes: Boussole draws it (plane-drawing.ts). */
export interface PlaneBlockView extends TimedBlock {
  type: 'plane';
  label: string;
  x: PlaneRangeView;
  y: PlaneRangeView;
  xLabel: string | null;
  yLabel: string | null;
  points: { text: string; x: number; y: number; emphasized: boolean }[];
  segments: { x1: number; y1: number; x2: number; y2: number; arrow: boolean; label: string | null; emphasized: boolean }[];
  /** A rectangle comes as its four corners. */
  shapes: { corners: { x: number; y: number }[]; label: string | null; emphasized: boolean }[];
  /** y = slope·x + intercept, or x = intercept when vertical; the label is the equation when the author gave none. */
  lines: { slope: number; intercept: number; vertical: boolean; label: string; emphasized: boolean }[];
}

export interface PlaneRangeView {
  from: number;
  to: number;
}

export interface PdfBlockView {
  type: 'pdf';
  label: string;
  path: string;
  page: number | null;
}

export interface QuestionHints {
  total: number;
  revealed: BlockView[][];
}

export interface QuestionProgress {
  attempts: number;
  solved: boolean;
  lastVerdict: Verdict | null;
  /** In a lesson, the verdict of the answer already given in it: that answer is final. */
  answeredHere: Verdict | null;
  /** The stars of that answer, out of 3. */
  answeredStars: number | null;
}

interface QuestionView {
  id: string;
  statement: BlockView[];
  minutes: number;
  hints: QuestionHints;
  progress: QuestionProgress;
  reused: boolean;
  /** A guess of the warmup: it earns nothing and is not counted in first try. */
  hook: boolean;
}

export interface McqBlockView extends QuestionView {
  type: 'mcq';
  multiple: boolean;
  choices: string[];
  /** The indexes of choices in the order they are shown; answers keep the indexes of choices. */
  order: number[];
}

export interface ExerciseBlockView extends QuestionView {
  type: 'exercise';
  exerciseType: 'numeric' | 'text' | 'fill' | 'order' | 'match' | 'free';
  input: ExerciseInput;
}

export interface MissingRefBlockView {
  type: 'missingRef';
  id: string;
}

export type ExerciseInput =
  | { kind: 'number'; unit: string | null }
  | { kind: 'text' }
  | { kind: 'fill'; gaps: FillGapInput[] }
  | { kind: 'order'; items: string[] }
  | { kind: 'match'; lefts: string[]; rights: string[] }
  | { kind: 'free'; paper: boolean; rubric: boolean }
  | { kind: 'unreadable' };

export interface FillGapInput {
  number: number;
  kind: 'text' | 'number' | 'choice';
  options: string[] | null;
  unit: string | null;
}

export type AttemptRequest =
  | { kind: 'choices'; picked: number[] }
  | { kind: 'value'; value: string }
  | { kind: 'gaps'; values: Record<number, string> }
  | { kind: 'order'; items: string[] }
  | { kind: 'match'; pairs: Record<string, string> }
  | { kind: 'selfGrade'; grade: 'got_it' | 'partly' | 'not_yet' }
  | { kind: 'rubric'; met: number[] };

export interface CheckedItem {
  key: string;
  correct: boolean;
  feedback: string | null;
}

export interface AttemptResult {
  verdict: Verdict;
  items: CheckedItem[];
  progress: QuestionProgress;
  /** The correction, shown right after the answer (at the end of an exam). */
  solution: RevealedSolution;
  /** What the answer was worth, out of what it could earn, before the occasion and the level of the track. */
  earned: number;
  possible: number;
  pointsGained: number;
  /** How well the answer did, out of 3: the share of what it could earn. */
  stars: number;
}

/** A rank: its tier, its division (5 to 1, 0 at the top), its level, and where its division starts and ends. */
export interface Rank {
  tier: string;
  division: number;
  level: number;
  intoLevel: number;
  levelSize: number;
  divisionFrom: number;
  nextAt: number;
  /** What the culture still asks to rise above, when the points alone would. */
  specialtiesMissing: number;
  criticalThinkingMissing: boolean;
}

export interface FieldStanding {
  domain: string;
  points: number;
  specialty: Rank;
}

/** An achievement: the value counted, the levels reached, and the value each level asks. */
export interface AchievementProgress {
  id: string;
  value: number;
  level: number;
  thresholds: number[];
}

/** What the learner keeps for good. */
export interface Records {
  bestStreak: number;
  sessionsFinished: number;
  flawlessSessions: number;
  firstTryRight: number;
  firstTryAnswered: number;
}

/** A division of a ladder: its tier, its number (5 to 1; 0 for the top tier), where it starts, its first level. */
export interface LadderStep {
  tier: string;
  division: number;
  from: number;
  firstLevel: number;
}

export interface Ladders {
  culture: LadderStep[];
  specialty: LadderStep[];
}

/** Points, the culture rank, the specialty in each field, the streak of days, the records, and the divisions around. */
export interface StudyStats {
  points: number;
  culture: Rank;
  fields: FieldStanding[];
  streakDays: number;
  studiedToday: boolean;
  records: Records;
  route: LadderStep[];
}

export interface RevealedHint {
  number: number;
  total: number;
  blocks: BlockView[];
}

export type ExpectedAnswer =
  | { kind: 'choices'; choices: { correct: boolean; feedback: string | null }[] }
  | { kind: 'value'; value: string }
  | { kind: 'gaps'; values: Record<string, string> }
  | { kind: 'order'; items: string[] }
  | { kind: 'pairs'; pairs: [string, string][] }
  | { kind: 'rubric'; criteria: RubricCriterion[] }
  | { kind: 'nothing' };

/** What an exam corrector would check in a free exercise, and what it weighs. */
export interface RubricCriterion {
  text: string;
  weight: number;
}

export interface RevealedSolution {
  blocks: BlockView[];
  expected: ExpectedAnswer;
}

export interface ServerInfo {
  name: string;
  version: string;
  language: string | null;
  /** From config.yaml: a lesson lets the learner go on without answering its questions. */
  freeNavigation: boolean;
}

/** What a device may do once paired: everything, or read without answering. */
export type DeviceAccess = 'full' | 'read-only';

/** This device as the computer sees it: by the name the network knows it by, never one it gives itself. */
export interface PairingDevice {
  name: string;
  address: string;
  access: DeviceAccess;
}

/** A request to be paired: {@link code} shows on this device, the owner accepts it on the computer. */
export interface PairingRequestMade {
  id: string;
  code: string;
  name: string;
  address: string;
  expiresAt: string;
}

export interface PairingStatus {
  state: 'pending' | 'accepted' | 'denied' | 'expired';
  device: PairingDevice | null;
}

/** A way to reach a language model: its preset, and whether it needs a key. */
export interface AssistantPreset {
  id: string;
  baseUrl: string | null;
  needsKey: boolean;
}

/** How the Aside is set up, and what it spent today. The key itself never comes back. */
export interface AssistantSettings {
  configured: boolean;
  provider: string;
  baseUrl: string | null;
  model: string | null;
  strongModel: string | null;
  hasKey: boolean;
  dailyLimit: number;
  usedToday: number;
  presets: AssistantPreset[];
}

/** {@code apiKey}: null keeps the key, an empty text removes it. */
export interface AssistantSettingsUpdate {
  provider: string;
  baseUrl: string | null;
  model: string;
  strongModel: string | null;
  dailyLimit: number;
  apiKey: string | null;
}

export interface AssistantMessage {
  role: 'learner' | 'assistant';
  text: string;
}

export interface AssistantRequest {
  screen: number;
  question: string;
  stepByStep: boolean;
  history: AssistantMessage[];
  /** The learner's answer to a practice question, when the request follows it: question is then empty. */
  practiceAttempt?: PracticeAttempt | null;
  /** The learner's answers to the questions of the session kept in this browser, drafts included. */
  answers?: LearnerAnswer[];
}

/** The learner's answer to a question of the session, in readable text: the choices' texts, the gaps' values, the text written. */
export interface LearnerAnswer {
  question: string;
  answer: string;
}

/** A practice question as the learner answered it; {@code verification}: asks one more question to check they got it. */
export interface PracticeAttempt {
  statement: string;
  choices: string[];
  correct: number[];
  picked: number[];
  verification: boolean;
}

/** A question to practise, without points: the right choices come with it and are checked on this device. */
export interface PracticeQuestion {
  statement: string;
  choices: string[];
  correct: number[];
  explanation: string;
}

export interface AssistantAnswer {
  blocks: BlockView[];
  rawText: string;
  practice: PracticeQuestion | null;
  usage: { input: number; output: number; usedToday: number; dailyLimit: number };
  limitReached: boolean;
}

/** A stretch of free time, times as 19:30. */
export interface CapSlot {
  start: string;
  end: string;
}

export interface CapExam {
  day: string;
  start: string;
  end: string;
}

/** How long the learner takes on the lessons of a track, against the time planned. */
export interface CapPace {
  factor: number;
  measured: number;
  forced: boolean;
}

export type ExamImportance = 'key' | 'useful' | 'none';

/** A session left before an exam: {@code minutes} at the learner's pace, {@code planned} as the plan says. */
export interface CapSession {
  subject: string;
  id: string;
  title: string;
  chapter: string;
  kind: 'lesson' | 'review' | 'exam';
  planned: number;
  minutes: number;
  importance: ExamImportance;
  trunk: boolean;
  opens: string | null;
}

/** A track with an exam ahead: {@code trunkPlaced} of its {@code trunkLeft} essential sessions left fit before it, {@code shortfall} minutes are missing for the others. */
export interface CapTrack {
  subject: string;
  name: string;
  lang: string;
  exam: CapExam;
  confidence: number;
  pace: CapPace;
  trunkPlaced: number;
  trunkLeft: number;
  shortfall: number;
}

export interface CapDay {
  day: string;
  free: CapSlot[];
  freeMinutes: number;
  plannedMinutes: number;
  items: { session: CapSession; start: string }[];
  exams: string[];
}

export interface CapLater {
  subject: string;
  sessions: CapSession[];
  outOfExam: { chapter: string; sessions: number }[];
  waiting: { title: string; missing: number } | null;
}

export interface CapNotice {
  missed: string[];
  changes: { session: CapSession; from: string; to: string | null }[];
}

export interface CapOffer {
  session: CapSession;
  day: string;
  slot: CapSlot;
}

export interface CapTrackSettings {
  subject: string;
  name: string;
  lang: string;
  exam: CapExam | null;
  confidence: number;
  pace: CapPace;
  chapters: { id: string; title: string; planned: ExamImportance; learner: ExamImportance | null }[];
}

/**
 * The Heading (le Cap): the sessions of each day until the exams. It plans once an exam date is
 * ahead ({@code active}); its settings come either way. {@code weekday} 1 is Monday.
 */
export interface Cap {
  active: boolean;
  today: string;
  tracks: CapTrack[];
  days: CapDay[];
  later: CapLater[];
  notice: CapNotice | null;
  offer: CapOffer | null;
  week: { weekday: number; slots: CapSlot[] }[];
  exceptions: { day: string; slots: CapSlot[] }[];
  settings: CapTrackSettings[];
}

/** A question of the review, named by its track and the session that holds it. */
export interface ReviewQuestion {
  subject: string;
  subjectName: string;
  lang: string;
  session: string;
  sessionTitle: string;
  id: string;
  minutes: number;
  /** A right answer takes the question out of the review. */
  lastTime: boolean;
}

/** A question answered in the series of the day. */
export interface ReviewAnswered {
  question: ReviewQuestion;
  verdict: Verdict;
  stars: number;
}

/**
 * The review of the day: the series, what is {@code answered} and what is {@code left} (nothing once
 * it is done), whether {@code another} could follow today, the day a question answered now comes back
 * ({@code returns}), and when nothing is due, the next day with questions.
 */
export interface Review {
  answered: ReviewAnswered[];
  left: ReviewQuestion[];
  another: boolean;
  returns: string;
  nextDay: string | null;
  tracks: { id: string; name: string; lang: string; reviewed: boolean }[];
}
