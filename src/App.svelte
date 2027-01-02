<!--
    The app's first screen: one set of inputs decides the shot, a shot's pick only setting them (user ruling
    2026-11-23), and each set-up step those after it (set-up chain design). The swing is the player's own (swing capture
    design); its detail, with every input of it, is there when asked for (the user, 2027-01-01).
-->
<script lang="ts">
    import { onDestroy, type Snippet } from "svelte";
    import type { FramedPlay } from "./lab/frames";
    import { nearestGripAt, type GripPlan } from "./lab/judge";
    import {
        MATCH_START,
        START,
        aimedFrom,
        ballOf,
        ballsAt,
        broughtOn,
        croquetFrom,
        isCannon,
        joinedIn,
        openWorld,
        parted,
        placeFor,
        putOn,
        relaid,
        roomMade,
        runningOf,
        struckBy,
        turnedBySome,
        turns,
        type CourtPoint,
        type Laid,
        type Partway,
        type Place,
        type Waiting,
    } from "./lab/index";
    import {
        changeAim,
        changeStep,
        looksDown,
        ownShot,
        playOf,
        stanceOf,
        standardFeet,
        stepSpan,
        type Aim,
        type OwnShot,
        type SetUpStep,
        type Stroke,
    } from "./lab/setUp";
    import { defaultProfile } from "./engine/swing/profile";
    import { faceHalfHeight } from "./engine/impact/shape";
    import { headShapeOf } from "./engine/swing/buildContact";
    import Badges from "./viewer/Badges.svelte";
    import Cast from "./viewer/Cast.svelte";
    import Compare from "./viewer/compare/Compare.svelte";
    import CourtMap from "./viewer/CourtMap.svelte";
    import FineTurn from "./viewer/FineTurn.svelte";
    import Inputs from "./viewer/Inputs.svelte";
    import Lift from "./viewer/Lift.svelte";
    import Peek from "./viewer/Peek.svelte";
    import Readout from "./viewer/Readout.svelte";
    import SceneView from "./viewer/SceneView.svelte";
    import StanceCanvas from "./viewer/StanceCanvas.svelte";
    import SideOn from "./viewer/SideOn.svelte";
    import Struck from "./viewer/Struck.svelte";
    import TimeBar from "./viewer/TimeBar.svelte";
    import TopDown from "./viewer/TopDown.svelte";
    import { NAMES } from "./viewer/balls";
    import type { Held } from "./viewer/courtMap";
    import { loadData } from "./viewer/data";
    import { departuresOf } from "./viewer/departures";
    import type { SideView } from "./viewer/draw";
    import { savedHolding, saveHolding, type Holding } from "./viewer/grips";
    import { markersFor, saveSetFor, savedSetFor } from "./viewer/markers";
    import { plannedPath, type PathSample } from "./viewer/plannedPath";
    import { keepLawn, savedLawn, textOf } from "./viewer/keptLawn";
    import { createRunner, type WorkerLike } from "./viewer/runner";
    import {
        aimCamera,
        arrowheadCamera,
        lookingAhead,
        lookingDown,
        lookingFrom,
        standingBack,
        type Camera,
    } from "./viewer/scene";
    import { STEPS, feetSay } from "./viewer/say";
    import { FIRST, laidOut, playable, startOn, usualShot, type Shot } from "./viewer/shots";
    import type { Seen, StanceView } from "./viewer/stance";
    import type { Stage } from "./viewer/stages";
    import { movedFrom, withStep, type Step } from "./viewer/steps";
    import { codeOf } from "./viewer/rules";
    import { tellPlay } from "./viewer/swung";

    const RADIUS = openWorld(10).ball.radius;
    const HEAD = {
        length: defaultProfile.mallet.headLength,
        halfHeight: faceHalfHeight(headShapeOf(defaultProfile.mallet.head)),
        shaft: defaultProfile.mallet.shaftLength,
    };

    let grips = $state<readonly GripPlan[]>([]);
    let loadError = $state("");

    let lawn = $state(10);
    /** Whether the comparison mode, beside a filmed clip, is shown (comparison mode design). */
    let comparing = $state(false);

    let shot = $state.raw<Shot>(FIRST);
    /** The lawn laid out, by its shot's id; null once the player has changed it. */
    let position = $state<string | null>(null);
    /** The shot picked, on the aim as it stands, and the set-up and swing as the player has them. */
    let own = $state.raw<OwnShot>(ownShot(FIRST.type, FIRST.start(10)));
    let stroke = $state.raw<Stroke>(ownShot(FIRST.type, FIRST.start(10)));
    const play = $derived(playOf(own, stroke));
    /** Where on the court the stroke is played, and whether the player put it there, so that another shot stays there. */
    let place = $state.raw<Place>(START);
    let placed = false;
    /** Where the balls not in the stroke lie, but for those off the lawn. */
    let others = $state.raw<readonly CourtPoint[]>([]);
    /** Which of the four each ball is, the striker's first. */
    const IN_TURN: readonly number[] = NAMES.map((_, i) => i);
    let order = $state.raw(IN_TURN);
    /** The balls the last shot left partway through a hoop, where they came to lie. */
    let partway = $state.raw<readonly Partway[]>([]);
    /** The balls off the lawn, each until it is played. */
    let waiting = $state.raw<readonly Waiting[]>([]);
    let stage = $state<Stage>("aim");
    /** Whether the swing's detail has been asked for, in place of the player's own swing. */
    let detailed = $state(false);
    const byHand = $derived(stage === "swing" && !detailed);
    /** Which of the swing's views is large, the other in its corner. */
    let large = $state<"court" | "stroke">("stroke");
    /** How the player holds the mallet, whatever the shot. */
    let holding = $state.raw(savedHolding());
    function hold(next: Holding): void {
        holding = next;
        saveHolding(next);
    }
    /** The games the lawn is marked for, whatever the shot, and so what stands round it. */
    let setFor = $state(savedSetFor());
    const markers = $derived(markersFor(setFor));
    const code = $derived(codeOf(setFor));

    let framed = $state<FramedPlay | null>(null);
    let played = $state<number | null>(null);
    let running = $state(false);
    let runError = $state("");

    let t = $state(0);
    /** Whether the detail's shot is to be seen played, once its Run is back, and how often it has been asked for. */
    let watching = $state(false);
    let plays = $state(0);
    const shown = $derived(watching && runError === "" && (framed === null || framed.rejected === null));

    // The sweep gripped straight strokes, or nearly: past this split (rad) its grips and timings say nothing of the shot.
    const SWEPT_SPLIT = (10 * Math.PI) / 180;
    const nearest = $derived(
        Math.abs(play.plan.split) <= SWEPT_SPLIT ? nearestGripAt(grips, play.type, play.plan, play.power) : null,
    );
    const planned = $derived.by((): { path: PathSample[] | null; why: string } => {
        try {
            return { path: plannedPath(play.type, play.plan, play.power, play.extras), why: "" };
        } catch (error) {
            return { path: null, why: error instanceof Error ? error.message : String(error) };
        }
    });
    const runBlocked = $derived(planned.path === null ? planned.why : running ? "running" : "");
    /** The furthest ahead (m) a rush's or a bombard's balls, a hoop or the peg are kept on the side-on canvas. */
    const RUSH_REACH = 1.5;
    const rush = $derived(own.aim.rush ?? null);
    const third = $derived(own.aim.third ?? null);
    const goal = $derived(own.aim.goal ?? null);
    /** The balls where they lie on the court, and the aim. */
    const laid = $derived<Laid>({ place, aim: own.aim, others, order, partway, waiting });
    const startBalls = $derived(ballsAt(own.aim).map(({ along, across }) => ({ x: along, z: RADIUS, across })));
    const notch = $derived(arrowheadCamera(laid));
    /** The aim's views, and the one shown large, which only the player changes (user ruling 2026-12-28). */
    const AIM_VIEWS = { line: "Aim line", arrowhead: "Arrowhead", lawn: "Lawn" } as const;
    type AimView = keyof typeof AIM_VIEWS;
    let enlarged = $state<AimView>("line");
    /** What a drag in any of them moves, one of the four balls or the aim, which only the player changes too. */
    let moving = $state<Held>("aim");
    /** The same as the views have it: a ball by its place in the stroke. */
    const chosen = $derived<Held>(moving === "aim" || !order.includes(moving) ? "aim" : order.indexOf(moving));
    /** The ball chosen, where it waits off the lawn: a drag then still turns the aim. */
    const off = $derived(moving === "aim" || order.includes(moving) ? null : moving);
    const choose = (next: Held): void => {
        moving = next === "aim" ? next : ballOf(laid, next);
    };
    /** The balls by name, the striker's first, and how many lie joined. */
    const named = $derived(order.map((ball) => NAMES[ball] ?? "ball"));
    const joined = $derived(joinedIn(laid));
    /** What a shot played on from is called, to be undone. */
    const shotSaid = $derived(`${named[0]}'s shot`);
    /** What a joined ball is in the stroke, the striker's first (the user's words, 2026-12-29). */
    const ROLES = ["striker's", "croqueted", "other", "other"] as const;
    /** The ball chosen, where it is on its own and not the striker's: it may be played, or croquet taken from it. */
    const other = $derived(chosen !== "aim" && chosen >= joined && chosen > 0 ? chosen : null);
    const croquet = $derived(other === null ? null : croquetFrom(laid, other));
    const movingText = $derived.by(() => {
        if (off !== null) {
            return `${NAMES[off]?.replace(/^./, (c) => c.toUpperCase())} is off the lawn`;
        }
        if (chosen === "aim") {
            return "Turning the aim";
        }
        if (chosen < joined && joined > 1) {
            if (chosen === 1) {
                return `Moving ${joined === 4 ? "all four" : joined === 3 ? "all three" : "both"} balls`;
            }
            return chosen === 3 ? `Turning ${named[3]} round the others` : `Turning ${named[chosen]} round ${named[1]}`;
        }
        return `Moving the ${named[chosen]} ball`;
    });
    /** All that a step changes, and undo brings back. None of it is changed in place, so that it costs little to keep. */
    interface Lawn {
        readonly shot: Shot;
        readonly own: OwnShot;
        readonly stroke: Stroke;
        readonly place: Place;
        readonly placed: boolean;
        readonly others: readonly CourtPoint[];
        readonly order: readonly number[];
        readonly partway: readonly Partway[];
        readonly waiting: readonly Waiting[];
        readonly position: string | null;
        readonly moving: Held;
    }
    const asItIs = (): Lawn => ({
        ...{ shot, own, stroke, place, placed, others, order, partway, waiting, position, moving },
    });
    const laidIn = ({ place, own, others, order, partway, waiting }: Lawn): Laid => ({
        place,
        aim: own.aim,
        others,
        order,
        partway,
        waiting,
    });
    /**
     * The lawn as it was when a pointer, or a slider's key, went down, null once it is up: for what one drag does to be one
     * step, and for balls joined and taken off again in passing.
     */
    let before = $state.raw<{ readonly by: number | string; readonly drag: number; readonly was: Lawn } | null>(null);
    let drags = 0;
    const holdBy = (by: number | string): void => {
        drags += 1;
        before = { by, drag: drags, was: asItIs() };
    };
    const letGo = (by: number | string): void => {
        if (by === before?.by) {
            before = null;
        }
    };
    /** Where on the map the player looks from, while it is held, and whether that is in the window's upper half. */
    let spot = $state.raw<CourtPoint | null>(null);
    let high = $state(false);
    function pointerDown({ pointerId, isPrimary, clientY }: PointerEvent): void {
        if (isPrimary) {
            high = clientY < window.innerHeight / 2;
        }
        // Another finger put down leaves the first one's drag as it is.
        if (before === null || isPrimary) {
            holdBy(pointerId);
        }
    }
    function keyDown({ key, repeat, target }: KeyboardEvent): void {
        if (!repeat && target instanceof HTMLInputElement && target.type === "range") {
            holdBy(key);
        }
    }

    /** What has been done since the app was opened, the last of it last (rehearsal design §6). */
    let steps = $state.raw<readonly Step<Lawn>[]>([]);
    /** Keeps what was just done to the lawn as it `was`, told as `says`, or by the balls that have moved. */
    function keepStep(was: Lawn, says: string | null, during: string | null = null): void {
        steps = withStep(steps, { was, says, during });
    }
    /** keepStep for balls moved by hand: from where they were as the drag began, if they are dragged. */
    function keepMove(was: Lawn): void {
        const from = before?.was ?? was;
        const held = from.moving === "aim" ? null : from.moving;
        keepStep(from, movedFrom(laidIn(from), laid, held), before === null ? null : `drag ${before.drag}`);
    }
    function undo(): void {
        const last = steps.at(-1);
        if (last === undefined) {
            return;
        }
        steps = steps.slice(0, -1);
        ({ shot, own, stroke, place, placed, others, order, partway, waiting, position, moving } = last.was);
        step = null;
        look = look === "down" ? look : null;
        replay();
    }
    /** Whether the views are laid out for joined balls: not until the drag that joins them is over, lest they shift. */
    let forPair = $state(false);
    $effect.pre(() => {
        if (before === null) {
            forPair = joined > 1;
        }
    });
    /** Whether the set-up's views have the feet from above among them: likewise only once a drag is over. */
    let below = $state(false);
    $effect.pre(() => {
        const next = looksDown(own, stroke);
        if (before === null) {
            below = next;
        }
    });
    const pairShown = $derived(forPair && notch !== null);
    /** The joined balls, the striker's first, and those on their own, as the buttons have them. */
    const group = $derived(pairShown ? order.slice(0, joined) : []);
    const alone = $derived(IN_TURN.filter((ball) => !group.includes(ball)));
    /** Whether the lawn is close up on the balls. */
    let close = $state(false);
    const mainView = $derived(enlarged === "arrowhead" && !pairShown ? "line" : enlarged);
    /**
     * How else than from close behind the balls the main view, along the lawn, may be had (the user, 2026-12-30): stood
     * back, of the target a little larger, or straight down on the balls. Looking ahead lasts until the balls or the aim
     * are moved in any way but by a small turn.
     */
    const LOOKS = {
        back: { says: "Stand back", tells: "See the balls and the target in one line" },
        ahead: { says: "Look ahead", tells: "See the target a little larger" },
        down: { says: "Look down", tells: "See the balls from above, close up" },
    } as const;
    type Look = keyof typeof LOOKS;
    let look = $state<Look | null>(null);
    /** What is up the view from above: where the view was looking, kept, so that the balls lie still as the aim turns. */
    let upward = $state(0);
    const seenIn = (key: AimView, camera: Camera): Camera =>
        key !== mainView || look === null
            ? camera
            : look === "down"
              ? lookingDown(laid, upward)
              : (look === "back" ? standingBack : lookingAhead)(camera);
    function lookBy(next: Look | null): void {
        look = next;
        upward = (mainView === "arrowhead" ? notch : null)?.bearing ?? place.bearing;
    }
    function enlarge(next: AimView): void {
        enlarged = next;
        lookBy(look);
    }
    /** Whether the aim line and the arrowhead lie side by side, one of them large, to be swapped by the arrow between. */
    const swappable = $derived(pairShown && mainView !== "lawn");
    /** Whether the player is stood back, only to look: no ball is moved then, nor the aim (the user, 2026-12-30). */
    const still = $derived(stage === "aim" && look === "back" && mainView !== "lawn");
    const departures = $derived(departuresOf(play.type, play.plan, framed?.sample.strokeEffort ?? 0));
    // Before a Run the planned path's span, so the swing replays along it (hands-from-lean design §5.2).
    const frameSpan = $derived.by(() => {
        if (framed !== null && framed.frames.length > 0) {
            return { start: (framed.frames[0] as { t: number }).t, end: framed.finish };
        }
        const path = planned.path ?? [];
        const [first, final] = [path[0], path[path.length - 1]];
        return first === undefined || final === undefined ? { start: 0, end: 0 } : { start: first.t, end: final.t };
    });
    /** The set-up's mallet at the ball, with the shot's usual one where the player has moved it. */
    const stanceView: StanceView = $derived({
        stance: stanceOf(own, stroke),
        usual: stroke.setUp === own.setUp ? null : stanceOf(own, own),
        standardFeet: standardFeet(own, stroke),
        balls: startBalls,
        radius: RADIUS,
        head: HEAD,
        goal,
        holding,
        away: own.aim.away ?? false,
        place,
    });
    /** The step of the set-up last taken hold of. */
    let step = $state<SetUpStep | null>(null);
    const view: SideView = $derived({
        path: planned.path,
        framed,
        t,
        balls: startBalls,
        radius: RADIUS,
        head: HEAD,
        feet: stanceView.stance.feet,
        goal,
        ...(rush === null && goal === null && (third === null || isCannon(third)) ? {} : { reach: RUSH_REACH }),
    });

    // Any input changed: the old play is discarded and a Run follows once the inputs settle. The new play waits for the
    // player to press Play (user ruling 2026-12-28).
    let requests = $state(0);
    let pending = $state(false);
    function replay(): void {
        framed = null;
        played = null;
        runError = "";
        t = frameSpan.start;
        watching = false;
        pending = true;
        requests += 1;
    }
    $effect(() => {
        void requests;
        if (!pending || (runBlocked !== "" && runBlocked !== "running")) {
            return;
        }
        const id = setTimeout(() => {
            pending = false;
            void run();
        }, 250);
        return () => clearTimeout(id);
    });

    const runner = createRunner(
        () => new Worker(new URL("./viewer/worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerLike,
    );
    onDestroy(() => runner.dispose());

    /**
     * Lays out `next`'s lawn, with the shot it is for: every input set to its values (user ruling 2026-11-23). One at a
     * hoop or the peg is put before one, a cannon in its corner and a match where its balls are played in; any other is
     * played from where the player has put the ball, if they have. The balls not in it go back to where a match has them
     * wait.
     */
    function layOut(next: Shot): void {
        look = null;
        const start = laidOut(next, lawn);
        shot = start.shot;
        position = next.id;
        const { aim } = start.own;
        const { goal: ahead } = aim;
        const somewhere = ahead === undefined ? next.place?.(aim.split) : placeFor(ahead, START);
        if (somewhere !== undefined) {
            place = somewhere;
            placed = false;
        } else if (!placed) {
            place = START;
        } else {
            place = broughtOn({ place, aim }).place;
        }
        own = ahead === undefined ? { ...start.own, aim: aimedFrom(aim, place) } : start.own;
        stroke = start.stroke;
        order = next.waiting === undefined ? IN_TURN : IN_TURN.slice(0, 1);
        partway = [];
        waiting = next.waiting ?? [];
        others =
            roomMade({ place, aim: own.aim, others: MATCH_START.slice(ballsAt(own.aim).length, order.length) })
                .others ?? [];
        replay();
    }

    function moveStep(next: SetUpStep, value: number): void {
        stroke = changeStep(own, stroke, next, value);
        replay();
    }

    /** The shot's usual set-up and swing, the player facing as now. */
    function backToUsual(): void {
        ({ own, stroke } = changeAim(own, own, own.aim));
        step = null;
        replay();
    }

    /** `next` on the lawn as it lies, the set-up and swing at its usual values. */
    function pickShot(next: Shot): void {
        shot = next;
        own = ownShot(next.type, startOn(next, own.aim, lawn));
        stroke = own;
        step = null;
        replay();
    }

    function endLookingAhead(fine = false): void {
        if (look === "ahead" && !fine) {
            look = null;
        }
    }

    /**
     * The balls laid, and aimed, as the player has just moved them, with whatever hoop or peg is then ahead. Balls joined
     * or parted take their usual shot, or the one from before the drag where it is back to those. `fine`: by a small turn.
     */
    function lay(next: Laid, fine = false): void {
        if (next === laid || still) {
            return;
        }
        const was = asItIs();
        endLookingAhead(fine);
        place = next.place;
        placed = true;
        others = roomMade(next).others ?? [];
        order = next.order ?? IN_TURN;
        waiting = next.waiting ?? waiting;
        position = null;
        const aim = aimedFrom(next.aim, next.place);
        if (playable(shot, aim)) {
            standAt(aim);
        } else if (before !== null && playable(before.was.shot, aim)) {
            ({ shot, own, stroke } = before.was);
            standAt(aim);
        } else {
            own = { ...own, aim };
            pickShot(usualShot(aim));
        }
        if (!fine) {
            keepMove(was);
        } else if (moving !== "aim") {
            keepStep(was, `moving ${NAMES[moving]}`, `small turns of ${moving}`);
        }
    }

    /**
     * Another aim; one that moves the hoop or peg ahead moves the ball, for they stand still, and one with balls the
     * shot is not played with takes their usual shot.
     */
    function aimAt(aim: Aim): void {
        const was = asItIs();
        endLookingAhead();
        if (aim.goal !== own.aim.goal) {
            place = aim.goal === undefined ? START : placeFor(aim.goal, place);
            placed = placed && aim.goal !== undefined;
            others = roomMade({ place, aim, others }).others ?? [];
        } else {
            const next = relaid(laid, aim);
            others = next.others ?? [];
            order = next.order ?? IN_TURN;
            waiting = next.waiting ?? waiting;
            if (next.place !== place) {
                place = next.place;
                placed = true;
                aim = aimedFrom(next.aim, place);
            }
        }
        position = null;
        if (playable(shot, aim)) {
            standAt(aim);
        } else {
            own = { ...own, aim };
            pickShot(usualShot(aim));
        }
        keepMove(was);
    }

    /** `aim` with all after it as it was. */
    function standAt(aim: Aim): void {
        ({ own, stroke } = changeAim(own, stroke, aim));
        replay();
    }

    async function run(): Promise<void> {
        running = true;
        runError = "";
        const asked = { play, lawn, place, others, running: runningOf(laid) };
        try {
            const { type, plan, power, extras, firmness } = asked.play;
            const result = await runner.run({
                type,
                plan,
                power,
                lawn,
                extras: { ...extras, court: asked.place, others: asked.others, running: asked.running },
                firmness,
            });
            // A Run whose inputs have since changed is dropped: the swing shown is the inputs' own.
            if (result === "superseded") {
                return;
            }
            const { play: p, lawn: l, place: at, others: about } = asked;
            if (p !== play || l !== lawn || at !== place || about !== others) {
                pending = true;
                requests += 1;
                return;
            }
            framed = result.framed;
            played = result.firmness;
            t = frameSpan.start;
        } catch (error) {
            runError = error instanceof Error ? error.message : String(error);
        } finally {
            running = false;
        }
    }

    /** Opens `next`, on its view, with the shot back at its start. */
    function openStage(next: Stage): void {
        stage = next;
        large = "stroke";
        watching = false;
        t = frameSpan.start;
        window.scrollTo(0, 0);
    }
    function showDetail(next: boolean): void {
        detailed = next;
        openStage("swing");
    }
    function watch(): void {
        watching = true;
        plays += 1;
    }

    /**
     * Back to the aim with the balls lying as `next` has them, for their usual shot: a step told as `says`. In a croquet
     * stroke the striker's ball is taken round the other first, and the aim comes last.
     */
    function playOn(next: Laid, says: string): void {
        keepStep(asItIs(), says);
        goOn(next);
        moving = joinedIn(next) > 1 ? ballOf(next, 0) : "aim";
        openStage("aim");
    }

    /** The balls as `next` has them, for their usual shot. */
    function goOn(next: Laid): void {
        const aim = aimedFrom(next.aim, next.place);
        place = next.place;
        placed = true;
        others = next.others ?? [];
        order = next.order ?? IN_TURN;
        partway = next.partway ?? [];
        waiting = next.waiting ?? [];
        position = null;
        look = null;
        own = { ...own, aim };
        pickShot(usualShot(aim));
    }

    loadData()
        .then((data) => (grips = data.grips))
        .catch((error: unknown) => (loadError = error instanceof Error ? error.message : String(error)));
    // Opened with the lawn as it was left, or as a match starts (rehearsal design §7).
    layOut(FIRST);
    const asKept = (): string => textOf({ laid, lawn });
    let keeping = asKept();
    const left = savedLawn();
    if (left !== null && textOf(left) !== keeping) {
        lawn = left.lawn;
        goOn(left.laid);
        keeping = asKept();
    }
    $effect(() => {
        // Not while a ball is dragged, for what it is brought to in passing is not where it is put.
        if (before !== null) {
            return;
        }
        const text = asKept();
        if (text !== keeping) {
            keeping = text;
            keepLawn(text);
        }
    });
</script>

<svelte:window
    onpointerdown={pointerDown}
    onpointerup={(e) => letGo(e.pointerId)}
    onpointercancel={(e) => letGo(e.pointerId)}
    onkeydown={keyDown}
    onkeyup={(e) => letGo(e.key)}
    onblur={() => (before = null)}
/>

<main>
    <header>
        <h1>Croquet Shot Lab</h1>
        {#if comparing || !byHand}
            <label class="mode">
                <input type="checkbox" bind:checked={comparing} />
                Compare with a filmed clip
            </label>
        {/if}
        {#if stage === "swing" && !comparing}
            <!-- It takes the focus from the button pressed to come here, now gone. -->
            <div
                class="ways"
                role="group"
                aria-label="Your swing"
                tabindex="-1"
                {@attach (group) => group.focus({ preventScroll: true })}
            >
                {#if byHand}
                    <button type="button" onclick={() => openStage("aim")}>Change the aim</button>
                    <button type="button" onclick={() => openStage("setUp")}>Change the set-up</button>
                {/if}
                <button type="button" data-testid="detail" onclick={() => showDetail(!detailed)}>
                    {detailed ? "Swing it yourself" : "Show the detail"}
                </button>
            </div>
        {/if}
    </header>
    {#if loadError !== ""}
        <p class="error">{loadError}</p>
    {/if}
    {#if comparing}
        <Compare {lawn} />
    {:else}
        {#if byHand}
            <Cast
                {lawn}
                {markers}
                {code}
                topHand={holding.topHand}
                {own}
                {stroke}
                {laid}
                onplayon={(next) => playOn(next, shotSaid)}
            />
        {/if}
        <!-- The inputs are kept, out of sight, while the player swings. -->
        <div class={["layout", { away: byHand }]}>
            <aside>
                <Inputs
                    {stage}
                    {position}
                    {shot}
                    {own}
                    {stroke}
                    {lawn}
                    {setFor}
                    {holding}
                    {laid}
                    {still}
                    onposition={(next) => {
                        keepStep(asItIs(), "the new lawn");
                        layOut(next);
                    }}
                    onshot={pickShot}
                    onaim={aimAt}
                    onstand={standAt}
                    onlay={(next) => lay(next)}
                    onstep={moveStep}
                    onswing={(setting, value) => {
                        stroke = { ...stroke, swing: { ...stroke.swing, [setting]: value } };
                        replay();
                    }}
                    onlawn={(next) => {
                        lawn = next;
                        replay();
                    }}
                    onsetfor={(next) => {
                        setFor = next;
                        saveSetFor(next);
                    }}
                    onhold={(next) => {
                        hold(next);
                    }}
                    onstage={openStage}
                    onplay={frameSpan.end > frameSpan.start ? watch : null}
                />
                {#if stage === "swing"}
                    <!-- Only in the detail: the player is to find it by playing the shot (the user, 2027-01-01). -->
                    <p class="note" data-testid="run-status">
                        {#if running}
                            Working out the shot…
                        {:else if runBlocked !== ""}
                            This cannot be played: {runBlocked}
                        {:else if runError !== ""}
                            {runError}
                        {:else if watching && framed !== null && framed.rejected !== null}
                            This cannot be played: {framed.rejected}
                        {/if}
                    </p>
                {/if}
            </aside>
            <section
                class="stage"
                style:--striker="var(--{named[0]})"
                style:--croqueted="var(--{named[1]})"
                style:--third="var(--{named[2]})"
                style:--fourth="var(--{named[3]})"
            >
                {#if stage === "aim"}
                    <!-- Always there, lest the views move as it comes. -->
                    <button type="button" class="undo" data-testid="undo" disabled={steps.length === 0} onclick={undo}>
                        {steps.length === 0 ? "Undo" : `Undo ${steps.at(-1)?.says}`}
                    </button>
                    <div class={["views", { pair: pairShown }]}>
                        {@render aimView("line", aimLine)}
                        {#if pairShown}
                            {@render aimView("arrowhead", arrowhead)}
                        {/if}
                        {@render aimView("lawn", lawnMap)}
                        {#if swappable}
                            <button
                                type="button"
                                class="swap"
                                data-testid="swap-aim"
                                aria-label="Swap the aim line and the arrowhead"
                                title="Swap the aim line and the arrowhead"
                                onclick={() => enlarge(mainView === "line" ? "arrowhead" : "line")}
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M3 12H21M8 7L3 12L8 17M16 7L21 12L16 17" />
                                </svg>
                            </button>
                        {/if}
                        {@render peek(mainView === "lawn")}
                    </div>
                {:else if stage === "setUp"}
                    <div class={["views", "pair", "set-up", { below }]}>
                        {@render setUpView("close", "Face and ball")}
                        {@render setUpView("side", "Mallet")}
                        {#if below}
                            {@render setUpView("above", "Your feet")}
                        {/if}
                        <figure class="lawn">
                            <CourtMap
                                {laid}
                                framed={null}
                                t={0}
                                large={false}
                                {markers}
                                onlay={(next) => lay(next)}
                                onenlarge={() => undefined}
                                onpeek={(at) => (spot = at)}
                            />
                            <figcaption>Lawn</figcaption>
                        </figure>
                        {@render peek(false)}
                    </div>
                {:else if !byHand && shown}
                    <div class="watched" {@attach (view) => view.scrollIntoView({ block: "nearest" })}>
                        {#if framed === null}
                            <p class="panel">Working out the shot…</p>
                        {:else}
                            <!-- Played again from the panel, it starts again. -->
                            {#key plays}
                                <Struck
                                    {framed}
                                    {laid}
                                    came={{ aimed: place.bearing, line: place.bearing, right: 0, on: 0 }}
                                    told={tellPlay(play, framed, named, code)}
                                    {code}
                                    {markers}
                                    back="Back to the detail"
                                    onback={() => (watching = false)}
                                    onplayon={(next) => playOn(next, shotSaid)}
                                />
                            {/key}
                        {/if}
                    </div>
                {:else if !byHand}
                    <div class="row">
                        <button
                            type="button"
                            data-testid="swap"
                            onclick={() => (large = large === "court" ? "stroke" : "court")}
                        >
                            {large === "court" ? "Show the stroke large" : "Show the court large"}
                        </button>
                    </div>
                    <div class={["canvases", { swapped: large === "court" }]}>
                        <SideOn {view} />
                        <CourtMap
                            {laid}
                            {framed}
                            {t}
                            {code}
                            large={large === "court"}
                            {markers}
                            onlay={(next) => lay(next)}
                            onenlarge={() => (large = "court")}
                        />
                        {#if large === "stroke"}
                            <TopDown
                                split={own.aim.split}
                                departures={framed?.departures ?? null}
                                {framed}
                                {t}
                                {rush}
                                {third}
                                {goal}
                            />
                        {/if}
                    </div>
                {/if}
                {#if stage === "swing" && !byHand && !shown}
                    <TimeBar
                        {t}
                        start={frameSpan.start}
                        end={frameSpan.end}
                        disabled={frameSpan.end <= frameSpan.start}
                        onseek={(next) => (t = next)}
                    />
                {/if}
                {#if stage === "swing" && !byHand}
                    <Badges
                        outcome={framed === null
                            ? null
                            : { klass: framed.sample.klass, reason: framed.sample.reason, rejected: framed.rejected }}
                        {departures}
                        timing={nearest?.grip ?? null}
                    />
                    {#if framed !== null && framed.rush !== null}
                        <Lift {framed} rush={framed.rush} {t} />
                    {/if}
                    <Readout
                        {lawn}
                        split={own.aim.split}
                        power={play.power}
                        {framed}
                        firmness={played}
                        balls={named}
                        {code}
                    />
                {/if}
            </section>
        </div>
    {/if}
</main>

{#snippet setUpView(seen: Seen, name: string)}
    {@const main = seen === "side"}
    {@const said = main ? (step === "up" ? null : step) : seen === "close" ? "up" : "feet"}
    <figure class={{ main, above: seen === "above", close: seen === "close" }}>
        <StanceCanvas
            {name}
            view={stanceView}
            {seen}
            values={stroke.setUp}
            usual={(of) => stepSpan(own, stroke, of).usual}
            onhold={(of) => (step = of)}
            onstep={moveStep}
        />
        <div class="tools">
            <span class="said" data-testid={`said-${seen}`}>
                {said === null
                    ? "Drag a round handle"
                    : `${STEPS[said].name}: ${STEPS[said].shown(stroke.setUp[said])}`}
                {#if said === "feet" && !(main && looksDown(own, stroke)) && feetSay(own, stroke) !== ""}
                    ({feetSay(own, stroke)})
                {/if}
            </span>
            {#if main}
                <button type="button" disabled={stroke.setUp === own.setUp} onclick={backToUsual}>
                    Back to usual
                </button>
            {/if}
        </div>
        {#if seen === "above"}
            <div class="tools">
                <button
                    type="button"
                    data-testid="style"
                    onclick={() => hold({ ...holding, style: holding.style === "side" ? "centre" : "side" })}
                >
                    {holding.style === "side" ? "Switch to centre" : "Switch to side"}
                </button>
            </div>
        {/if}
        <figcaption>{name}</figcaption>
    </figure>
{/snippet}

{#snippet aimLine()}
    <SceneView
        name={AIM_VIEWS.line}
        {laid}
        camera={seenIn("line", aimCamera(laid))}
        {markers}
        down
        {still}
        {chosen}
        onchoose={choose}
        onlay={(next) => lay(next)}
    />
{/snippet}

{#snippet arrowhead()}
    {#if notch !== null}
        <SceneView
            name={AIM_VIEWS.arrowhead}
            {laid}
            camera={seenIn("arrowhead", notch)}
            {markers}
            {still}
            {chosen}
            onchoose={choose}
            onlay={(next) => lay(next)}
        />
    {/if}
{/snippet}

{#snippet lawnMap()}
    <CourtMap
        {laid}
        framed={null}
        t={0}
        large
        {markers}
        {close}
        {still}
        {chosen}
        onchoose={choose}
        onlay={(next) => lay(next)}
        onenlarge={() => undefined}
        onpeek={close ? undefined : (at) => (spot = at)}
    />
{/snippet}

{#snippet peek(aside: boolean)}
    {#if spot !== null}
        <figure class={["peek", { aside, low: high }]} data-testid="peek">
            <Peek name="From where you are pressing" {laid} camera={lookingFrom(laid, spot)} {markers} />
        </figure>
    {/if}
{/snippet}

{#snippet ballButton(ball: number, role: string)}
    {@const label = `Move ${NAMES[ball]}${role}`}
    <button
        type="button"
        class="ball {NAMES[ball]}"
        aria-pressed={moving === ball}
        aria-label={label}
        title={label}
        onclick={() => (moving = ball)}
    ></button>
{/snippet}

{#snippet lookingOnly()}
    <p class="chooser" data-testid="looking">Press “Stand back” again to aim</p>
{/snippet}

{#snippet chooser()}
    <div class="chooser" role="group" aria-label="What a drag moves">
        <span data-testid="chosen">{movingText}</span>
        {#if off !== null}
            <div class="take">
                <button
                    type="button"
                    data-testid="play-ball"
                    onclick={() => playOn(struckBy(laid, off, code), `playing ${NAMES[off]}`)}
                >
                    Play {NAMES[off]}
                </button>
                <button type="button" data-testid="put-on" onclick={() => lay(putOn(laid, off))}>
                    Put {NAMES[off]} on the lawn
                </button>
            </div>
        {:else if other !== null}
            <div class="take">
                <button
                    type="button"
                    data-testid="play-ball"
                    onclick={() => playOn(struckBy(laid, ballOf(laid, other), code), `playing ${named[other]}`)}
                >
                    Play {named[other]}
                </button>
                {#if croquet !== null}
                    <button
                        type="button"
                        data-testid="take-croquet"
                        onclick={() => playOn(croquet, `taking croquet from ${named[other]}`)}
                    >
                        Take croquet from {named[other]}
                    </button>
                {/if}
            </div>
        {/if}
        {#if group.length > 0}
            <div class="group" role="group" aria-label="Joined balls" data-testid="group">
                {#each group as ball, i (ball)}
                    <div class="role">
                        {@render ballButton(ball, `, the ${ROLES[i]} ball`)}
                        <small aria-hidden="true">{ROLES[i]}</small>
                    </div>
                {/each}
                <button type="button" class="part" data-testid="part" onclick={() => lay(parted(laid))}>
                    {joined > 2 ? `Take ${named[joined - 1]} away` : "Separate"}
                </button>
            </div>
        {/if}
        {#each alone as ball (ball)}
            {@render ballButton(ball, "")}
        {/each}
        <button type="button" aria-pressed={moving === "aim"} title="Turn the aim" onclick={() => (moving = "aim")}>
            Aim
        </button>
    </div>
{/snippet}

{#snippet aimView(key: AimView, body: Snippet)}
    <figure class={{ main: key === mainView }}>
        {@render body()}
        <div class="tools">
            {#if key === mainView}
                {#if still}
                    {@render lookingOnly()}
                {:else}
                    {@render chooser()}
                {/if}
                <FineTurn
                    what={chosen === "aim" ? "the aim" : `${named[chosen]}`}
                    disabled={still || !turns(laid, chosen)}
                    onturn={(by) => lay(turnedBySome(laid, chosen, by), true)}
                >
                    {#if key !== "lawn"}
                        {#each Object.entries(LOOKS) as [way, { says, tells }] (way)}
                            <button
                                type="button"
                                aria-pressed={look === way}
                                data-testid="look-{way}"
                                title={look === way ? "See the balls from close behind again" : tells}
                                onclick={() => lookBy(look === way ? null : (way as Look))}
                            >
                                {says}
                            </button>
                        {/each}
                    {/if}
                </FineTurn>
            {/if}
            {#if key === "lawn"}
                <button
                    type="button"
                    onclick={() => {
                        close = !close;
                        // Another finger may be holding the map, which is then no longer looked from.
                        spot = null;
                    }}
                >
                    {close ? "Whole lawn" : "Zoom in"}
                </button>
            {/if}
            {#if key !== mainView && (key === "lawn" || !swappable)}
                <button type="button" aria-label={`Enlarge: ${AIM_VIEWS[key]}`} onclick={() => enlarge(key)}>
                    Enlarge
                </button>
            {/if}
        </div>
        <figcaption>{key === mainView && look === "down" ? "From above" : AIM_VIEWS[key]}</figcaption>
    </figure>
{/snippet}
