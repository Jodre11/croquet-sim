<!--
    The comparison mode (comparison mode design): the user's recording of a filmed close-up beside the model's play of
    the same stroke, on one clock stepped film frame by film frame, with Gugan's figures where the clip is one of his.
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
    import { filmFrame, frameStep, mediaTimeOf, type Rates } from "./clock";
    import { modelFigures } from "./figures";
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

    /** The user's marks: media times (s) of the recording and points in the video's intrinsic pixels. */
    interface Marks {
        start: number | null;
        end: number | null;
        contact: number | null;
        edges: Point[];
        face: Point[];
        speed: { p: Point; time: number }[];
    }
    const NO_MARKS: Marks = { start: null, end: null, contact: null, edges: [], face: [], speed: [] };

    let src = $state<string | null>(null);
    let fileName = $state("");
    let size = $state({ width: 0, height: 0, duration: 0 });
    let displayed = $state({ width: 0, height: 0 });
    let now = $state(0);
    let rates = $state<Rates>({ capture: 8000, video: 25, speed: 0.25 });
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
    const frameOf = (time: number): number | null =>
        marks.start === null ? null : filmFrame(time, marks.start, rates);
    const contactFrame = $derived(marks.contact === null ? null : frameOf(marks.contact));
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
            marks.start === null ? "mark the slow motion's start" : "",
            marks.end === null ? "mark its end" : "",
            scale.value === null ? "mark the striker's ball's two edges" : "",
            marks.contact === null ? "mark contact" : "",
            U === null ? "mark the mallet speed (or pick a preset)" : "",
        ].filter((m) => m !== ""),
    );
    const markErrors = $derived([scale.error, clipAlpha.error, clipU.error].filter((e) => e !== ""));

    // The film frames of the section, and the frame shown.
    const lastFrame = $derived(Math.floor(frameOf(marks.end ?? size.duration) ?? 0));
    const shownFrame = $derived(marks.start === null ? null : Math.round(frameOf(now) ?? 0));
    const tStroke = $derived(
        shownFrame === null || contactFrame === null ? null : strokeTime(shownFrame, contactFrame, rates.capture),
    );
    function showFrame(k: number): void {
        if (marks.start === null) return;
        const top = lastFrame;
        now = mediaTimeOf(Math.min(Math.max(0, k), top), marks.start, rates);
    }

    // The model's pane: drawn at the clip's scale, the striker's ball at contact on its clip pixel.
    const modelT = $derived(framed === null || tStroke === null ? 0 : framed.impactStart + tStroke);
    const shownModel = $derived(framed === null ? null : frameBetween(framed.frames, modelT));
    const atContact = $derived(framed === null ? null : frameBetween(framed.frames, framed.impactStart));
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

    const figures = $derived(framed === null ? null : modelFigures(framed));
    const flags = $derived(
        framed === null
            ? []
            : [
                  ...framed.recontacts.map((r) => ({
                      t: r.start,
                      text: r.fault ? "re-contact (fault)" : "re-contact",
                  })),
                  ...followFlags(framed),
              ].map((f) => ({ ms: ((f.t - (framed as FramedPlay).impactStart) * 1000).toFixed(2), text: f.text })),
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

    // Play: film frames at the clip's own pace in the recording, or slower.
    let last: number | null = null;
    let carry = 0;
    function tick(stamp: number): void {
        if (playing && shownFrame !== null) {
            const wall = last === null ? 0 : (stamp - last) / 1000;
            carry += (wall * pace) / frameStep(rates);
            const step = Math.floor(carry);
            if (step > 0) {
                carry -= step;
                if (shownFrame + step > lastFrame) playing = false;
                showFrame(shownFrame + step);
            }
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
                rates: Rates;
                choice: string;
                flip: boolean;
                marks: Marks;
            };
            rates = record.rates;
            choice = record.choice;
            flip = record.flip;
            marks = { ...structuredClone(NO_MARKS), ...record.marks };
            if (marks.start !== null) now = marks.contact ?? marks.start;
        } catch (error) {
            runError = `the marks file could not be read: ${error instanceof Error ? error.message : String(error)}`;
        }
    }

    const mm = (m: number | null): string => (m === null ? "—" : `${(m * 1000).toFixed(1)} mm`);
    const speed = (v: number | null | undefined): string => (v === null || v === undefined ? "—" : v.toFixed(2));
    const degrees = (a: number | null | undefined): string =>
        a === null || a === undefined ? "—" : `${(a / DEG).toFixed(1)}°`;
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
            <label>Video frame rate (fps) <input type="number" min="1" bind:value={rates.video} /></label>
            <label>Recorded at speed <input type="number" min="0.01" step="0.05" bind:value={rates.speed} /></label>
        </fieldset>
        <fieldset disabled={src === null}>
            <legend>Marks</legend>
            <div class="row">
                <button type="button" onclick={() => (marks.start = now)}>Slow motion starts here</button>
                <button type="button" onclick={() => (marks.end = now)}>…ends here</button>
            </div>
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
            <button type="button" onclick={() => (marks.contact = now)}>Contact is this frame</button>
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
            <button type="button" onclick={() => showFrame((shownFrame ?? 0) - 10)} disabled={shownFrame === null}>
                −10
            </button>
            <button type="button" onclick={() => showFrame((shownFrame ?? 0) - 1)} disabled={shownFrame === null}>
                ◀ frame
            </button>
            <button type="button" onclick={() => showFrame((shownFrame ?? 0) + 1)} disabled={shownFrame === null}>
                frame ▶
            </button>
            <button type="button" onclick={() => showFrame((shownFrame ?? 0) + 10)} disabled={shownFrame === null}>
                +10
            </button>
            <button type="button" onclick={() => (playing = !playing)} disabled={shownFrame === null}>
                {playing ? "Pause" : "Play"}
            </button>
            <select bind:value={pace}>
                <option value={1}>clip's pace</option>
                <option value={0.25}>¼</option>
                <option value={0.0625}>1/16</option>
            </select>
            {#if marks.start === null}
                <input
                    type="range"
                    min="0"
                    max={size.duration}
                    step="0.01"
                    bind:value={now}
                    disabled={src === null}
                    aria-label="Find the slow motion"
                />
            {:else}
                <input
                    type="range"
                    min="0"
                    max={lastFrame}
                    step="1"
                    value={shownFrame ?? 0}
                    oninput={(e) => showFrame(Number(e.currentTarget.value))}
                    aria-label="Film frame"
                />
            {/if}
            <span class="note" data-testid="compare-frame">
                {#if shownFrame !== null}
                    film frame {shownFrame}{contactFrame === null
                        ? ""
                        : ` (contact ${shownFrame - Math.round(contactFrame) >= 0 ? "+" : ""}${
                              shownFrame - Math.round(contactFrame)
                          }, ${((tStroke ?? 0) * 1000).toFixed(3)} ms)`}
                {:else}
                    {now.toFixed(2)} s
                {/if}
            </span>
        </div>
        <table class="figures">
            <thead>
                <tr><th></th><th>Clip</th><th>Model</th><th>Gugan</th></tr>
            </thead>
            <tbody>
                <tr><th>U (m/s)</th><td>{speed(clipU.value)}</td><td>{speed(played?.U)}</td><td>{gugan("U")}</td></tr>
                <tr>
                    <th>α</th><td>{degrees(clipAlpha.value)}</td><td>{degrees(played?.lean)}</td><td
                        >{preset?.alpha === undefined ? "—" : degrees(preset.alpha)}</td
                    >
                </tr>
                <tr><th>w₁ (m/s)</th><td>—</td><td>{speed(figures?.w1)}</td><td>{gugan("w₁")}</td></tr>
                <tr><th>Ω₁ (%)</th><td>—</td><td>{figures?.o1?.toFixed(0) ?? "—"}</td><td>{gugan("Ω₁")}</td></tr>
                <tr><th>v₂ (m/s)</th><td>—</td><td>{speed(figures?.v2)}</td><td>{gugan("v₂")}</td></tr>
                <tr><th>Ω₂ (%)</th><td>—</td><td>{figures?.o2?.toFixed(0) ?? "—"}</td><td>{gugan("Ω₂")}</td></tr>
            </tbody>
        </table>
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
