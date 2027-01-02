/** The mallet and the ball as every view draws them. */
import { faceHalfHeight } from "../engine/impact/shape";
import { headShapeOf } from "../engine/swing/buildContact";
import { defaultProfile } from "../engine/swing/profile";
import { ballsAt, openWorld } from "../lab/index";
import type { Aim } from "../lab/setUp";

export const RADIUS = openWorld(10).ball.radius;

export const HEAD = {
    length: defaultProfile.mallet.headLength,
    halfHeight: faceHalfHeight(headShapeOf(defaultProfile.mallet.head)),
    shaft: defaultProfile.mallet.shaftLength,
};

/** `aim`'s balls as they lie before the stroke, side on, each with how far left of the aim it is. */
export const startBalls = (aim: Aim): { x: number; z: number; across: number }[] =>
    ballsAt(aim).map(({ along, across }) => ({ x: along, z: RADIUS, across }));
