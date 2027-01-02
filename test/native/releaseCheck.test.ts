// The GitHub release check: which tags count as newer, what is remembered between launches, and that a bad answer is silent.
import assert from "node:assert/strict";
import { test } from "node:test";
import { compareVersions, LATEST_RELEASE_API, parseVersion, UpdateChecker, updateStatusText, type UpdateStatus } from "../../src/update/releaseCheck.ts";

const HOUR = 60 * 60 * 1000;

class MemoryStorage {
    readonly values = new Map<string, string>();
    getItem(key: string): string | null { return this.values.get(key) ?? null; }
    setItem(key: string, value: string): void { this.values.set(key, value); }
}

const release = (tag: unknown, init: ResponseInit = {}): Response => new Response(JSON.stringify({ tag_name: tag }), { status: 200, ...init });
const settle = async (): Promise<void> => { for (let index = 0; index < 5; index++) await new Promise(resolve => setImmediate(resolve)); };

function rig(answer: () => Promise<Response>, opts: { current?: string; storage?: MemoryStorage; now?: () => number } = {}) {
    const calls: string[] = [];
    const storage = opts.storage ?? new MemoryStorage();
    const checker = new UpdateChecker({
        currentVersion: opts.current ?? "0.1.0",
        fetch: async url => { calls.push(url); return answer(); },
        storage,
        ...(opts.now === undefined ? {} : { now: opts.now }),
    });
    const seen: UpdateStatus[] = [];
    checker.subscribe(status => seen.push(status));
    return { checker, calls, storage, seen };
}

test("tags parse with or without v, and anything else is not a version", () => {
    assert.deepEqual(parseVersion("0.1.1")?.core, [0, 1, 1]);
    assert.deepEqual(parseVersion("v1.20.3")?.core, [1, 20, 3]);
    assert.deepEqual(parseVersion("v1.0.0-rc.1")?.pre, ["rc", "1"]);
    for (const bad of ["", "latest", "1.0", "01.0.0", "v1.0.0.0", "2027-01-02", "1.0.x"]) assert.equal(parseVersion(bad), undefined, bad);
});

test("versions compare by number, not text, and a release outranks its pre-release", () => {
    assert.equal(compareVersions("0.1.10", "0.1.9"), 1);
    assert.equal(compareVersions("0.2.0", "0.10.0"), -1);
    assert.equal(compareVersions("v1.0.0", "1.0.0"), 0);
    assert.equal(compareVersions("1.0.0", "1.0.0-rc.1"), 1);
    assert.equal(compareVersions("1.0.0-rc.2", "1.0.0-rc.10"), -1);
    assert.equal(compareVersions("1.0.0-alpha", "1.0.0-alpha.1"), -1);
    assert.equal(compareVersions("nonsense", "1.0.0"), undefined);
});

test("a newer release is reported and asks GitHub's latest-release endpoint once", async () => {
    const { checker, calls, seen } = rig(async () => release("v0.1.1"));
    assert.deepEqual(checker.status, { state: "unchecked" });
    checker.start();
    checker.start();
    await settle();
    assert.deepEqual(calls, [LATEST_RELEASE_API]);
    assert.deepEqual(checker.status, { state: "available", version: "0.1.1" });
    assert.deepEqual(seen, [{ state: "available", version: "0.1.1" }]);
    assert.equal(updateStatusText(checker.status), "Version 0.1.1 is available");
});

test("the same or an older release means up to date", async () => {
    for (const tag of ["0.1.0", "v0.1.0", "0.0.9"]) {
        const { checker } = rig(async () => release(tag));
        checker.start();
        await settle();
        assert.deepEqual(checker.status, { state: "current" }, tag);
    }
});

test("a project with no release yet (404) is up to date, not a failure", async () => {
    const { checker } = rig(async () => new Response("{}", { status: 404 }));
    checker.start();
    await settle();
    assert.deepEqual(checker.status, { state: "current" });
});

test("rate limits, server errors, bad JSON, odd tags and a dead network are silent failures", async () => {
    const answers: (() => Promise<Response>)[] = [
        async () => new Response("{}", { status: 403 }),
        async () => new Response("{}", { status: 500 }),
        async () => new Response("<html>", { status: 200 }),
        async () => release("nightly"),
        async () => release(42),
        async () => { throw new TypeError("network"); },
    ];
    for (const answer of answers) {
        const { checker, storage } = rig(answer);
        checker.start();
        await settle();
        assert.deepEqual(checker.status, { state: "failed" });
        assert.equal(storage.values.size, 0, "a failure is not remembered, so the next launch tries again");
    }
    assert.equal(updateStatusText({ state: "failed" }), "Could not check");
});

test("a check within six hours reuses the answer; after six it asks again", async () => {
    let clock = 1_000_000;
    const storage = new MemoryStorage();
    const first = rig(async () => release("0.2.0"), { storage, now: () => clock });
    first.checker.start();
    await settle();
    assert.equal(first.calls.length, 1);

    clock += 5 * HOUR;
    const second = rig(async () => { throw new Error("must not be asked"); }, { storage, now: () => clock });
    second.checker.start();
    await settle();
    assert.equal(second.calls.length, 0);
    assert.deepEqual(second.checker.status, { state: "available", version: "0.2.0" });

    clock += 2 * HOUR;
    const third = rig(async () => release("0.3.0"), { storage, now: () => clock });
    third.checker.start();
    await settle();
    assert.equal(third.calls.length, 1);
    assert.deepEqual(third.checker.status, { state: "available", version: "0.3.0" });
});

test("a cached answer is judged against the version now running, so installing the update clears it", async () => {
    let clock = 5_000;
    const storage = new MemoryStorage();
    const old = rig(async () => release("0.1.1"), { storage, now: () => clock });
    old.checker.start();
    await settle();
    clock += HOUR;
    const upgraded = rig(async () => { throw new Error("cached"); }, { storage, current: "0.1.1", now: () => clock });
    upgraded.checker.start();
    await settle();
    assert.deepEqual(upgraded.checker.status, { state: "current" });
});

test("a version is announced once; a newer one is announced again", async () => {
    let clock = 10;
    const storage = new MemoryStorage();
    const one = rig(async () => release("0.1.1"), { storage, now: () => clock });
    assert.equal(one.checker.unannounced(), undefined, "nothing before the check");
    one.checker.start();
    await settle();
    assert.equal(one.checker.unannounced(), "0.1.1");
    one.checker.markAnnounced("0.1.1");
    assert.equal(one.checker.unannounced(), undefined);

    clock += HOUR;
    const next = rig(async () => { throw new Error("cached"); }, { storage, now: () => clock });
    next.checker.start();
    await settle();
    assert.equal(next.checker.unannounced(), undefined, "still the same version on the next launch");

    clock += 7 * HOUR;
    const newer = rig(async () => release("0.1.2"), { storage, now: () => clock });
    newer.checker.start();
    await settle();
    assert.equal(newer.checker.unannounced(), "0.1.2");
});

test("corrupt or blocked storage never stops the check", async () => {
    const corrupt = new MemoryStorage();
    corrupt.setItem("sauger.updateCheck", "{not json");
    const a = rig(async () => release("0.1.1"), { storage: corrupt });
    a.checker.start();
    await settle();
    assert.deepEqual(a.checker.status, { state: "available", version: "0.1.1" });

    const blocked = new UpdateChecker({
        currentVersion: "0.1.0",
        fetch: async () => release("0.1.1"),
        storage: { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } },
    });
    blocked.start();
    await settle();
    assert.deepEqual(blocked.status, { state: "available", version: "0.1.1" });
});

test("a GitHub that never answers is abandoned after ten seconds", async () => {
    const timers: { callback: () => void; ms: number }[] = [];
    const checker = new UpdateChecker({
        currentVersion: "0.1.0",
        fetch: () => new Promise<Response>(() => undefined),
        setTimeout: (callback, ms) => { timers.push({ callback, ms }); return timers.length; },
        clearTimeout: () => undefined,
    });
    checker.start();
    await settle();
    assert.equal(timers[0]?.ms, 10000);
    timers[0]?.callback();
    await settle();
    assert.deepEqual(checker.status, { state: "failed" });
});
