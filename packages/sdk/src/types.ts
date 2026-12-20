// Stable fields used by the JavaScript client. Responses can include additional
// fields when a server or workspace has optional features enabled.
export type ActiveWorkspace = {
  id: string;
  name: string;
  slug: string;
  role: string;
  permissions: string[];
};

export type Project = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};
export type ProjectCounts = Record<"tests" | "suites" | "testCases" | "releases" | "requirements", number>;
export type ProjectList = { projects: (Project & { counts: ProjectCounts })[]; unassigned: ProjectCounts };
export type ProjectCreate = { name: string; description?: string };
export type ProjectUpdate = Partial<ProjectCreate>;
export type ProjectResponse = { project: Project };
export type ProjectMove = {
  projectId: string | null;
  flowIds?: string[];
  suiteIds?: string[];
  testCaseIds?: string[];
  releaseIds?: string[];
  requirementIds?: string[];
  includeSuiteTests?: boolean;
  includeLinkedCases?: boolean;
};
export type ProjectMoveResult = { moved: ProjectCounts; skipped: Pick<ProjectCounts, "tests" | "testCases"> };

export type ImportOptions = {
  framework?:
    | "junit"
    | "pest"
    | "phpunit"
    | "playwright"
    | "cypress"
    | "vitest"
    | "jest"
    | "mocha"
    | "appium"
    | "custom";
  /** Use the same ID for retries of this exact upload. Use a new ID for a fresh execution. */
  reportId?: string;
  generationId?: string;
  suiteName?: string;
  environment?: string;
  browser?: string;
  targetUrl?: string;
} & ({ projectId?: string; projectName?: never } | { projectId?: never; projectName?: string });
export type ImportStep = {
  title?: string;
  status?: "passed" | "failed" | "skipped" | "pending";
  duration?: number;
  action?: string;
  selector?: string;
  errorMessage?: string;
};
export type ImportAttempt = {
  status: "passed" | "failed" | "error";
  duration?: number;
  message?: string;
  type?: string;
  text?: string;
};
export type ImportTest = {
  title: string;
  status: "passed" | "failed" | "skipped" | "error" | "timedOut";
  testId?: string;
  suitePath?: string[];
  classname?: string;
  dataset?: string;
  file?: string;
  line?: number;
  assertions?: number;
  duration?: number;
  timestamp?: string;
  properties?: { name: string; value: string }[];
  issues?: { kind: "failure" | "error"; message?: string; type?: string; text?: string }[];
  attempts?: ImportAttempt[];
  steps?: ImportStep[];
  retries?: number;
  errorMessage?: string;
  errorStack?: string;
  stdout?: string;
  stderr?: string;
};
export type JUnitImportPayload = ImportOptions & { format: "junit"; xml: string };
export type JsonImportPayload = ImportOptions & { format?: "json"; schemaVersion?: 1; results: ImportTest[] };
export type ImportPayload = JUnitImportPayload | JsonImportPayload;
export type ReportPlacement = {
  projectId: string | null;
  adoptedSuite: boolean;
  adoptedTests: number;
  testsInOtherProjects: number;
};
export type ImportedReportSummary = {
  id: string;
  reportId: string;
  framework: string;
  format: "json" | "junit";
  status: string;
  summary: Record<"total" | "passed" | "failed" | "error" | "skipped", number>;
  runIds: string[];
  createdAt: string;
};
export type ReportBatch = { id: string; label: string; createdAt: string; runCount: number };

export type FlowStep = {
  id?: string;
  action: string;
  selector?: string;
  value?: string;
  [field: string]: unknown;
};
export type FlowSummary = {
  id: string;
  name: string;
  projectId: string | null;
  source: string;
  stepCount: number;
  createdAt: string;
};
export type FlowDetail = FlowSummary & { steps: string; healedMap: Record<string, string> };

export type RunDispatch = {
  browser?: "chromium" | "firefox" | "webkit";
  locationId?: string;
} & ({ environmentId: string; targetUrl?: never } | { environmentId?: never; targetUrl: string });

export type Run = {
  id: string;
  flowId: string;
  suiteId: string | null;
  flow: { name: string };
  status: string;
  environment: string;
  browser: string;
  targetUrl: string;
  createdAt: string;
  finishedAt: string | null;
  duration: number | null;
};
export type QualityVerdict = {
  status: "pending" | "passed" | "failed";
  terminal: boolean;
  rootRunId: string;
  effectiveRunId: string;
  reasons: string[];
  attempt: number;
  attempts: number;
  quarantined: boolean;
};
export type RunDetail = Run & {
  qualityVerdict: QualityVerdict;
  stepResults: { id: string; status: string; stepIndex: number; errorMessage: string | null }[];
};
export type RunAnalyticsBucket = {
  date: string;
  passed: number;
  failed: number;
  error: number;
  avgDuration: number;
};
export type Artifact = {
  id: string;
  category: string;
  mimeType: string;
  byteSize: number;
  downloadUrl: string;
  metadata: unknown;
};

export type Suite = {
  id: string;
  name: string;
  description: string | null;
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
};
export type SuiteDetail = Suite & {
  suiteFlows: { flowId: string; position: number; flow: FlowSummary }[];
  testCases: { id: string; title: string; priority: string; status: string }[];
  runs: Run[];
  schedules: Schedule[];
};
export type Schedule = {
  id: string;
  suiteId: string;
  name: string | null;
  active: boolean;
  targetUrl: string;
  environmentId: string | null;
  browser: string;
  intervalMinutes: number;
  nextRunAt: string;
  lastRunAt: string | null;
};
export type ScheduleCreate = RunDispatch & { name?: string; intervalMinutes: number };
export type ScheduleUpdate = Partial<ScheduleCreate> & { active?: boolean };

export type EnvironmentCreate = { name: string; label: string; baseUrl: string; isDefault?: boolean };
export type Environment = EnvironmentCreate & {
  id: string;
  isDefault: boolean;
  variableCount: number;
  createdAt: string;
  updatedAt: string;
};
export type EnvironmentVariable = {
  id: string;
  key: string;
  isSecret: boolean;
  value: string | null;
  preview: string | null;
  createdAt: string;
  updatedAt: string;
};
