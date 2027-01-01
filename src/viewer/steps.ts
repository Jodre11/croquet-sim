/**
 * The steps that "Undo" goes back by: what each was, in the player's words, and the app as it stood before it. Design:
 * docs/superpowers/specs/2027-01-01-rehearsal-design.md §6.
 */
import { ballOf, joinedIn, liesOf, type Laid } from "../lab/index";
import { NAMES } from "./balls";

/** One step: what `Was` held before it. */
export interface Step<Was> {
    readonly was: Was;
    /** What was done, as it is told beside "Undo": "moving red". */
    readonly says: string;
    /** What it was done in, one drag or one run of small turns, where more of the same is no step of its own. */
    readonly during: string | null;
}

/** The most steps gone back by: an assumption, more than a rehearsal is likely to take. */
export const STEPS_MOST = 200;

/** How far (m) a ball has to be moved to have been: turning the aim of a croquet stroke shifts one by less. */
const MOVED = 1e-3;

/** `words` as a list in a sentence. */
const listed = (words: readonly string[]): string =>
    words.length < 2 ? words.join() : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

/**
 * What a player did to get from `was` to `now`, by which balls lie elsewhere; null where only the aim has turned. `held`:
 * the ball they moved, which alone is named though others made room for it.
 */
export function movedFrom(was: Laid, now: Laid, held: number | null = null): string | null {
    const before = liesOf(was);
    const place = new Map(liesOf(now).map((lie, i) => [ballOf(now, i), lie]));
    const moved = before.flatMap((lie, i) => {
        const at = place.get(ballOf(was, i));
        return at !== undefined && Math.hypot(at.x - lie.x, at.y - lie.y) > MOVED ? [ballOf(was, i)] : [];
    });
    if (moved.length > 0) {
        const told = held !== null && moved.includes(held) ? [held] : moved.sort((a, b) => a - b);
        return told.length === NAMES.length
            ? "moving the balls"
            : `moving ${listed(told.map((i) => NAMES[i] ?? "a ball"))}`;
    }
    return joinedIn(was) !== joinedIn(now) || ballOf(was, 0) !== ballOf(now, 0) ? "changing the stroke" : null;
}

/**
 * `steps` with `step` after them. One done in the same drag or run as the last only goes on with it, and where that comes
 * back to where it began, `says` null, there was none.
 */
export function withStep<Was>(
    steps: readonly Step<Was>[],
    { was, says, during }: Omit<Step<Was>, "says"> & { readonly says: string | null },
): readonly Step<Was>[] {
    const last = steps.at(-1);
    if (last !== undefined && during !== null && last.during === during) {
        const earlier = steps.slice(0, -1);
        return says === null ? earlier : [...earlier, { ...last, says }];
    }
    return says === null ? steps : [...steps, { was, says, during }].slice(-STEPS_MOST);
}
