export type Diagnostic = {
  severity: "error" | "warning";
  code: string;
  message: string;
  source?: string | undefined;
  line?: number | undefined;
  column?: number | undefined;
};

export type FeedPolicy = {
  collection: string;
  path: string;
  title?: string;
  description?: string;
};

export type SiteValue = null | boolean | number | string | SiteValue[] | { [key: string]: SiteValue };

type SiteData = { [key: string]: SiteValue };

/** Policy returned by a successful build, after defaults and domain normalization. */
export type SitePolicy = {
  site: SiteData & { basePath: string; origin?: string };
  paths: {
    content: string;
    templates: string;
    public: string;
    assets: string;
    output: string;
  };
  defaults: Array<{ index: number; match: string; values: SiteData }>;
  collections: Array<{
    name: string;
    match: string;
    direction: "asc" | "desc";
    sort: string | null;
    condition:
      | { test: "equals" | "contains"; field: string; value: SiteValue }
      | { test: "exists"; field: string }
      | null;
  }>;
  markdown: {
    extensions: Array<"tables" | "footnotes" | "strikethrough" | "autolinks">;
    raw: boolean;
    headingIds: boolean;
    excerptSeparator: string;
  };
  images: {
    widths: number[];
    formats: Array<"avif" | "gif" | "jpeg" | "png" | "webp" | "original">;
  };
  deploy: {
    nojekyll: boolean;
    requireNotFound: boolean;
    sitemap: boolean;
    feed?: FeedPolicy;
    /** Maps each canonical source route to its target. */
    redirects: Record<string, string>;
    /** Maps each configured series name to its policy. */
    pagination: Record<string, {
      collection: string;
      perPage: number;
      route: string;
      template: string;
      title?: string;
    }>;
  };
};

export type BuildResult = {
  pages: number;
  inputFiles: number;
  outputDirectory: string;
  written: number;
  replaced: number;
  kept: number;
  removed: number;
  policy: SitePolicy;
  diagnostics: Diagnostic[];
};

export type SiteWatcher = { close(): Promise<void> };

export type DevelopmentServer = {
  host: string;
  port: number;
  close(): Promise<void>;
};

export type InspectionResult = {
  target: string;
  owner: string;
  route?: string | undefined;
  source?: { path: string; digest: string } | undefined;
  template?: { name: string; digest: string; tree: string[] } | undefined;
  layers: Array<{ layer: string; rank: number; values: SiteData }>;
  origins: Array<{ path: string[]; rank: number; layer: string }>;
  rendering?: {
    attempt: number;
    state: "OPEN" | "COMMITTED" | "ABORTED";
    body?: string | undefined;
    layout?: string | undefined;
  } | undefined;
  renderings: Array<{ conversion: string; profile: string; digest: string }>;
  memberships: Array<{ collection: string; name: string; index: number }>;
  dependencies: {
    state: Array<{ state: "observed" }>;
    reason?: undefined;
    inputs: Array<{ input: string }>;
  };
  outputs: Array<{ path: string; claim: string; digest: string; medium: string }>;
  claims: Array<{ owner: string; address: string }>;
  diagnostics: Array<Diagnostic & {
    related: Array<{ source: string; line?: number | undefined; column?: number | undefined; note: string }>;
  }>;
};

export function runCli(args?: string[]): Promise<void>;
export function buildSite(projectDirectory?: string, destination?: string): Promise<BuildResult>;
export function inspectSite(projectDirectory: string, target: string): Promise<InspectionResult>;
export function watchSite(
  projectDirectory?: string,
  destination?: string,
  options?: {
    onBuild?: (result: BuildResult, outputDirectory: string) => void;
    onError?: (error: unknown) => void;
  },
): Promise<SiteWatcher>;
export function serveSite(
  projectDirectory?: string,
  destination?: string,
  options?: {
    host?: string;
    port?: number;
    onError?: (error: unknown) => void;
  },
): Promise<DevelopmentServer>;
