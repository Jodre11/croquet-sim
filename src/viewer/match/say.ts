/** What a match says of a turn, in plain words (golf croquet design §3 and §5). */
import { nameOf } from "../../lab/index";
import type { Shot, State, Turn } from "../../match/golf";
import { NAMES } from "../balls";
import { playerOf, sideSays, type Match } from "./match";
import { sideOf } from "../../match/golf";

/** Ball `ball`'s name. */
export const ballSays = (ball: number): string => NAMES[ball] ?? "ball";

/** `text` as a sentence begins. */
export const begun = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Whose turn it is, and which hoop is next. */
export const turnSays = (match: Match, { ball, hoop }: State): string =>
    `${playerOf(match, ball).name} plays ${ballSays(ball)}. ${begun(nameOf(hoop.id))}`;

/** The score, the side that has more first. */
export const scoreSays = ([first, second]: State["score"]): string =>
    `${Math.max(first, second)}–${Math.min(first, second)}`;

/** Why a ball that ran a hoop in `shot` has no point for it, for the hoops run that scored none, `before` being next. */
function unscored({ runs }: Shot, before: State, scored: State["points"]): string[] {
    return runs.flatMap(({ id, way, ball }) => {
        if (scored.some((point) => point.id === id && point.way === way && point.ball === ball)) {
            return [];
        }
        const name = ballSays(ball);
        const nearer = scored.find((point) => point.id === id && point.way === way);
        if (nearer !== undefined) {
            return [`No point for ${name}: ${ballSays(nearer.ball)} was nearer the hoop before the shot (Rule 7.5.1).`];
        }
        const { hoop } = before;
        const why = id !== hoop.id ? `${nameOf(hoop.id)} was next` : "that was the wrong way through";
        return id === hoop.id && way === hoop.way ? [] : [`No point for ${name} at ${nameOf(id)}: ${why}.`];
    });
}

/** What `turn`, taken as `before` stood, came to in the game, which then stood as `after`. */
export function turnCame(match: Match, before: State, turn: Turn, after: State): string[] {
    const { shot, answer, ball } = turn;
    if (shot === null) {
        return [];
    }
    if (!shot.into) {
        return [
            `${begun(ballSays(ball))} was not played into the court, so any ball it moved goes back and no point counts ` +
                "(Rule 6.7).",
        ];
    }
    const points = after.points.slice(before.points.length);
    const scored = points.map(
        (point) =>
            `${begun(nameOf(point.id))} to ${sideSays(match, sideOf(point.ball))}, with ${ballSays(point.ball)}.`,
    );
    // After a fault it is the fault, and not the hoop, that a point is lost to.
    const lost = shot.fault ? [] : unscored(shot, before, points);
    const chosen =
        answer === null || shot.moved.length === 0
            ? []
            : [answer === "left" ? "The balls are left where they are." : "The balls go back to where they were."];
    return [...chosen, ...scored, ...lost];
}
