<!--
    The player's own swing (swing capture design): one hand on the lawn swings the mallet, and the other, on the
    button down the side or the space bar, lowers it to the ball. A hit plays the shot set up, which is then shown
    (Struck).
-->
<script lang="ts">
    import { onDestroy, type Snippet } from "svelte";
    import type { After, PlayedShot } from "./after";
    import {
        Cast,
        USUAL,
        backFor,
        glowOf,
        isMiss,
        isPushed,
        sayHit,
        sayStrays,
        styleOf,
        travelIn,
        type Glow,
        type Hit,
        type Stray,
        type Touch,
    } from "./cast";
    import { SHOWN, arcsOf } from "./arcs";
    import { drawCast, scaleOf } from "./castScene";
    import CourtMap from "./CourtMap.svelte";
    import { coloursOf, fitCanvas } from "./draw";
    import { saveBeside, savedBeside, type TopHand } from "./grips";
    import { inWay } from "./inWay";
    import type { Marking } from "./markers";
    import { NAMES } from "./balls";
    import { createRunner, type WorkerLike } from "./runner";
    import { type Code } from "./rules";
    import Rules from "./Rules.svelte";
    import Slider from "./Slider.svelte";
    import Struck from "./Struck.svelte";
    import {
        NOTHING_SAID,
        inGround,
        missedOut,
        pushOf,
        swungBy,
        tellMiss,
        tellPlay,
        type Swung,
        type Telling,
        type Touched,
    } from "./swung";
    import type { FramedPlay } from "../lab/frames";
    import { ballOf, liesOf, runningOf, type Laid } from "../lab/index";
    import { AWAY_BODY } from "../lab/play";
    import { armsThrough, type OwnShot, type Stroke } from "../lab/setUp";

    /** How to swing with the feet set back. */
    const THROUGH = "swing through. Your feet are back, so keep your hand going well past the ball: do not let go.";

    interface Props {
        /** The hand that swings: the other's side of the screen has the button. */
        topHand: TopHand;
        /** The lawn's speed (s). */
        lawn: number;
        /** The flags and pegs round the lawn, and a game's on its hoops. */
        markers: readonly Marking[];
        /** The laws the shot is told by. */
        code: Code;
        /** The shot picked, the stroke as the player has set it up, and the balls as they lie. */
        own: OwnShot;
        stroke: Stroke;
        laid: Laid;
        /** What is asked after the shot. */
        after: Snippet<[After]>;
        /** A shot has been played that stands, as in a match; absent, any may be swung again. */
        onshot?: ((shot: PlayedShot) => void) | undefined;
    }
    let { topHand, lawn, markers, code, own, stroke, laid, after, onshot }: Props = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let hit = $state.raw<Hit | null>(null);
    let lowered = $state(false);
    let tuning = $state.raw(USUAL);
    /** Whether the shot is one that may be played from beside the balls, and whether the player is to. */
    const pushed = $derived(isPushed(own, stroke));
    let beside = $state(savedBeside());
    /** How the shot set up is swung. With the left hand on top the player stands to the left of the mallet. */
    const style = $derived(styleOf(own, stroke, !beside ? 0 : topHand === "left" ? 1 : -1));
    // Worked out before there is a swing: the first hit would otherwise wait for it, and lose the hand meanwhile.
    const speeds = $derived(style.speeds());
    const places = $derived(
        SHOWN.flatMap(({ strength, short }, tint) =>
            speeds.length === 0 || style.pushed || strength > style.second
                ? []
                : [{ short, tint, back: backFor(strength, style) }],
        ),
    );
    const cast = new Cast(scaleOf(600));
    /** Whether a hand that speeds up pushes the striker's ball on. */
    const pushable = $derived(pushOf(own, stroke, { push: 1, follow: null }, style) > 0);
    const pushing = $derived(
        own.aim.type === "single-ball"
            ? "To get the ball rolling sooner, keep speeding up through it."
            : "To send your own ball a little further, keep speeding up through the balls.",
    );
    /** Whether the feet are set back for the hands to go on through the ball. */
    const through = $derived(armsThrough(own, stroke));
    const said = $derived.by(() => {
        if (hit === null) {
            return [];
        }
        const met = !isMiss(hit);
        return [
            ...sayHit(hit, style, blocked?.name),
            ...(met && missedOut(own, stroke, hit)
                ? ["Your hands did not go on through the ball, so standing back gave it no top."]
                : []),
            ...(met && pushOf(own, stroke, hit, style) > 0
                ? [
                      own.aim.type === "single-ball"
                          ? "Your hands were still speeding up at the ball, which gets it rolling a little sooner."
                          : "Your hands were still speeding up at the balls, which pushes yours on a little.",
                  ]
                : []),
        ];
    });
    /** What is in the way of the backswing, if anything: the player finds it by swinging (the user, 2027-01-01). */
    const blocked = $derived(inWay(laid, style));
    $effect(() => {
        cast.style = style;
        cast.room = blocked?.back ?? Infinity;
    });
    /** What else might get at a ball with something behind it. */
    const instead = $derived(
        style.away
            ? stroke.setUp.lean < AWAY_BODY.leanLimit - 0.01
                ? "Leaning the mallet more might clear it."
                : ""
            : own.aim.type === "single-ball"
              ? "A hammer shot might get over it."
              : "",
    );
    /** The balls by name, as the stroke has them. */
    const names = $derived(liesOf(laid).map((_, i) => NAMES[ballOf(laid, i)] ?? "ball"));

    /** The shot the last hit played, while it is shown; and what is said meanwhile, and of a hit that could not be. */
    let struck = $state.raw<(Swung & { readonly framed: FramedPlay; readonly told: Telling }) | null>(null);
    let working = $state(false);
    let failed = $state("");
    /** What came of the last shot, once it has been seen. */
    let came = $state.raw<Telling>(NOTHING_SAID);
    /** What came of a swing that did not get to the ball and is the player's shot all the same, until they go on. */
    let missed = $state.raw<Telling | null>(null);
    /** What `made`'s mallet came against on its way back; null for nothing. */
    const touchedBy = (made: Hit): Touched | null => (made.against === undefined ? null : blocked);
    /** A swing that did not get to the ball, `why` in plain words. */
    function miss(why: readonly string[], touched: Touched | null): void {
        const { counts, ...told } = tellMiss(why, code, touched);
        came = told;
        if (counts) {
            lower(false, performance.now());
            missed = told;
            onshot?.({ framed: null, laid, aimed: laid.place.bearing, told });
        }
    }
    /** The hit last played, by when it was. */
    let answered: number | null = null;
    const runner = createRunner(
        () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerLike,
    );
    onDestroy(() => runner.dispose());
    async function playHit(made: Hit): Promise<void> {
        working = true;
        try {
            const swung = swungBy(own, stroke, laid, made, lawn, style);
            const { type, plan, power, firmness, extras } = swung.play;
            const { place, others } = swung.laid;
            const result = await runner.run({
                type,
                plan,
                power,
                lawn,
                firmness,
                extras: {
                    ...extras,
                    court: place,
                    ...(others === undefined ? {} : { others }),
                    running: runningOf(swung.laid),
                    roquets: code === "association",
                },
            });
            if (result === "superseded") {
                return;
            }
            const { framed } = result;
            if (framed.rejected === null) {
                lower(false, performance.now());
                const told = tellPlay(swung.play, framed, names, code, touchedBy(made));
                struck = { ...swung, framed, told };
                onshot?.({ framed, laid: swung.laid, aimed: swung.came.aimed, told });
            } else if (inGround(framed.rejected)) {
                miss(["Blocked: the mallet went into the ground before it got to the ball."], touchedBy(made));
            } else {
                came = tellPlay(swung.play, framed, names, code);
            }
        } catch (error) {
            failed = `The app cannot play that shot: ${error instanceof Error ? error.message : String(error)}.`;
        }
        working = false;
    }

    /** How far the ball goes at each strength, to judge by. */
    const arcs = $derived(arcsOf(laid, lawn));
    /** Whether the player has their eyes up to look ahead, how far up they are (0 to 1), and how long (ms) that takes. */
    let looking = $state(false);
    let ahead = 0;
    let drawnAt = 0;
    const RAISE = 300;

    /** How far down the view (a share) a hand has all the room it needs to draw back, and whether it is shown where. */
    const holdAt = $derived.by(() => {
        const { one, two, hardest } = style.travel;
        const room = scaleOf(1) * (one + two + hardest);
        // On the aim as a drive's is, and in a half roll, whose balls are seen from the start, clear above them.
        return style.away ? room : style.planted && !style.pushed ? 0.12 : 1 - room;
    });
    let inviting = $state(true);

    /** The edge of the view, while a hand has the mallet back. */
    let glow = $state.raw<Glow>({ bright: 0, past: 0 });

    /** How the hand itself came through of late, a mouse and a finger apart: what the tuning is set by. */
    let strays = $state.raw<Readonly<Record<"Mouse" | "Finger", readonly Stray[]>>>({ Mouse: [], Finger: [] });
    let kind: keyof typeof strays = "Mouse";
    let told: Stray | null = null;
    let scale = $state(scaleOf(600));

    /** The pointers on the mallet and on the button: any other finger is let be. */
    let swinging = -1;
    let leaning = -1;

    const touchOf = (e: PointerEvent): Touch => ({ x: e.clientX, y: e.clientY, at: e.timeStamp });
    function press(e: PointerEvent): void {
        if (e.pointerId === swinging) {
            letGo(e.timeStamp);
        }
        if (swinging !== -1 || e.button !== 0 || working) {
            return;
        }
        [came, failed] = [NOTHING_SAID, ""];
        swinging = e.pointerId;
        looking = false;
        kind = e.pointerType === "mouse" ? "Mouse" : "Finger";
        canvas?.setPointerCapture(e.pointerId);
        const { top = 0, bottom = 0 } = canvas?.getBoundingClientRect() ?? {};
        const room = (style.away ? e.clientY - top : bottom - e.clientY) / scale;
        cast.press(touchOf(e), travelIn(room, style));
    }
    function swing(e: PointerEvent): void {
        if (e.pointerId !== swinging) {
            return;
        }
        // Let go where the page was not told of it, as outside the window.
        if ((e.buttons & 1) === 0) {
            release(e);
            return;
        }
        // A fast swing is over in a few frames: the browser has the places between them.
        const between = e.getCoalescedEvents?.() ?? [];
        for (const each of between.length > 0 ? between : [e]) {
            cast.move(touchOf(each));
        }
    }
    function release(e: PointerEvent): void {
        if (e.pointerId === swinging) {
            letGo(e.timeStamp);
        }
    }
    function letGo(at: number): void {
        if (swinging !== -1) {
            swinging = -1;
            cast.release({ at });
        }
    }
    /** The other way to watch a roll: the mallet is let go, for its way across the screen changes. */
    function watch(next: boolean): void {
        letGo(performance.now());
        beside = next;
        saveBeside(next);
    }
    /** Back to the swing screen, with nothing held from the last swing. */
    function again(): void {
        letGo(performance.now());
        struck = null;
        missed = null;
    }
    function lower(on: boolean, at: number): void {
        lowered = on;
        looking &&= !on;
        cast.lower(on, at);
    }
    function lean(e: PointerEvent): void {
        if (leaning === -1 && e.button === 0) {
            leaning = e.pointerId;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            lower(true, e.timeStamp);
        }
    }
    function straighten(e: PointerEvent): void {
        if (e.pointerId === leaning) {
            leaning = -1;
            lower(false, e.timeStamp);
        }
    }
    function key(e: KeyboardEvent): void {
        // While a shot is shown, or what came of one, the space bar is for its buttons.
        const reading = struck !== null || missed !== null || (e.target as Element).closest?.(".rules") != null;
        if (e.code === "Space" && !reading && !style.planted) {
            e.preventDefault();
            if (!e.repeat) {
                lower(e.type === "keydown", e.timeStamp);
            }
        }
    }

    function tune(next: Partial<typeof tuning>): void {
        tuning = { ...tuning, ...next };
        cast.tuning = tuning;
    }

    let frame = requestAnimationFrame(tick);
    function tick(now: number): void {
        frame = requestAnimationFrame(tick);
        cast.advance(now);
        const by = Math.max(0, now - drawnAt) / RAISE;
        ahead = looking ? Math.min(1, ahead + by) : Math.max(0, ahead - by);
        drawnAt = now;
        hit = cast.hit;
        if (hit !== null && cast.over && hit.at !== answered) {
            answered = hit.at;
            if (isMiss(hit)) {
                // What else might have got at it: told once it has been tried.
                miss([...said, ...(hit.against === "blocked" && instead !== "" ? [instead] : [])], touchedBy(hit));
            } else {
                void playHit(hit);
            }
        }
        const { across, along } = cast.turn;
        inviting = !cast.held && !looking && Math.hypot(across, along) < 0.05;
        const back = glowOf(along, style);
        const next = cast.held ? back : { ...glow, bright: 0 };
        if (next.bright !== glow.bright || next.past !== glow.past) {
            glow = next;
        }
        if (cast.stray !== null && cast.stray !== told) {
            told = cast.stray;
            strays = { ...strays, [kind]: [...strays[kind].slice(-19), told] };
        }
        if (canvas !== undefined && struck === null) {
            const { ctx, width, height } = fitCanvas(canvas);
            scale = scaleOf(height);
            cast.scale = scale;
            const { turn, passes } = cast;
            const { top } = canvas.getBoundingClientRect();
            const end = blocked === null || !cast.against ? null : cast.downAt(blocked.back);
            const stop = blocked === null || end === null ? null : { ...blocked, down: end - top };
            const marks = places.flatMap(({ back, ...mark }) => {
                const down = cast.downAt(back);
                return down === null ? [] : [{ ...mark, back, down: down - top }];
            });
            const eased = ahead * ahead * (3 - 2 * ahead);
            const { lowered: down, high } = { lowered: cast.lowered(), high: cast.high() };
            const view = { laid, style, turn, passes, marks, stop, arcs, markers, ahead: eased, lowered: down, high };
            drawCast(ctx, width, height, view, coloursOf(canvas));
        }
    }
    onDestroy(() => cancelAnimationFrame(frame));
</script>

<svelte:window onkeydown={key} onkeyup={key} onblur={(e) => lower(false, e.timeStamp)} />

<div
    class={["cast", { mirrored: topHand === "right", alone: style.planted, coached: style.pushed }]}
    style:--striker="var(--{names[0]})"
    style:--croqueted="var(--{names[1]})"
    style:--third="var(--{names[2]})"
    style:--fourth="var(--{names[3]})"
>
    <div class="lawn">
        <canvas
            class="swing"
            bind:this={canvas}
            aria-label="The ball and your mallet"
            onpointerdown={press}
            onpointermove={swing}
            onpointerup={release}
            onpointercancel={release}
            onlostpointercapture={release}
            oncontextmenu={(e) => e.preventDefault()}
        ></canvas>
        <div class="glow" style:opacity={glow.bright} style:--past="{100 * glow.past}%"></div>
        <div
            class={["hold", { inviting, away: style.away }]}
            style:top="{100 * (style.beside === 0 ? holdAt : 0.72)}%"
            style:left="{50 + 6 * style.beside}%"
        >
            <span class="ring"></span>
            <span>
                {style.away
                    ? "Hold here, push up"
                    : style.beside === 0
                      ? "Hold here, draw back"
                      : style.beside > 0
                        ? "Hold here, draw back to the right"
                        : "Hold here, draw back to the left"}
            </span>
        </div>
        {#if pushed}
            <button type="button" class="look" data-testid="watch" onclick={() => watch(!beside)}>
                {beside ? "Look along the line" : "Play by the side"}
            </button>
        {:else if !style.away}
            <button type="button" class="look" aria-pressed={looking} onclick={() => (looking = !looking)}>
                Look ahead
            </button>
        {/if}
        <CourtMap
            {laid}
            framed={null}
            t={0}
            large={false}
            still
            {arcs}
            {markers}
            guides="aim"
            onlay={() => undefined}
            onenlarge={() => undefined}
        />
    </div>
    {#if !style.planted}
        <button
            type="button"
            class={["lower", { on: lowered }]}
            aria-pressed={lowered}
            onpointerdown={lean}
            onpointerup={straighten}
            onpointercancel={straighten}
            onlostpointercapture={straighten}
            oncontextmenu={(e) => e.preventDefault()}
        >
            <strong>Lower</strong>
            <span>Hold to reach the ball</span>
            <span class="note">or hold the space bar</span>
        </button>
    {/if}
    {#if struck !== null}
        <Struck
            framed={struck.framed}
            laid={struck.laid}
            came={struck.came}
            told={struck.told}
            {code}
            {markers}
            onseen={() => (came = struck?.told ?? NOTHING_SAID)}
            back={onshot === undefined ? "Swing again" : null}
            onback={again}
            {after}
        />
    {:else if missed !== null}
        {@render after({ told: missed, laid, met: [], onback: again, onclose: null })}
    {/if}
</div>
<div class="panel said" role="status">
    {#if said.length === 0 && style.away}
        <p>You are facing back over the ball, which goes behind you. Press on the ring and hold, and push up.</p>
        <p>
            Pull down or let go to hit it. To practise, stop short of the ball: the first swing to reach it is the shot.
        </p>
    {:else if said.length === 0 && style.pushed}
        <p>
            Press on the ring and hold. Draw back a little, then push {style.beside === 0
                ? "up the screen"
                : `to the ${style.beside > 0 ? "left" : "right"}`}, through the balls and on.
        </p>
        <ul>
            <li>Start softly and speed up smoothly: how fast your hand is moving at the ball is how hard you hit.</li>
            <li>Hold on, and keep your hand moving past the ball. If it stops there, your ball falls short.</li>
            <li>
                {style.beside === 0
                    ? "Looking along the line is for accuracy. Play by the side for more power."
                    : "By the side you can hit harder, but it is not so easy to keep to the line."}
            </li>
            <li>To practise, stop short of the ball: the first swing to reach it is the shot.</li>
        </ul>
    {:else if said.length === 0 && style.planted}
        <p>
            Press on the ring and hold, draw back, then {through ? THROUGH : "swing through or let go."}
        </p>
        {#if pushable}
            <p>{pushing}</p>
        {/if}
        <p>To practise, stop short of the ball: the first swing to reach it is the shot.</p>
    {:else if said.length === 0}
        <p>Press on the ring and hold, then swing the mallet back and forth. It passes over the ball.</p>
        <p>
            To hit the ball, hold “Lower” as well, draw back, and {through ? THROUGH : "swing through or let go."}
        </p>
        {#if pushable}
            <p>{pushing}</p>
        {/if}
    {:else if hit !== null && isMiss(hit)}
        <p><strong>{came.said[0] ?? said[0]}</strong> {came.said.slice(1).join(" ")}</p>
        <Rules rules={came.rules} />
    {:else}
        <p><strong>{said[0]}</strong> {said.slice(1).join(" ")}</p>
        <p data-testid="came">{working ? "Working out the shot…" : failed !== "" ? failed : came.said.join(" ")}</p>
        <Rules rules={came.rules} />
    {/if}
</div>
<details class="panel inputs">
    <summary>How forgiving it is</summary>
    {#each ["Mouse", "Finger"] as const as each (each)}
        {#if strays[each].length > 0}
            <p>{each}, {sayStrays(strays[each], tuning.wander, scale, style)}</p>
        {/if}
    {/each}
    <Slider
        name="How much of your wander off line counts"
        value={tuning.wander}
        least={0.05}
        most={1}
        usual={USUAL.wander}
        shown={(v) => `${Math.round(100 * v)}%`}
        onmove={(wander) => tune({ wander })}
    />
    {#if !style.planted}
        <Slider
            name="Time to lower the mallet"
            value={tuning.lowering}
            least={50}
            most={600}
            usual={USUAL.lowering}
            shown={(v) => `${(v / 1000).toFixed(2)} s`}
            onmove={(lowering) => tune({ lowering })}
        />
        <Slider
            name="Time to come back up"
            value={tuning.lifting}
            least={50}
            most={1000}
            usual={USUAL.lifting}
            shown={(v) => `${(v / 1000).toFixed(2)} s`}
            onmove={(lifting) => tune({ lifting })}
        />
    {/if}
</details>

<style>
    .cast {
        position: relative;
        display: grid;
        grid-template-columns: 1fr minmax(120px, 24%);
        gap: 8px;
        grid-template-rows: minmax(0, 1fr);
        height: max(420px, calc(100dvh - 184px));
        margin: 12px 0;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
    }

    .cast.mirrored {
        direction: rtl;
        grid-template-columns: 1fr minmax(120px, 24%);
    }

    .cast.alone {
        grid-template-columns: 1fr;
    }

    /* Room for what matters in the stroke to be read beneath it. */
    .cast.coached {
        height: max(420px, calc(100dvh - 249px));
    }

    /* Whatever lies in it, other components' too, reads the usual way. */
    .cast > :global(*) {
        direction: ltr;
        touch-action: none;
    }

    .lawn {
        position: relative;
        min-width: 0;
    }

    /* Seen without looking at it: strength 1's colour up to it, and on to strength 2's. */
    .glow {
        --glow: color-mix(in oklab, var(--strength-1), var(--strength-2) var(--past));
        position: absolute;
        inset: 0;
        border-radius: 8px;
        box-shadow:
            0 0 18px 6px var(--glow),
            inset 0 0 60px 14px var(--glow);
        transition: opacity 80ms linear;
        pointer-events: none;
    }

    /* Its ring's middle is where to take hold, though anywhere will do: gone while there is a swing to watch. */
    .hold {
        position: absolute;
        left: 50%;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        width: max-content;
        transform: translate(-50%, -32px);
        color: var(--panel);
        font-size: 1rem;
        text-shadow: 0 0 4px var(--ink);
        opacity: 0;
        transition: opacity 150ms linear;
        pointer-events: none;
    }

    /* Its words above it, clear of the ball. */
    .hold.away {
        flex-direction: column-reverse;
        transform: translate(-50%, calc(32px - 100%));
    }

    .hold.inviting {
        opacity: 0.9;
    }

    .ring {
        box-sizing: border-box;
        width: 64px;
        height: 64px;
        border: 3px dashed var(--panel);
        border-radius: 50%;
        background: rgb(255 255 255 / 20%);
    }

    .look {
        position: absolute;
        top: 8px;
        right: 8px;
        min-height: 44px;
        padding: 2px 16px;
        border-radius: 999px;
        background: var(--panel);
        font-size: 1rem;
    }

    /* Only to be looked at: a swing goes on through it. */
    .lawn :global(canvas.court.corner) {
        inset: auto 8px 8px auto;
        width: min(150px, 38%);
        height: auto;
        aspect-ratio: 28.6 / 35;
        pointer-events: none;
    }

    /* Clear of the ring and its words, which are low in the view. */
    .coached .lawn :global(canvas.court.corner) {
        inset: 8px auto auto 8px;
    }

    .swing {
        display: block;
        width: 100%;
        height: 100%;
        border: 1px solid var(--line);
        border-radius: 8px;
        box-sizing: border-box;
        cursor: grab;
    }

    .swing:active {
        cursor: grabbing;
    }

    .lower {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-size: 1.1rem;
    }

    .lower strong {
        font-size: 1.8rem;
    }

    .look[aria-pressed="true"],
    .lower.on {
        background: var(--ink);
        color: var(--panel);
    }

    .lower.on .note {
        color: inherit;
    }

    .said {
        font-size: 1.15rem;
        min-height: 3.2em;
        margin-bottom: 12px;
    }

    .said p {
        margin: 2px 0;
    }

    .said ul {
        margin: 2px 0;
        padding-left: 1.2em;
    }
</style>
