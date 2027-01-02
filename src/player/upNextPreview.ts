// Apple's Up Next page is an HStack: the preview spans the first two cards of the 4 x 360 + 3 x 40 column (180 px in from
// each edge) and the panel follows, so a right-to-left layout puts the preview on the right.
const COLUMN_INSET = 180;

/** The TV page the preview is laid out on. */
export const UP_NEXT_SCREEN = { width: 1920, height: 1080 } as const;

export const UP_NEXT_PREVIEW = { top: 112, width: 760, height: Math.round(760 * 9 / 16) } as const;

/** The preview's left edge on a screen `screenWidth` wide. */
export function upNextPreviewLeft(screenWidth: number, rightToLeft: boolean): number {
    return rightToLeft ? screenWidth - COLUMN_INSET - UP_NEXT_PREVIEW.width : COLUMN_INSET;
}

/**
 * Tizen 5.0 (Chromium 63) 4K panels read `setDisplayRect`'s x and y at twice the value they are given and leave the width and
 * height alone, so the Up Next preview landed 180 px right and 112 px down of its cut-out (seen on a 2019 Q60R). Samsung documents the
 * rectangle as always 1920 x 1080, and newer firmware follows that, so only the device that reported the quirk is corrected.
 */
export function avplayRect(rect: readonly [number, number, number, number], halveOrigin: boolean): readonly [number, number, number, number] {
    return halveOrigin ? [Math.round(rect[0] / 2), Math.round(rect[1] / 2), rect[2], rect[3]] : rect;
}
