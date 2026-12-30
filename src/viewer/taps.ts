/** A double tap away from the balls, to aim (the user, 2026-12-30): as slow as a hand that is not so quick makes it. */

/** How far (px) a press strays before it is a drag: a tap, to choose a ball, moves nothing. */
export const TAP = 6;

/** The longest (ms) a tap is held, and the longest from one to the next. */
const HELD = 400;
const NEXT = 500;

/** How far (px) from the first tap the second may land: two fingertips. */
const NEAR = 44;

interface Touch {
    readonly x: number;
    readonly y: number;
    /** When (ms). */
    readonly at: number;
}

const within = (a: Touch, b: Touch, off: number, time: number): boolean =>
    Math.hypot(a.x - b.x, a.y - b.y) < off && b.at - a.at <= time;

/** The taps on a view: told of each press, and whether it `counts`, and each release, which says if it is a second tap. */
export class Taps {
    #pressed: Touch | null = null;
    #last: Touch | null = null;

    press(touch: Touch, counts: boolean): void {
        this.#pressed = counts ? touch : null;
        if (!counts || (this.#last !== null && !within(this.#last, touch, NEAR, NEXT))) {
            this.#last = null;
        }
    }

    release(touch: Touch): boolean {
        const tapped = this.#pressed !== null && within(this.#pressed, touch, TAP, HELD);
        const twice = tapped && this.#last !== null;
        this.#last = tapped && !twice ? touch : null;
        this.#pressed = null;
        return twice;
    }
}
