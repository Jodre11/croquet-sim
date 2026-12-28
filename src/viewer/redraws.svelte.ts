/**
 * When every canvas has to be drawn again though nothing it shows has changed: a browser may drop what is drawn on a page
 * it hides, or when the graphics card is taken from it, and gives back an empty canvas.
 */
let count = $state(0);
const again = (): void => {
    count += 1;
};
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        again();
    }
});
window.addEventListener("pageshow", again);
// It does not bubble from the canvas, but it is caught on the way down.
document.addEventListener("contextrestored", again, true);

/** Read in the effect that draws a canvas, it has that run whenever the canvas may have been emptied. */
export const redraws = (): number => count;
