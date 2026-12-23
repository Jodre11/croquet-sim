<!--
    The comparison mode (comparison mode design): the user's recording of a filmed close-up beside the model's play of
    the same stroke, on one clock read from the film's frame counter, with Gugan's figures where the clip is his.
-->
<script lang="ts">
    import { onDestroy } from "svelte";
    import { faceHalfHeight } from "../../engine/impact/shape";
    import { headShapeOf } from "../../engine/swing/buildContact";
    import { defaultProfile } from "../../engine/swing/profile";
    import type { FramedPlay } from "../../lab/frames";
    import { openWorld } from "../../lab/lawn";
    import { MAP_TYPES, textBook, type MapType } from "../../lab/play";
    import { HOLD_NAMES } from "../defaults";
    import { followFlags, type SideView } from "../draw";
    import { createRunner, type WorkerLike } from "../runner";
    import SideOn from "../SideOn.svelte";
    import { frameBetween } from "./between";
    import {
        directionOf,
        faceAngleOf,
        scaleOf,
        speedOf,
        strokeTime,
        windowWidth,
        type Drawn,
        type Point,
    } from "./calibrate";
    import Clip from "./Clip.svelte";
    import { clockOf, filmFrame, type Reading } from "./clock";
    import { contactTime, modelFigures, type Span } from "./figures";
    import { FILM, filmTimes, type Measured } from "./film";
    import { PRESETS, presetPlan } from "./presets";

    interface Props {
        lawn: number;
    }
    let { lawn }: Props = $props();

    const R = openWorld(10).ball.radius;
    const DEG = Math.PI / 180;
    const HEAD = {
        length: defaultProfile.mallet.headLength,
        halfHeight: faceHalfHeight(headShapeOf(defaultProfile.mallet.head)),
        shaft: defaultProfile.mallet.shaftLength,
    };

    /**
     * The user's marks: the counter's readings, contact's film frame, and points in the video's intrinsic pixels, the
     * mallet speed's each at a recording time (s).
     */
    interface Marks {
        readings: Reading[];
        contact: number | null;
        edges: Point[];
        face: Point[];
        speed: { p: Point; time: number }[];
    }
    const NO_MARKS: Marks = { readings: [], contact: null, edges: [], face: [], speed: [] };

    let src = $state<string | null>(null);
    let fileName = $state("");
    let size = $state({ width: 0, height: 0, duration: 0 });
    let displayed = $state({ width: 0, height: 0 });
    let now = $state(0);
    /** Film frames per second filmed, and the recording's own frame rate (its frame step only). */
    let rates = $state({ capture: 8000, video: 60 });
    let counter = $state<number | null>(null);
    let marks = $state<Marks>(structuredClone(NO_MARKS));
    let tool = $state<"edges" | "face" | "speed" | null>(null);
    let choice = $state("C1D");
    let flip = $state(false);
    let framed = $state<FramedPlay | null>(null);
    let played = $state<{ U: number; lean: number; type: MapType; preset: string | null } | null>(null);
    let running = $state(false);
    let runError = $state("");
    let playing = $state(false);
    let pace = $state(1);

    const preset = $derived(PRESETS.find((p) => p.name === choice) ?? null);
    const type = $derived<MapType>(preset?.type ?? (choice.replace("type:", "") as MapType));

    /** A value from the marks, or the message of the mark that is wrong. */
    function attempt<T>(f: () => T): { value: T | null; error: string } {
        try {
            return { value: f(), error: "" };
        } catch (error) {
            return { value: null, error: error instanceof Error ? error.message : String(error) };
        }
    }

    const scale = $derived(
        marks.edges.length === 2
            ? attempt(() => scaleOf(marks.edges[0] as Point, marks.edges[1] as Point, 2 * R))
            : { value: null, error: "" },
    );
    const clock = $derived(
        marks.readings.length < 2 ? { value: null, error: "" } : attempt(() => clockOf(marks.readings)),
    );
    const frameOf = (time: number): number | null => (clock.value === null ? null : filmFrame(time, clock.value));
    const contactFrame = $derived(marks.contact);
    const facePoint = $derived(marks.face[0] ?? marks.speed[0]?.p ?? null);
    const direction = $derived<1 | -1>(
        scale.value !== null && facePoint !== null
            ? (attempt(() => directionOf(facePoint, (scale.value as { centre: Point }).centre)).value ?? 1)
            : flip
              ? -1
              : 1,
    );
    const clipAlpha = $derived(
        marks.face.length === 2
            ? attempt(() => faceAngleOf(marks.face[0] as Point, marks.face[1] as Point, direction))
            : { value: null, error: "" },
    );
    const clipU = $derived.by(() => {
        const [a, b] = marks.speed;
        if (a === undefined || b === undefined || contactFrame === null || scale.value === null) {
            return { value: null, error: "" };
        }
        const mpp = scale.value.metresPerPixel;
        return attempt(() =>
            speedOf(
                { a: a.p, b: b.p, frameA: frameOf(a.time) ?? 0, frameB: frameOf(b.time) ?? 0 },
                contactFrame,
                rates.capture,
                mpp,
                direction,
            ),
        );
    });
    const U = $derived(clipU.value ?? preset?.U ?? null);
    const alpha = $derived(clipAlpha.value ?? preset?.alpha ?? null);
    const missing = $derived(
        [
            src === null ? "open a clip" : "",
            clock.value === null ? "read the counter on two frames" : "",
            scale.value === null ? "mark the striker's ball's two edges" : "",
            marks.contact === null ? "mark contact" : "",
            U === null ? "mark the mallet speed (or pick a preset)" : "",
        ].filter((m) => m !== ""),
    );
    const markErrors = $derived([clock.error, scale.error, clipAlpha.error, clipU.error].filter((e) => e !== ""));

    // The film frame shown (fractional: the recording's frames are not film frames), and steps of one recording frame.
    const shownFrame = $derived(frameOf(now));
    const tStroke = $derived(
        shownFrame === null || contactFrame === null ? null : strokeTime(shownFrame, contactFrame, rates.capture),
    );
    function step(frames: number): void {
        now = Math.min(Math.max(0, now + frames / rates.video), size.duration);
    }
    function read(): void {
        if (counter === null || !Number.isFinite(counter)) return;
        marks.readings = [...marks.readings.filter((r) => r.time !== now), { time: now, frame: counter }].sort(
            (a, b) => a.time - b.time,
        );
    }

    // The model's pane: drawn at the clip's scale, the striker's ball at contact on its clip pixel.
    const modelContact = $derived(framed === null ? 0 : contactTime(framed));
    const modelT = $derived(tStroke === null ? 0 : modelContact + tStroke);
    const shownModel = $derived(framed === null ? null : frameBetween(framed.frames, modelT));
    const atContact = $derived(framed === null ? null : frameBetween(framed.frames, modelContact));
    const view = $derived.by((): SideView | null => {
        if (framed === null || atContact === null || scale.value === null || size.width === 0) return null;
        const k = displayed.width / size.width;
        const { centre, metresPerPixel } = scale.value;
        const ball = atContact.balls[0] ?? { x: 0, z: R };
        const x = direction === 1 ? centre.x * k : displayed.width - centre.x * k;
        return {
            path: null,
            framed,
            t: modelT,
            balls: atContact.balls,
            radius: framed.radius,
            head: framed.head.length > 0 ? framed.head : HEAD,
            feet: ball.x - 1,
            transform: { origin: ball, at: [x, centre.y * k], scale: k / metresPerPixel },
            shown: shownModel,
        };
    });

    // The balls' figures, all read at the same times after contact: the play shown, else the stroke picked.
    const times = $derived(filmTimes(played?.type ?? type, played === null ? (preset?.name ?? null) : played.preset));
    const figures = $derived(framed === null ? null : modelFigures(framed, times));
    const film = $derived(FILM[(played === null ? preset?.name : played.preset) ?? ""]);
    const flags = $derived(
        framed === null
            ? []
            : [
                  ...framed.recontacts.map((r) => ({
                      t: r.start,
                      text: r.fault ? "re-contact (fault)" : "re-contact",
                  })),
                  ...followFlags(framed),
              ].map((f) => ({ ms: ((f.t - modelContact) * 1000).toFixed(2), text: f.text })),
    );

    const drawn = $derived<Drawn[]>([
        ...marks.edges.map((p) => ({ p, colour: "#1f6feb" })),
        ...marks.face.map((p) => ({ p, colour: "#d29922" })),
        ...marks.speed.map((m) => ({ p: m.p, colour: "#cf222e" })),
    ]);

    function pick(p: Point): void {
        if (tool === "edges") {
            marks.edges = [...marks.edges.slice(-1), p].slice(-2);
            if (marks.edges.length === 2) tool = null;
        } else if (tool === "face") {
            marks.face = [...marks.face, p].slice(-2);
            if (marks.face.length === 2) tool = null;
        } else if (tool === "speed") {
            marks.speed = [...marks.speed, { p, time: now }].slice(-2);
            if (marks.speed.length === 2) tool = null;
        }
    }

    function open(event: Event): void {
        const file = (event.currentTarget as HTMLInputElement).files?.[0];
        if (file === undefined) return;
        if (src !== null) URL.revokeObjectURL(src);
        src = URL.createObjectURL(file);
        fileName = file.name;
        framed = null;
    }

    const runner = createRunner(
        () => new Worker(new URL("../worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerLike,
    );
    onDestroy(() => {
        runner.dispose();
        if (src !== null) URL.revokeObjectURL(src);
    });

    async function run(): Promise<void> {
        if (U === null) return;
        running = true;
        runError = "";
        const base = preset === null ? { plan: textBook(type), extras: {} } : presetPlan(preset);
        const plan = alpha === null ? base.plan : { ...base.plan, lean: alpha };
        try {
            const result = await runner.run({
                type,
                plan,
                power: 1,
                lawn,
                extras: base.extras,
                grip: { source: "player", firmness: defaultProfile.shape[type].holdFirmness },
                target: U,
            });
            if (result === "superseded") return;
            framed = result.framed;
            played = { U, lean: plan.lean, type, preset: preset?.name ?? null };
            if (result.framed.rejected !== null) runError = `the model could not play it: ${result.framed.rejected}`;
        } catch (error) {
            runError = error instanceof Error ? error.message : String(error);
        } finally {
            running = false;
        }
    }

    // Play: the recording at its own pace, or slower.
    let last: number | null = null;
    function tick(stamp: number): void {
        if (playing) {
            const wall = last === null ? 0 : (stamp - last) / 1000;
            now = Math.min(now + wall * pace, size.duration);
            if (now >= size.duration) playing = false;
        }
        last = stamp;
        raf = requestAnimationFrame(tick);
    }
    let raf = requestAnimationFrame(tick);
    onDestroy(() => cancelAnimationFrame(raf));

    function save(): void {
        const record = { rates: $state.snapshot(rates), choice, flip, marks: $state.snapshot(marks), file: fileName };
        const blob = new Blob([JSON.stringify(record, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${fileName.replace(/\.[^.]*$/, "") || "clip"}-marks.json`;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    async function load(event: Event): Promise<void> {
        const file = (event.currentTarget as HTMLInputElement).files?.[0];
        if (file === undefined) return;
        try {
            const record = JSON.parse(await file.text()) as {
                rates: typeof rates;
                choice: string;
                flip: boolean;
                marks: Marks;
            };
            rates = { ...rates, ...record.rates };
            choice = record.choice;
            flip = record.flip;
            marks = { ...structuredClone(NO_MARKS), ...record.marks };
            if (!Array.isArray(marks.readings)) throw new Error("it holds no counter readings");
            now = marks.readings[0]?.time ?? 0;
        } catch (error) {
            runError = `the marks file could not be read: ${error instanceof Error ? error.message : String(error)}`;
        }
    }

    const mm = (m: number | null): string => (m === null ? "—" : `${(m * 1000).toFixed(1)} mm`);
    const speed = (v: number | null | undefined): string => (v === null || v === undefined ? "—" : v.toFixed(2));
    const degrees = (a: number | null | undefined): string =>
        a === null || a === undefined ? "—" : `${(a / DEG).toFixed(1)}°`;
    const percent = (v: number | null | undefined): string => v?.toFixed(0) ?? "—";
    const measured = (m: Measured | undefined, digits: number): string =>
        m === undefined ? "—" : `${m[0].toFixed(digits)} ± ${m[1].toFixed(digits)}`;
    const at = ([from, to]: Span): string => `${from}–${to} ms`;
    const gugan = (label: string): string => {
        const f = played?.preset === undefined ? undefined : preset?.figures.find((g) => g.label === label);
        return f === undefined ? "—" : f.unit === "%" ? `${f.value}` : f.value.toFixed(2);
    };
</script>

<section class="compare">
    <aside class="tools">
        <label>Clip <input type="file" accept="video/*" onchange={open} /></label>
        <p class="note">Your own recording of a side-on close-up; it stays on this computer.</p>
        <fieldset>
            <legend>Rates</legend>
            <label>Filmed at (fps) <input type="number" min="1" bind:value={rates.capture} /></label>
            <label
                >The recording's frame rate (fps, for the frame step)
                <input type="number" min="1" bind:value={rates.video} /></label
            >
        </fieldset>
        <fieldset disabled={src === null}>
            <legend>The film's frame counter</legend>
            <div class="row">
                <label>This frame reads <input type="number" class="counter" bind:value={counter} /></label>
                <button type="button" onclick={read} disabled={counter === null}>Add reading</button>
            </div>
            <span class="note">
                {marks.readings.map((r) => `${r.frame} at ${r.time.toFixed(2)} s`).join("; ") || "No readings yet."}
                {#if clock.value !== null}
                    <br />{(clock.value.rate / rates.video).toFixed(1)} film frames per recording frame; worst miss
                    {clock.value.residual.toFixed(1)} frames
                {/if}
            </span>
            <button type="button" onclick={() => (marks.readings = [])} disabled={marks.readings.length === 0}>
                Clear readings
            </button>
        </fieldset>
        <fieldset disabled={src === null}>
            <legend>Marks</legend>
            <button
                type="button"
                class:active={tool === "edges"}
                onclick={() => ((tool = "edges"), (marks.edges = []))}
            >
                Ball's two edges
            </button>
            <span class="note">
                {scale.value === null
                    ? "—"
                    : `${(scale.value.metresPerPixel * 1000).toFixed(3)} mm/px; window ${mm(
                          windowWidth(size.width, scale.value.metresPerPixel),
                      )} (Gugan: about 200 mm)`}
            </span>
            <div class="row">
                <label>Contact at film frame <input type="number" class="counter" bind:value={marks.contact} /></label>
                <button
                    type="button"
                    onclick={() => (marks.contact = shownFrame === null ? null : Math.round(shownFrame))}
                    disabled={shownFrame === null}>this frame</button
                >
            </div>
            <button type="button" class:active={tool === "face"} onclick={() => ((tool = "face"), (marks.face = []))}>
                Face edge at contact (two points)
            </button>
            <span class="note">α {degrees(clipAlpha.value)}</span>
            <button
                type="button"
                class:active={tool === "speed"}
                onclick={() => ((tool = "speed"), (marks.speed = []))}
            >
                Face edge on two frames before contact
            </button>
            <span class="note">U {speed(clipU.value)} m/s</span>
            <label><input type="checkbox" bind:checked={flip} /> The stroke plays right to left</label>
            {#each markErrors as e (e)}
                <p class="error">{e}</p>
            {/each}
        </fieldset>
        <fieldset>
            <legend>The model's stroke</legend>
            <select bind:value={choice}>
                <optgroup label="Gugan's filmed strokes">
                    {#each PRESETS as p (p.name)}
                        <option value={p.name}>{p.name} ({HOLD_NAMES[p.type]})</option>
                    {/each}
                </optgroup>
                <optgroup label="A stroke at the marked speed">
                    {#each MAP_TYPES as t (t)}
                        <option value={`type:${t}`}>{HOLD_NAMES[t]}</option>
                    {/each}
                </optgroup>
            </select>
            <button type="button" class="run" onclick={run} disabled={missing.length > 0 || running}>Run</button>
            <span class="note" data-testid="compare-status">
                {#if running}
                    Playing…
                {:else if missing.length > 0}
                    Run is disabled: {missing[0]}
                {:else if runError !== ""}
                    {runError}
                {/if}
            </span>
        </fieldset>
        <div class="row">
            <button type="button" onclick={save} disabled={src === null}>Save marks</button>
            <label class="file">Open marks <input type="file" accept="application/json" onchange={load} /></label>
        </div>
    </aside>

    <div class="stage">
        <p class="note">
            Assumes a side-on camera. The filmed mallet (brass face, carbon tube) is not the model's, so its shape is
            not a difference.
        </p>
        <div class="panes" style:--h={`${displayed.height}px`}>
            <div>
                {#if src !== null}
                    <Clip
                        {src}
                        time={now}
                        mirror={direction === -1}
                        marks={drawn}
                        onpick={pick}
                        onmeta={(m) => (size = m)}
                        bind:displayed
                    />
                {:else}
                    <p class="note">Open a clip to begin.</p>
                {/if}
            </div>
            <div class="model">
                {#if view !== null}
                    <SideOn {view} />
                {:else}
                    <p class="note">The model's play shows here after Run.</p>
                {/if}
            </div>
        </div>
        <div class="row clock">
            <button type="button" onclick={() => step(-10)} disabled={src === null}>−10</button>
            <button type="button" onclick={() => step(-1)} disabled={src === null}>◀ frame</button>
            <button type="button" onclick={() => step(1)} disabled={src === null}>frame ▶</button>
            <button type="button" onclick={() => step(10)} disabled={src === null}>+10</button>
            <button type="button" onclick={() => (playing = !playing)} disabled={src === null}>
                {playing ? "Pause" : "Play"}
            </button>
            <select bind:value={pace}>
                <option value={1}>clip's pace</option>
                <option value={0.25}>¼</option>
                <option value={0.0625}>1/16</option>
            </select>
            <input
                type="range"
                min="0"
                max={size.duration}
                step={1 / rates.video}
                bind:value={now}
                disabled={src === null}
                aria-label="Recording time"
            />
            <span class="note" data-testid="compare-frame">
                {now.toFixed(2)} s{#if shownFrame !== null}; film frame {shownFrame.toFixed(1)}{contactFrame === null
                        ? ""
                        : ` (contact ${shownFrame - contactFrame >= 0 ? "+" : ""}${(shownFrame - contactFrame).toFixed(
                              1,
                          )}, ${((tStroke ?? 0) * 1000).toFixed(3)} ms)`}{/if}
            </span>
        </div>
        <table class="figures">
            <thead>
                <tr><th></th><th>Read at</th><th>Clip's marks</th><th>Model</th><th>Film</th><th>Gugan</th></tr>
            </thead>
            <tbody>
                <tr>
                    <th>U (m/s)</th><td>before contact</td><td>{speed(clipU.value)}</td><td>{speed(played?.U)}</td><td
                        >—</td
                    >
                    <td>{gugan("U")}</td>
                </tr>
                <tr>
                    <th>α</th><td>contact</td><td>{degrees(clipAlpha.value)}</td><td>{degrees(played?.lean)}</td><td
                        >—</td
                    ><td>{preset?.alpha === undefined ? "—" : degrees(preset.alpha)}</td>
                </tr>
                <tr>
                    <th>w₁ (m/s)</th><td>{at(times.striker)}</td><td>—</td><td>{speed(figures?.w1)}</td>
                    <td>{measured(film?.w1, 2)}</td><td>{gugan("w₁")}</td>
                </tr>
                <tr>
                    <th>Ω₁ (%)</th><td>{at(times.striker)}</td><td>—</td><td>{percent(figures?.o1)}</td>
                    <td>{measured(film?.o1, 0)}</td><td>{gugan("Ω₁")}</td>
                </tr>
                <tr>
                    <th>v₂ early (m/s)</th><td>{at(times.early)}</td><td>—</td><td>{speed(figures?.v2Early)}</td>
                    <td>{measured(film?.v2Early, 2)}</td><td rowspan="2">{gugan("v₂")}</td>
                </tr>
                <tr>
                    <th>v₂ late (m/s)</th><td>{at(times.late)}</td><td>—</td><td>{speed(figures?.v2Late)}</td>
                    <td>{measured(film?.v2Late, 2)}</td>
                </tr>
                <tr>
                    <th>Ω₂ (%)</th><td>{at(times.spin)}</td><td>—</td><td>{percent(figures?.o2)}</td>
                    <td>{measured(film?.o2, 0)}</td><td>{gugan("Ω₂")}</td>
                </tr>
            </tbody>
        </table>
        <p class="note">
            Times are after contact. Film: Series C, measured from its frames. Gugan's are read at his own times, which
            may differ.
        </p>
        {#if flags.length > 0}
            <ul class="flags">
                {#each flags as f, i (i)}
                    <li>⚑ {f.text} at {f.ms} ms</li>
                {/each}
            </ul>
        {/if}
    </div>
</section>

<style>
    .compare {
        display: grid;
        grid-template-columns: minmax(260px, 320px) 1fr;
        gap: 16px;
        margin-top: 12px;
    }
    .tools {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    fieldset {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .row {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        align-items: center;
    }
    .active {
        outline: 2px solid var(--played, #333);
    }
    .panes {
        display: grid;
        grid-template-columns: 1fr;
        gap: 8px;
    }
    .model :global(canvas.side-on) {
        height: var(--h);
    }
    input.counter {
        width: 6em;
    }
    .clock input[type="range"] {
        flex: 1;
    }
    .figures td,
    .figures th {
        padding: 2px 8px;
        text-align: right;
    }
    .flags {
        margin: 0;
        padding-left: 1em;
    }
</style>
