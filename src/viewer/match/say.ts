/** What a match says of a turn, in plain words (golf croquet design §3 and §5). */
import { nameOf, type From } from "../../lab/index";
import type { NotOffside, Sent, Shot, State, Turn } from "../../match/golf";
import { NAMES } from "../balls";
import { playerOf, sideSays, type Match } from "./match";
import { sideOf } from "../../match/golf";

/** Ball `ball`'s name. */
export const ballSays = (ball: number): string => NAMES[ball] ?? "ball";

/** `text` as a sentence begins. */
export const begun = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Whose turn it is, and which hoop is next. */
export const turnSays = (match: Match, { ball, hoop, extra }: State): string =>
    `${playerOf(match, ball).name} plays ${ballSays(ball)}${extra ? " again" : ""}. ${begun(nameOf(hoop.id))}`;

/** How many extra strokes, as a button or a note has it. */
export const extrasSay = (strokes: number): string => `${strokes} extra ${strokes === 1 ? "stroke" : "strokes"}`;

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
        if (id === hoop.id && way === hoop.way && before.extra && sideOf(ball) === sideOf(before.ball)) {
            return [`No point for ${name}: an extra stroke scores none for its own side (Rule 20.4).`];
        }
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

/** Where a ball in hand is played from. */
export const YARDS: Readonly<Record<From, string>> = {
    corner: "the corner",
    west: "the middle of the west side",
    east: "the middle of the east side",
    baulk: "either baulk-line",
};

/** The sides of the lawn that an offside ball may be sent to, as the map has them. */
export const SENT_TO: Readonly<Record<Sent["to"], string>> = {
    west: "Send it to the west side",
    east: "Send it to the east side",
};

/** Why ball `ball`, called offside by the other side, is not. */
export function notOffsideSays(match: Match, ball: number, why: NotOffside): string {
    const name = begun(ballSays(ball));
    const calls = sideSays(match, sideOf(ball) === 0 ? 1 : 0);
    const not = `${name} is not offside`;
    switch (why) {
        case "over":
            return "The game is over.";
        case "none":
            return `${not}: no hoop has been scored since ${calls} last played (Rules 8.2.1 and 8.4.1).`;
        case "barred":
            return `${calls} may not call offside until another hoop is scored, having had to play an offside ball again (Rule 8.4.5).`;
        case "away":
            return `${not}: it is waiting off the lawn to be played in.`;
        case "line":
            return `${not}: it was not wholly past the halfway line when the hoop was scored (Rule 8.2.1).`;
        case "shot":
            return `${not}: the shot that scored the hoop took it there (Rule 8.3.1).`;
        case "theirs":
            return `${not}: a shot by ${calls} sent it there (Rule 8.3.1).`;
        case "met":
            return `${not}: it touched a ball of ${calls} on its way there (Rule 8.3.1).`;
    }
}
