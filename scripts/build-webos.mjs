// Stage the LG webOS TV web app in dist/webos: static files from app/ (minus the Tizen package files), the webOS
// package files from webos/, and one classic-script bundle of src/main.webos.ts for webOS 4.x's Chromium 53 engine
// (LG's 2018 and 2019 TVs). platform.ts is swapped for platform.webos.ts. Package the result with scripts/build-ipk.sh.
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { cpSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { writeCatalogFiles } from "./catalog-files.ts";
import { checkCycles } from "./check-cycles.mjs";
import { lowerRegex } from "./lower-regex.ts";
import { lowerCss } from "./lower-css.ts";

const DEFAULT_VERSION = "0.0.1";
const APPINFO_VERSION = /("version"\s*:\s*")([^"]+)(")/;
const EXACT_TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const TIZEN_ONLY = new Set(["config.xml", "icon.png", "index.html"]);

function headReleaseVersion(cwd) {
    try {
        const tags = execFileSync("git", ["tag", "--points-at", "HEAD", "--list", "v*"], {
            cwd,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        }).split(/\s+/);
        let best;
        for (const tag of tags) {
            const match = EXACT_TAG.exec(tag);
            if (!match) continue;
            const parts = [Number(match[1]), Number(match[2]), Number(match[3])];
            if (!best || parts[0] > best[0] || (parts[0] === best[0] && (parts[1] > best[1] || (parts[1] === best[1] && parts[2] > best[2])))) best = parts;
        }
        return best ? best.join(".") : undefined;
    } catch {
        return undefined;
    }
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stageDir = join(root, "dist", "webos");
const appinfo = readFileSync(join(root, "webos", "appinfo.json"), "utf8");
const appinfoVersion = APPINFO_VERSION.exec(appinfo)?.[2];
if (appinfoVersion === undefined) {
    throw new Error("The webOS package version is missing");
}
const version = appinfoVersion === DEFAULT_VERSION ? (headReleaseVersion(root) ?? appinfoVersion) : appinfoVersion;

rmSync(stageDir, { recursive: true, force: true });
cpSync(join(root, "app"), stageDir, {
    recursive: true,
    filter: (source) => !(dirname(source) === join(root, "app") && TIZEN_ONLY.has(source.slice(join(root, "app").length + 1))),
});
cpSync(join(root, "webos"), stageDir, { recursive: true });
if (version !== appinfoVersion) {
    writeFileSync(join(stageDir, "appinfo.json"), appinfo.replace(APPINFO_VERSION, `$1${version}$3`));
}

const platformSwap = {
    name: "webos-platform",
    setup(pluginBuild) {
        pluginBuild.onResolve({ filter: /(^|\/)platform\.ts$/ }, (args) => {
            const target = resolve(args.resolveDir, args.path);
            return target === join(root, "src", "platform.ts") ? { path: join(root, "src", "platform.webos.ts") } : undefined;
        });
    },
};

const result = await build({
    absWorkingDir: root,
    entryPoints: [join(root, "src", "main.webos.ts")],
    outfile: join(stageDir, "js", "main.js"),
    bundle: true,
    format: "iife",
    target: "chrome53",
    plugins: [platformSwap],
    // app/fonts is copied beside js/; the stylesheet's relative URL must stay as written.
    external: ["../fonts/*"],
    define: { APP_VERSION: JSON.stringify(version) },
    metafile: true,
    logLevel: "info",
});

console.log(`Rewrote ${lowerRegex(join(stageDir, "js", "main.js"))} regular expressions for Chromium 53`);

const cssReport = lowerCss(join(stageDir, "js", "main.css"), join(stageDir, "tizen5-dom.js"));
console.log(cssReport.join("\n"));

// Chromium 53 predates these. They are reported, not fixed: lower-css.ts only knows the Chromium 63 gaps so far.
const css = readFileSync(join(stageDir, "js", "main.css"), "utf8");
const GAPS = {
    "CSS grid (Chromium 57)": /display:\s*(inline-)?grid\b|grid-template/g,
    ":focus-within (Chromium 60)": /:focus-within/g,
    "scroll-behavior (Chromium 61)": /scroll-behavior/g,
    "display: contents (Chromium 65)": /display:\s*contents/g,
    "inset (Chromium 87)": /(^|[;{\s])inset:/g,
    "backdrop-filter (Chromium 76)": /backdrop-filter/g,
};
for (const [name, pattern] of Object.entries(GAPS)) {
    const count = (css.match(pattern) ?? []).length;
    if (count > 0) console.log(`webOS 4 gap: ${count} use(s) of ${name} in main.css`);
}

checkCycles(result.metafile, undefined, { rootDir: root, srcDir: realpathSync(join(root, "src")) });

// English is in main.js; every other language is its own file, loaded when it is the language shown.
writeCatalogFiles(join(stageDir, "catalog"));
console.log(`webOS ${version}: staged in ${stageDir}`);
