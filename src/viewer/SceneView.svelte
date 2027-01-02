<!--
    A view of the balls on the court in three dimensions (three stages design §3). A drag moves what is chosen, a ball or
    the aim; a ball pressed is chosen, and by a double tap off the balls the aim. The view turns with the striker's ball going round the croqueted, and down the
    aim with the aim; else, and from above, it keeps still until the drag is let go.
-->
<script lang="ts">
    import { untrack } from "svelte";
    import { cubicOut } from "svelte/easing";
    import { Tween } from "svelte/motion";
    import { draggedTo, liesOf, turnOf, type CourtPoint, type Laid } from "../lab/index";
    import type { Held } from "./courtMap";
    import { coloursOf, fitCanvas } from "./draw";
    import type { Marking } from "./markers";
    import {
        aimedRound,
        ballAt,
        ballSeen,
        between,
        drawScene,
        heldIn,
        reachIn,
        swept,
        zoomFor,
        zoomOf,
        type Camera,
    } from "./scene";
    import { redraws } from "./redraws.svelte";
    import { TAP, Taps } from "./taps";

    interface Props {
        name: string;
        laid: Laid;
        camera: Camera;
        /** The flags and pegs round the lawn, and a game's on its hoops. */
        markers: readonly Marking[];
        /** Whether the view is down the aim. */
        down?: boolean;
        /** Whether it is only to be looked at: a drag moves nothing. */
        still?: boolean;
        /** The balls a drag may move; absent, all of them. */
        free?: readonly number[] | undefined;
        /** What a drag moves. */
        chosen: Held;
        onchoose: (chosen: Held) => void;
        onlay: (laid: Laid) => void;
    }
    let { name, laid, camera, markers, down = false, still = false, free, chosen, onchoose, onlay }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let size = $state({ width: 0, height: 0 });
    let held: Held | null = $state(null);
    /** The pointer that holds it: another finger put down meanwhile is let be. */
    let pointer = -1;
    const paired = $derived(laid.aim.type !== "single-ball");
    /** Whether it looks straight down on the balls. */
    const above = $derived(camera.room !== undefined);
    /** Whether the drag sweeps the lawn across, and where the pointer was, last and as it was pressed. */
    let sweeps = false;
    let last = 0;
    let from: readonly [number, number] = [0, 0];
    /** Whether a ball pressed has yet to be dragged. */
    let tapped = false;
    const taps = new Taps();
    /** How far (px) from where a ball is seen it is held, and how far (m) from there it lies: apart only if out of view. */
    let grip = { x: 0, y: 0 };
    let beyond: CourtPoint = { x: 0, y: 0 };
    /** The view as it was pressed: a drag is read in it, so that a view going round does not carry the ball on. */
    let pressed = untrack(() => camera);
    /** The balls as they lay then, and whether the striker's was held, to go round the croqueted. */
    let start = untrack(() => laid);
    let round = false;

    /** How long (ms) the view takes to move where a drag did not take it, and the least such move (rad or m). */
    const EASE = 350;
    const JUMP = 0.1;
    /** JUMP while the view turns with a drag, a quick one going far at each step. */
    const HELD_JUMP = 1;
    const shown = new Tween(
        untrack(() => camera),
        { easing: cubicOut, interpolate: (a, b) => (u) => between(a, b, u) },
    );
    /** How much larger than life it shows things. */
    const zoom = new Tween(
        untrack(() => zoomOf(camera)),
        { easing: cubicOut, duration: EASE },
    );
    const view = $derived<Camera>({ ...shown.current, zoom: zoom.current });
    $effect(() => {
        const to = zoomFor(camera, size.width, size.height);
        // A ball dragged stays under the finger: the view is as large till it is let go.
        if (held === null || sweeps) {
            void zoom.set(to);
        }
    });
    /** Whether the view was kept still for a ball, and has yet to catch up. */
    let behind = false;
    $effect(() => {
        const to = camera;
        const follows = !above && (held === "aim" ? down : round);
        if (held !== null && !follows) {
            behind = true;
            return;
        }
        const was = untrack(() => shown.target);
        const jump = held === null ? JUMP : HELD_JUMP;
        const jumps =
            to.up !== was.up ||
            Math.abs(turnOf(to.bearing - was.bearing)) > jump ||
            Math.hypot(to.at.x - was.at.x, to.at.y - was.at.y) > jump;
        void shown.set(to, { duration: behind || jumps ? EASE : 0 });
        behind = false;
    });

    $effect(() => {
        if (canvas === undefined) {
            return;
        }
        const observer = new ResizeObserver(() => {
            const box = canvas?.getBoundingClientRect();
            size = { width: box?.width ?? 0, height: box?.height ?? 0 };
        });
        observer.observe(canvas);
        return () => observer.disconnect();
    });

    $effect(() => {
        if (canvas === undefined || size.width === 0) {
            return;
        }
        void redraws();
        const { ctx, width, height } = fitCanvas(canvas);
        drawScene(ctx, width, height, view, laid, coloursOf(canvas), still ? null : chosen, true, [], markers);
    });

    function press(e: PointerEvent): void {
        // Not yet drawn, it has no size to read a drag by.
        if (still || size.height === 0 || (held !== null && e.pointerId !== pointer)) {
            return;
        }
        pointer = e.pointerId;
        canvas?.setPointerCapture(e.pointerId);
        const { width, height } = size;
        pressed = view;
        const near = heldIn(pressed, width, height, laid, e.offsetX, e.offsetY);
        const on = near !== "aim" && free?.includes(near) === false ? "aim" : near;
        taps.press({ x: e.offsetX, y: e.offsetY, at: e.timeStamp }, on === "aim");
        const holds = on === "aim" ? chosen : on;
        start = laid;
        round = holds === 0 && paired;
        held = holds;
        onchoose(held);
        sweeps = held === "aim" || (round && on !== 0 && !above);
        last = e.offsetX;
        from = [e.offsetX, e.offsetY];
        tapped = held !== "aim";
        const lie = held === "aim" ? undefined : liesOf(laid)[held];
        if (lie === undefined) {
            return;
        }
        const seen = ballSeen(pressed, width, height, lie);
        const inView = seen !== null && seen[0] >= 0 && seen[0] <= width && seen[1] >= 0 && seen[1] <= height;
        const by = inView ? lie : pressed.at;
        const [x, y] = ballSeen(pressed, width, height, by) ?? [e.offsetX, e.offsetY];
        grip = { x: e.offsetX - x, y: e.offsetY - y };
        beyond = { x: lie.x - by.x, y: lie.y - by.y };
    }
    function drag(e: PointerEvent): void {
        if (held === null || e.pointerId !== pointer) {
            return;
        }
        // Let go where the view was not told of it: it would follow the pointer, and stay where it is, for good.
        if (e.buttons === 0) {
            held = null;
            return;
        }
        if (tapped) {
            if (Math.hypot(e.offsetX - from[0], e.offsetY - from[1]) < TAP) {
                return;
            }
            tapped = false;
        }
        if (above && held === "aim") {
            onlay(aimedRound(pressed, size.width, size.height, start, from, [e.offsetX, e.offsetY]));
        } else if (sweeps) {
            if (e.offsetX === last) {
                return;
            }
            onlay(swept(laid, held === "aim" ? held : 0, e.offsetX - last, size.height, down, zoom.current));
            last = e.offsetX;
        } else if (held !== "aim") {
            const to = ballAt(pressed, size.width, size.height, e.offsetX - grip.x, e.offsetY - grip.y);
            if (to !== null) {
                const point = { x: to.x + beyond.x, y: to.y + beyond.y };
                const reach = reachIn(pressed, size.width, size.height, start, held, point);
                onlay(draggedTo(start, laid, held, point, reach));
            }
        }
    }
    const release = (e: PointerEvent): void => {
        if (e.pointerId === pointer) {
            if (e.type === "pointerup" && taps.release({ x: e.offsetX, y: e.offsetY, at: e.timeStamp })) {
                onchoose("aim");
            }
            held = null;
        }
    };
</script>

<canvas
    bind:this={canvas}
    class={["scene", { held: held !== null, still }]}
    aria-label={name}
    onpointerdown={press}
    onpointermove={drag}
    onpointerup={release}
    onpointercancel={release}
    onlostpointercapture={release}
></canvas>
