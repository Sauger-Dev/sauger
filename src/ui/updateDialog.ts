import { RELEASES_PAGE } from "../update/releaseCheck.ts";
import { remoteKey } from "./keys.ts";
import { listenSelectRelease, releasedSelect, swallowSelect } from "./selectRelease.ts";
import { actions, button, el } from "./screen.ts";

export interface UpdateDialog { destroy(): void; }

/**
 * Tells the person a newer Sauger release exists. Like the exit dialog it is a modal over the current screen in the app's own English:
 * a TV app cannot install itself, so the only choice is to carry on (Back or OK).
 */
export function mountUpdateDialog(root: HTMLElement, current: string, latest: string, closed: () => void): UpdateDialog {
    const previous = document.activeElement;
    const overlay = el("section", "app-exit");
    overlay.setAttribute("role", "alertdialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "update-title");
    overlay.setAttribute("aria-describedby", "update-message");
    const panel = el("div", "app-exit-panel");
    const title = el("h1", "signin-title", "Update available");
    title.id = "update-title";
    const message = el("p", "signin-text", `Sauger ${latest} is out. You have ${current}. Download it from ${RELEASES_PAGE}, or update through Apps2Samsung.`);
    message.id = "update-message";
    let destroyed = false;
    const destroy = (): void => {
        if (destroyed) return;
        destroyed = true;
        swallowSelect();
        window.removeEventListener("keydown", onKey, true);
        window.removeEventListener("keyup", onRelease, true);
        document.removeEventListener("focusin", onFocus, true);
        overlay.remove();
        if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
        closed();
    };
    const ok = button("update-ok", "OK", destroy);
    const onFocus = (event: FocusEvent): void => {
        if (event.target instanceof HTMLElement && !overlay.contains(event.target)) ok.element.focus();
    };
    const onKey = (event: KeyboardEvent): void => {
        const key = remoteKey(event);
        if (key === undefined) return;
        // Modal: the screen underneath must not also act on this key.
        event.preventDefault();
        event.stopImmediatePropagation();
        if (key === "back") destroy();
    };
    const onRelease = (event: KeyboardEvent): void => {
        if (remoteKey(event) !== "enter") return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const pressed = releasedSelect();
        if (pressed !== undefined && pressed === document.activeElement && pressed === ok.element) destroy();
    };
    panel.append(title, message, actions([ok]));
    overlay.appendChild(panel);
    root.ownerDocument.body.appendChild(overlay);
    listenSelectRelease();
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onRelease, true);
    document.addEventListener("focusin", onFocus, true);
    ok.element.focus();
    return { destroy };
}
