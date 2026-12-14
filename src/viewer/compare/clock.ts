/**
 * The recording's clock (comparison mode plan, task 7): film frames from the screen recording's own media time, not
 * from its pictures, since in a stroke's slow parts a film frame moves the picture by under a pixel at 480p.
 */

/** The rates: film frames per second filmed, the video's frames per second, and the speed it was recorded at. */
export interface Rates {
    readonly capture: number;
    readonly video: number;
    readonly speed: number;
}

function checked(rates: Rates): Rates {
    for (const [name, value] of Object.entries(rates)) {
        if (!(value > 0) || !Number.isFinite(value)) {
            throw new Error(`rates: the ${name} rate must be above 0`);
        }
    }
    return rates;
}

/** The film frame (fractional) at recording time `mediaTime` (s), one film frame per video frame. */
export function filmFrame(mediaTime: number, sectionStart: number, rates: Rates): number {
    const { video, speed } = checked(rates);
    return (mediaTime - sectionStart) * speed * video;
}

/** The recording time (s) of film frame `frame`, filmFrame's inverse. */
export function mediaTimeOf(frame: number, sectionStart: number, rates: Rates): number {
    const { video, speed } = checked(rates);
    return sectionStart + frame / (speed * video);
}

/** One film frame's length in the recording (s). */
export function frameStep(rates: Rates): number {
    const { video, speed } = checked(rates);
    return 1 / (speed * video);
}

/** The film frames between recording times `a` and `b` (s): the screen's check against the user's count. */
export function framesBetween(a: number, b: number, rates: Rates): number {
    return filmFrame(b, a, rates);
}
