/**
 * Reference for a ball–ball collision on the turf: every contact soft, by the impact's own pair law (contactLaw.ts) and
 * turf bed (turfBed.ts), stepped at IMPACT_DT until both balls have left the bed's first rebound. Test-only: phase 2
 * resolves the same collision in an instant and lands a ball driven down (resolve.ts, impact/landing.ts).
 */
import { add, cross, dot, scale, sub, vec3, ZERO, type Vec3 } from "../../../src/engine/math/vec3";
import { carrySpring, frictionStep, lawFromContactTime, normalForce } from "../../../src/engine/impact/contactLaw";
import { ballBallContact, pointVelocity } from "../../../src/engine/impact/contacts";
import { IMPACT_DT } from "../../../src/engine/impact/integrate";
import { bedLawOf, bedLoad, bedRelax, newBallBed, staticSink } from "../../../src/engine/impact/turfBed";
import type { BallState, World } from "../../../src/engine/types";

/** A ball after a soft collision: its state `SOFT_TIME` after the start, and its greatest rise (m) by then. */
export interface SoftBall {
    readonly state: BallState;
    readonly rise: number;
}

/** How long (s) the collision and the bed's rebound are followed: past the top of a hop of 5 cm. */
const SOFT_TIME = 0.12;

/** The striker's ball starts this far (m) short of the other. */
const RUN_IN = 0.001;

/**
 * A ball at `speed` (m/s) along +x, with `roll` of true rolling's spin, into the middle of a ball at rest at `at` on
 * `world`'s lawn: the striker's ball, then the struck one.
 */
export function softCollision(world: World, at: Vec3, speed: number, roll: number): readonly [SoftBall, SoftBall] {
    const { radius: R, mass } = world.ball;
    const inertia = 0.4 * mass * R * R;
    const law = bedLawOf(world.lawn.surfaceAt(at));
    const { restitution, friction } = world.ballBall;
    const pair = lawFromContactTime(mass / 2, restitution, world.ballBallContactTime, friction);
    const weight = vec3(0, 0, 0 - mass * world.gravity);
    const z = R - staticSink(at.x, at.y, R, mass * world.gravity, law);
    let states: BallState[] = [
        {
            position: vec3(at.x - 2 * R - RUN_IN, at.y, z),
            velocity: vec3(speed, 0, 0),
            angularVelocity: vec3(0, (roll * speed) / R, 0),
        },
        { position: vec3(at.x, at.y, z), velocity: ZERO, angularVelocity: ZERO },
    ];
    const beds = states.map(() => newBallBed(law, IMPACT_DT));
    const rise = [0, 0];
    let spring = ZERO;
    let slid = false;
    for (let t = 0; t < SOFT_TIME; t += IMPACT_DT) {
        const loads = states.map((s, i) => bedLoad(beds[i] as (typeof beds)[number], s, R, IMPACT_DT));
        const forces = loads.map((l) => (l === null ? weight : add(weight, l.force)));
        const torques = loads.map((l) => l?.torque ?? ZERO);
        const [a, b] = states as [BallState, BallState];
        const contact = ballBallContact(a.position, b.position, R);
        if (contact !== null) {
            const { normal, point, depth } = contact;
            const velocityOf = (s: BallState): Vec3 => pointVelocity(s.position, s.velocity, s.angularVelocity, point);
            const u = sub(velocityOf(b), velocityOf(a));
            const along = dot(u, normal);
            const pressed = normalForce(pair, depth, 0 - along);
            const stiffness = pair.tangentialStiffness;
            const carried = carrySpring(spring, normal, stiffness, stiffness);
            const rub = frictionStep(pair, carried, sub(u, scale(normal, along)), IMPACT_DT, pressed, slid);
            spring = rub.spring;
            slid = rub.sliding;
            const force = add(scale(normal, pressed), rub.force);
            forces[1] = add(forces[1] as Vec3, force);
            torques[1] = add(torques[1] as Vec3, cross(sub(point, b.position), force));
            forces[0] = sub(forces[0] as Vec3, force);
            torques[0] = sub(torques[0] as Vec3, cross(sub(point, a.position), force));
        }
        states = states.map((s, i) => {
            const velocity = add(s.velocity, scale(forces[i] as Vec3, IMPACT_DT / mass));
            const position = add(s.position, scale(velocity, IMPACT_DT));
            rise[i] = Math.max(rise[i] as number, position.z - R);
            const spin = add(s.angularVelocity, scale(torques[i] as Vec3, IMPACT_DT / inertia));
            return { position, velocity, angularVelocity: spin };
        });
        beds.forEach(bedRelax);
    }
    const ballOf = (i: number): SoftBall => ({ state: states[i] as BallState, rise: rise[i] as number });
    return [ballOf(0), ballOf(1)];
}
