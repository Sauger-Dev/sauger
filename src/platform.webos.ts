// LG webOS TV counterpart of platform.ts. The webOS build swaps this file in for platform.ts (scripts/build-webos.mjs).
// Written against LG's documented web app model (window.close() exits, Back arrives as key code 461 when
// appinfo.json sets disableBackHistoryAPI). The device-info fields are read defensively and have not been checked on
// a physical TV yet: see docs/webos-platform.md.
import type { AppOptions } from "./app.ts";
import { screenLog } from "./screenLog.ts";
import type { PublicStorage } from "./session/deviceIdentity.ts";

function field(value: unknown, key: string): unknown {
    return typeof value === "object" && value !== null && key in value ? Reflect.get(value, key) : undefined;
}

function text(value: unknown): string | undefined {
    return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

/** `webOSSystem.deviceInfo` (older firmware: `PalmSystem.deviceInfo`) is a JSON string on current webOS TV releases. */
function deviceInfo(): unknown {
    const system = field(globalThis, "webOSSystem") ?? field(globalThis, "PalmSystem");
    const info = field(system, "deviceInfo");
    if (typeof info !== "string") return info;
    try {
        return JSON.parse(info);
    } catch {
        return undefined;
    }
}

function userAgent(): string {
    return typeof navigator === "object" && typeof navigator.userAgent === "string" ? navigator.userAgent : "";
}

function modelName(info: unknown): string {
    return text(field(info, "modelName")) ?? "LG TV";
}

function webosVersion(info: unknown): string | undefined {
    const version = text(field(info, "version")) ?? text(field(info, "sdkVersion"));
    if (version !== undefined) return `webOS ${version}`;
    // LG's user agent names the platform year, for example "webOS.TV-2019".
    const year = /webOS\.TV-(\d{4})/i.exec(userAgent());
    return year?.[1] === undefined ? undefined : `webOS TV ${year[1]}`;
}

function browserToken(): string | undefined {
    const match = /Chrome\/([0-9.]+)/i.exec(userAgent());
    return match?.[1] === undefined ? undefined : `Chrome/${match[1]}`;
}

/** LG's documented way to leave a web app. */
function exit(): void {
    window.close();
}

export function platformOptions(appVersion: string): AppOptions {
    if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
        throw new Error("Secure random generation is unavailable");
    }
    let storage: PublicStorage | undefined;
    try {
        storage = window.localStorage;
    } catch {
        // The session core will use its explicit session-only path.
    }
    const randomBytes = (bytes: Uint8Array): void => { bytes.set(crypto.getRandomValues(new Uint8Array(bytes.length))); };
    const info = deviceInfo();
    const model = modelName(info);
    const os = webosVersion(info);
    const browser = browserToken();
    screenLog.attach(storage, appVersion);
    if (typeof window !== "undefined") screenLog.watchPage(window, url => window.fetch(url, { cache: "reload", credentials: "omit" }));
    return {
        core: {
            fetch: (url, init) => screenLog.request(url, init, () => window.fetch(url, init)),
            publicStorage: storage,
            // webOS has no KeyManager: credentials stay in memory for the run (see session/secretStore.ts).
            keyManager: undefined,
            randomBytes,
            deviceName: model,
            devicePlatform: "webos",
            clientVersion: appVersion,
        },
        diagnostics: {
            appVersion,
            tvModel: model,
            ...(os === undefined ? {} : { tizenVersion: os }),
            ...(browser === undefined ? {} : { browser }),
            hdrSupported: false,
        },
        // Playback needs an HTML5 <video> backend; the Tizen player is built on Samsung's AVPlay.
        player: undefined,
        exit,
    };
}
