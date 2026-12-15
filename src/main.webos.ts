// Entry point of the LG webOS TV build. The Tizen shims load first, then the extra ones Chromium 53 needs, then the
// shared entry point; scripts/build-webos.mjs swaps platform.ts for platform.webos.ts.
import "./compat/tizen5.ts";
import "./compat/webos4.ts";
import "./main.ts";
