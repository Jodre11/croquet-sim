/**
 * The single ball with top: the drive's swing with the arms swinging up through the ball, played further forward in the
 * stance. Nothing about the spin is scripted; these are only the set-up's start values. The account and the
 * measurements: docs/superpowers/specs/2026-12-27-mallet-topspin-design.md.
 */
import type { World } from "../engine/types";
import type { ShotStart } from "./jump";
import { canonicalPower, swingMakeOf, textBook } from "./play";

/** From the shoulder to the hands (m), the arms nearly straight: an assumption. */
const ARM = 0.6;

/**
 * The share of the backswing the arms make: an assumption, the one at which arms and mallet swing about the shoulder as
 * one, the hands then moving at about 0.4 of the head's pace, as their distances from the shoulder have it.
 */
const ARMS_SHARE = 0.3;

/** How far behind their usual place the feet are (m): an assumption for "a little further back". */
const FEET_BACK = 0.2;

/**
 * How far below the face's centre the ball is met (m): the mallet held this much higher, for a head still rising at the
 * ball was lower before it, and at the usual height scuffs the lawn there.
 */
const HELD_HIGHER = 0.01;

/**
 * The topspin shot's start values, from the user's account: "like a drive but I continue the stroke by letting my arms
 * swing up through the contact with the ball", the feet further back and the lean the usual stroke's.
 */
export function topspinStart(world: World): ShotStart {
    const plan = textBook("single-ball");
    return {
        plan: { ...plan, feet: plan.feet - FEET_BACK },
        extras: { up: -HELD_HIGHER, make: { ...swingMakeOf("single-ball"), carry: ARMS_SHARE, handArc: ARM } },
        power: canonicalPower("single-ball", world),
    };
}
