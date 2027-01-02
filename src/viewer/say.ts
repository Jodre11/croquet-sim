/** How the inputs' values are said, and what the set-up's steps are called. */
import { UP_MOST, armsThrough, type OwnShot, type SetUpStep, type Stroke } from "../lab/setUp";

const DEG = Math.PI / 180;

export const degrees = (value: number): string => `${(value / DEG).toFixed(1)}°`;
export const mm = (value: number): string => `${(value * 1000).toFixed(1)} mm`;
const cm = (value: number): string => `${(value * 100).toFixed(1)} cm`;

/** `value` with the word for its side, or `none` where it shows as nothing. */
export const sided = (
    value: number,
    show: (value: number) => string,
    more: string,
    less: string,
    none: string,
): string => (show(Math.abs(value)) === show(0) ? none : `${show(Math.abs(value))} ${value > 0 ? more : less}`);

/** Where the ball is met low enough on the face (m from its centre) to be called thin: an assumption. */
const THIN = -0.8 * UP_MOST;

/** What `stroke`'s feet do for the shot, where that needs saying; empty where it does not. */
export function feetSay(own: OwnShot, stroke: Stroke): string {
    const { feet, up } = stroke.setUp;
    if (feet !== 0 && up < own.setUp.up && up <= THIN) {
        return "you will hit it thin";
    }
    return armsThrough(own, stroke) ? "your arms swing up" : "";
}

/** Each step of the set-up: its name, and its value as shown. */
export const STEPS: Readonly<Record<SetUpStep, { readonly name: string; readonly shown: (value: number) => string }>> =
    {
        top: { name: "Top hand", shown: (v) => `${cm(v)} above the head` },
        bottom: { name: "Bottom hand", shown: (v) => `${cm(v)} above the head` },
        lean: { name: "Lean", shown: (v) => sided(v, degrees, "forward", "back", "upright") },
        feet: { name: "Feet", shown: (v) => sided(v, cm, "forward", "back", "usual") },
        up: { name: "Ball met", shown: (v) => sided(v, mm, "above centre", "below centre", "at the face's centre") },
    };

/** `stroke`'s set-up in a line: where the hands are, and the lean. */
export const setUpSays = ({ setUp }: Stroke): string =>
    `hands ${[setUp.top, setUp.bottom].map((v) => (v * 100).toFixed(1)).join(" and ")} cm up, ${STEPS.lean.shown(setUp.lean)}`;
