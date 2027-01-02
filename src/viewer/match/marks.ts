/** What a match has on the lawn (golf croquet design §7): the pegs on the hoops won, the hoop that is next, the score. */
import { COURT } from "../../lab/index";
import { sideOf, type State } from "../../match/golf";
import { markersFor, type Marking } from "../markers";

/** What the lawn is drawn with as `state` stands, a hoop's pegs in the winners' first colour, blue or red. */
export const marksOf = ({ points, score, hoop, winner }: State): readonly Marking[] => [
    ...markersFor("golf"),
    ...COURT.hoops.map(({ id }) => ({
        hoop: id,
        won: points.filter((point) => point.id === id).map(({ ball }) => sideOf(ball)),
    })),
    ...(winner === null ? [{ next: hoop.id, way: hoop.way }] : []),
    { score },
];
