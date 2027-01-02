// Tells the person when a newer Sauger release is on GitHub. A TV app cannot install itself, so this only reports: the
// dialog and the Settings About row say which version is out and where to get it. Sauger-only; Apple TV updates through the App Store.

/** GitHub's "latest release" answer: the newest published release that is neither a draft nor a pre-release. */
export const LATEST_RELEASE_API = "https://api.github.com/repos/Sauger-Dev/sauger/releases/latest";
/** Shown to the person, never opened by the app. */
export const RELEASES_PAGE = "github.com/sauger-dev/sauger/releases/latest";

const STORAGE_KEY = "sauger.updateCheck";
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const TIMEOUT_MS = 10000;

interface Version {
    readonly core: readonly [number, number, number];
    readonly pre: readonly string[];
}

/** `0.1.1`, `v0.1.1` and `v1.2.3-rc.1` parse; anything else (a date tag, a branch name) does not. Build metadata is ignored. */
export function parseVersion(text: string): Version | undefined {
    const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/.exec(text.trim());
    if (match === null) return undefined;
    const numbers = [Number(match[1]), Number(match[2]), Number(match[3])] as const;
    if (!numbers.every(Number.isSafeInteger)) return undefined;
    return { core: numbers, pre: match[4] === undefined ? [] : match[4].split(".") };
}

/** SemVer precedence: the larger core wins, and a release outranks its own pre-releases. */
export function compareVersions(a: string, b: string): number | undefined {
    const left = parseVersion(a);
    const right = parseVersion(b);
    if (left === undefined || right === undefined) return undefined;
    for (let index = 0; index < 3; index++) {
        const difference = left.core[index as 0 | 1 | 2] - right.core[index as 0 | 1 | 2];
        if (difference !== 0) return difference < 0 ? -1 : 1;
    }
    if (left.pre.length === 0 || right.pre.length === 0) return left.pre.length === right.pre.length ? 0 : left.pre.length === 0 ? 1 : -1;
    for (let index = 0; index < Math.max(left.pre.length, right.pre.length); index++) {
        const one = left.pre[index];
        const two = right.pre[index];
        if (one === undefined) return -1;
        if (two === undefined) return 1;
        if (one === two) continue;
        const oneNumeric = /^\d+$/.test(one);
        const twoNumeric = /^\d+$/.test(two);
        if (oneNumeric && twoNumeric) return Number(one) < Number(two) ? -1 : 1;
        if (oneNumeric !== twoNumeric) return oneNumeric ? -1 : 1;
        return one < two ? -1 : 1;
    }
    return 0;
}

export type UpdateStatus =
    | { readonly state: "unchecked" }
    | { readonly state: "current" }
    | { readonly state: "available"; readonly version: string }
    | { readonly state: "failed" };

/** What the person is told: the Settings About value. */
export function updateStatusText(status: UpdateStatus): string | undefined {
    switch (status.state) {
        case "current": return "Up to date";
        case "available": return `Version ${status.version} is available`;
        case "failed": return "Could not check";
        case "unchecked": return undefined;
    }
}

type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

export interface UpdateCheckerDeps {
    readonly currentVersion: string;
    readonly fetch: (url: string, init?: RequestInit) => Promise<Response>;
    readonly storage?: Storage | undefined;
    readonly now?: () => number;
    readonly setTimeout?: (callback: () => void, ms: number) => unknown;
    readonly clearTimeout?: (handle: unknown) => void;
}

interface Remembered {
    /** When the release list was last read, in epoch ms. */
    readonly checkedAt: number;
    /** The newest release's version then; empty when there was none. */
    readonly latest: string;
    /** The newest version the person has already been told about. */
    readonly announced: string;
}

export interface UpdateSource {
    readonly currentVersion: string;
    readonly status: UpdateStatus;
    /** Reads GitHub, or the answer kept from the last six hours. Safe to call again; a check in flight is not repeated. */
    start(): void;
    subscribe(listener: (status: UpdateStatus) => void): () => void;
    /** The newer version that has not been announced yet. */
    unannounced(): string | undefined;
    markAnnounced(version: string): void;
}

export class UpdateChecker implements UpdateSource {
    private current: UpdateStatus = { state: "unchecked" };
    private running = false;
    private readonly listeners = new Set<(status: UpdateStatus) => void>();

    private readonly deps: UpdateCheckerDeps;

    constructor(deps: UpdateCheckerDeps) { this.deps = deps; }

    get currentVersion(): string { return this.deps.currentVersion; }

    get status(): UpdateStatus { return this.current; }

    subscribe(listener: (status: UpdateStatus) => void): () => void {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }

    unannounced(): string | undefined {
        if (this.current.state !== "available") return undefined;
        return this.read().announced === this.current.version ? undefined : this.current.version;
    }

    markAnnounced(version: string): void {
        this.write({ ...this.read(), announced: version });
    }

    start(): void {
        if (this.running || this.current.state !== "unchecked") return;
        const now = (this.deps.now ?? Date.now)();
        const remembered = this.read();
        if (remembered.checkedAt > 0 && now >= remembered.checkedAt && now - remembered.checkedAt < CHECK_EVERY_MS) {
            this.publish(this.statusFor(remembered.latest));
            return;
        }
        this.running = true;
        void this.fetchLatest().then(
            latest => {
                this.write({ ...this.read(), checkedAt: now, latest });
                this.publish(this.statusFor(latest));
            },
            () => this.publish({ state: "failed" }),
        ).finally(() => { this.running = false; });
    }

    private statusFor(latest: string): UpdateStatus {
        if (latest === "") return { state: "current" };
        return compareVersions(latest, this.deps.currentVersion) === 1 ? { state: "available", version: latest } : { state: "current" };
    }

    private publish(status: UpdateStatus): void {
        this.current = status;
        for (const listener of [...this.listeners]) listener(status);
    }

    /** The newest release's version, or "" when the project has none yet. */
    private async fetchLatest(): Promise<string> {
        const schedule = this.deps.setTimeout ?? ((callback, ms) => globalThis.setTimeout(callback, ms));
        const cancel = this.deps.clearTimeout ?? ((handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>));
        // Chromium 63 (Tizen 5.0) has no AbortController, so a slow answer is abandoned rather than cancelled.
        let timer: unknown;
        const timeout = new Promise<never>((_resolve, reject) => { timer = schedule(() => reject(new Error("timeout")), TIMEOUT_MS); });
        try {
            const response = await Promise.race([
                this.deps.fetch(LATEST_RELEASE_API, { headers: { Accept: "application/vnd.github+json" }, cache: "no-store", credentials: "omit" }),
                timeout,
            ]);
            if (response.status === 404) return "";
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const body: unknown = await Promise.race([response.json(), timeout]);
            const tag = typeof body === "object" && body !== null ? (body as { tag_name?: unknown }).tag_name : undefined;
            if (typeof tag !== "string" || parseVersion(tag) === undefined) throw new Error("unreadable release");
            return tag.trim().replace(/^v/, "");
        } finally {
            cancel(timer);
        }
    }

    private read(): Remembered {
        const empty: Remembered = { checkedAt: 0, latest: "", announced: "" };
        try {
            const raw = this.deps.storage?.getItem(STORAGE_KEY);
            if (raw === null || raw === undefined) return empty;
            const value: unknown = JSON.parse(raw);
            if (typeof value !== "object" || value === null) return empty;
            const { checkedAt, latest, announced } = value as Record<string, unknown>;
            return {
                checkedAt: typeof checkedAt === "number" && Number.isFinite(checkedAt) ? checkedAt : 0,
                latest: typeof latest === "string" && (latest === "" || parseVersion(latest) !== undefined) ? latest : "",
                announced: typeof announced === "string" ? announced : "",
            };
        } catch {
            return empty;
        }
    }

    private write(value: Remembered): void {
        try { this.deps.storage?.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* Blocked storage: the check repeats on the next launch. */ }
    }
}
