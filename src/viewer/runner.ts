/**
 * The viewer's Runs (side-on viewer spec §3.2): one play in a Web Worker, and a newer Run superseding an older one.
 */
import { playFrames, type FramedPlay } from "../lab/frames";
import type { MapPlan, MapType } from "../lab/index";
import { openWorld } from "../lab/lawn";
import type { StrokeExtras } from "../lab/play";
import { powerFor } from "../lab/powerFor";

/** What a Run asks for: the set-up, its inputs beyond the plan, the lawn (s) read, and the hold's firmness. */
export interface RunRequest {
    readonly type: MapType;
    readonly plan: MapPlan;
    readonly power: number;
    readonly lawn: number;
    readonly firmness: number;
    readonly extras?: StrokeExtras;
    /**
     * A head speed (m/s) to play in place of `power` (comparison mode plan, task 11): the power is found in the worker
     * (powerFor, on `lawn`), an Error where the speed is beyond the stroke's reach.
     */
    readonly target?: number;
}

/** A Run's play: its frames at `firmness`. */
export interface RunResult {
    readonly framed: FramedPlay;
    readonly firmness: number;
    /** The power played, where the request gave a `target` speed. */
    readonly power?: number;
}

/** The plays a Run makes (the lab's, or a test's). */
export interface RunPlays {
    frames(
        type: MapType,
        plan: MapPlan,
        power: number,
        firmness: number,
        lawn: number,
        extras: StrokeExtras,
    ): FramedPlay;
}

const LAB: RunPlays = { frames: playFrames };

/** `request` played, at its own firmness whatever comes of it. */
export function runPlay(request: RunRequest, plays: RunPlays = LAB): RunResult {
    const { type, plan, lawn, firmness, extras = {}, target } = request;
    let power = request.power;
    if (target !== undefined) {
        const found = powerFor(type, target, openWorld(lawn), plan, extras);
        if (found === null) {
            throw new Error(`${target.toFixed(2)} m/s is beyond this stroke's reach`);
        }
        power = found;
    }
    return {
        framed: plays.frames(type, plan, power, firmness, lawn, extras),
        firmness,
        ...(target === undefined ? {} : { power }),
    };
}

/** A worker as the runner uses it (a Web Worker, or a test's fake). */
export interface WorkerLike {
    postMessage(message: unknown): void;
    terminate(): void;
    onmessage: ((event: { readonly data: unknown }) => void) | null;
    onerror: ((event: { readonly message?: string }) => void) | null;
}

/** The runner's message to the worker. */
export interface RunMessage {
    readonly id: number;
    readonly request: RunRequest;
}

/** The worker's replies. */
export type RunReply =
    | { readonly id: number; readonly kind: "done"; readonly result: RunResult }
    | { readonly id: number; readonly kind: "error"; readonly message: string };

/** createRunner's runner. */
export interface Runner {
    /** Plays `request`; resolves "superseded" where a newer run starts first. */
    run(request: RunRequest): Promise<RunResult | "superseded">;
    /** Supersedes any run and terminates the worker. */
    dispose(): void;
}

/**
 * A runner over workers from `spawn` (spec §3.2): a run posts to the worker; a newer run while one is in flight
 * resolves the older "superseded", terminates its worker and spawns a fresh one, so a long play never delays what
 * the player asked for next.
 */
export function createRunner(spawn: () => WorkerLike): Runner {
    let worker: WorkerLike | null = null;
    let pending: {
        readonly id: number;
        readonly resolve: (result: RunResult | "superseded") => void;
        readonly reject: (error: Error) => void;
    } | null = null;
    let nextId = 0;
    const supersede = (): void => {
        if (pending !== null) {
            pending.resolve("superseded");
            pending = null;
            worker?.terminate();
            worker = null;
        }
    };
    const open = (): WorkerLike => {
        const w = spawn();
        w.onmessage = (event) => {
            const reply = event.data as RunReply;
            if (pending === null || reply.id !== pending.id) {
                return;
            }
            const done = pending;
            pending = null;
            if (reply.kind === "done") {
                done.resolve(reply.result);
            } else {
                done.reject(new Error(reply.message));
            }
        };
        w.onerror = (event) => {
            const failed = pending;
            pending = null;
            worker?.terminate();
            worker = null;
            failed?.reject(new Error(event.message ?? "the worker failed"));
        };
        return w;
    };
    return {
        run(request) {
            supersede();
            worker ??= open();
            const id = ++nextId;
            const target = worker;
            return new Promise((resolve, reject) => {
                pending = { id, resolve, reject };
                target.postMessage({ id, request } satisfies RunMessage);
            });
        },
        dispose() {
            supersede();
            worker?.terminate();
            worker = null;
        },
    };
}
