/** What a shot played by the player's own swing hands on: to what is asked after it, and to a match. */
import type { FramedPlay } from "../lab/frames";
import type { Laid } from "../lab/index";
import type { Telling } from "./swung";

/** What the panel after a shot is given. */
export interface After {
    /** What came of the shot. */
    readonly told: Telling;
    /** The balls as they now lie, the striker's first. */
    readonly laid: Laid;
    /** The balls the striker's hit, by their places in `laid`, in order. */
    readonly met: readonly number[];
    /** The balls are to go back to where the shot was played from. */
    readonly onback: () => void;
    /** The shot is to be seen again; null where there is none to see. */
    readonly onclose: (() => void) | null;
}

/** A shot as it was played. */
export interface PlayedShot {
    /** Null where the mallet did not get to the ball, and it counts all the same. */
    readonly framed: FramedPlay | null;
    /** The balls as they lay, with the line the mallet came through on, and the way the player faced (rad). */
    readonly laid: Laid;
    readonly aimed: number;
    readonly told: Telling;
}
