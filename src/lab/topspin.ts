/**
 * The arms swinging up through a single ball, as they do where the feet are set back: `armsAt` for any place of the
 * feet, and the single ball with top, a named shot with them 20 cm back. Nothing about the spin is scripted. The account
 * and the measurements: docs/superpowers/specs/2026-12-27-mallet-topspin-design.md.
 */
import type { World } from "../engine/types";
import type { ShotStart } from "./jump";
import { canonicalPower, swingMakeOf, textBook } from "./play";

/** From the shoulder to the hands (m), the arms nearly straight: an assumption. */
export const ARM = 0.6;

/**
 * The most of the backswing the arms make: an assumption, the share at which arms and mallet swing about the shoulder as
 * one, the hands then moving at about 0.4 of the head's pace, as their distances from the shoulder have it.
 */
const ARMS_SHARE = 0.3;

/** How far behind their usual place the feet are (m) for that: an assumption for "a little further back". */
const FEET_BACK = 0.2;

/**
 * How far below the face's centre the ball is then met (m): the mallet held this much higher, for a head still rising at the
 * ball was lower before it, and at the usual height scuffs the lawn there.
 */
const HELD_HIGHER = 0.01;

/** What the arms do in a stroke. */
export interface Arms {
    /** The share of the backswing they make, SwingMake's `carry`. */
    readonly share: number;
    /** How much higher the mallet is held for it (m). */
    readonly higher: number;
}

/**
 * The arms' part with the feet `back` (m) behind their usual place: none there or ahead of it. It grows as the square,
 * an assumption, for arms that swing more over the first 10 cm take off more top than the stance puts on.
 */
export function armsAt(back: number): Arms {
    const part = Math.min(1, Math.max(0, back) / FEET_BACK) ** 2;
    return { share: ARMS_SHARE * part, higher: HELD_HIGHER * part };
}

/**
 * The topspin shot's start values, from the user's account: "like a drive but I continue the stroke by letting my arms
 * swing up through the contact with the ball", the feet further back and the lean the usual stroke's.
 */
export function topspinStart(world: World): ShotStart {
    const plan = textBook("single-ball");
    const { share, higher } = armsAt(FEET_BACK);
    return {
        plan: { ...plan, feet: plan.feet - FEET_BACK },
        extras: { up: -higher, make: { ...swingMakeOf("single-ball"), carry: share, handArc: ARM } },
        power: canonicalPower("single-ball", world),
    };
}
