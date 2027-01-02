/** Whether the knocks are heard, and the playing of them (knock sounds design §4). */
import type { KnockKind } from "../lab/knocks";
import { keep, saved } from "./kept";
import { soundOf } from "./knockSound";

const KEY = "croquet-sim.sound";
const CHOICES = { on: true, off: true } as const;

let on = $state(saved(KEY, CHOICES, "on") === "on");
let context: AudioContext | null = null;
let playing: readonly AudioBufferSourceNode[] = [];

export const soundOn = (): boolean => on;

/** Readies the sound, which a browser allows only while something is pressed. */
export function wake(): void {
    if (!on || typeof AudioContext === "undefined") {
        return;
    }
    context ??= new AudioContext();
    if (context.state !== "running") {
        // Refused, it is asked for again at the next press.
        context.resume().catch(() => undefined);
    }
}

/** Stops what is playing, and what is ready to. */
export function hush(): void {
    playing.forEach((source) => source.stop());
    playing = [];
}

export function turnSound(next: boolean): void {
    on = next;
    keep(KEY, next ? "on" : "off");
    if (next) {
        wake();
    } else {
        hush();
    }
}

/** Plays a knock of `kind` at `speed` (m/s), `size` of 1 loud, `wait` (s) from now. */
export function playKnock(kind: KnockKind, speed: number, size: number, wait: number): void {
    // One that is not allowed yet would keep them all until it is.
    if (!on || size === 0 || context?.state !== "running") {
        return;
    }
    const sound = soundOf(kind, speed, context.sampleRate);
    const buffer = context.createBuffer(1, sound.length, context.sampleRate);
    buffer.copyToChannel(sound, 0);
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = size;
    source.connect(gain).connect(context.destination);
    source.onended = () => (playing = playing.filter((other) => other !== source));
    playing = [...playing, source];
    // Sent off early by as long as the loudspeaker is behind, wireless ones most.
    const late = context.outputLatency || 0;
    source.start(context.currentTime + Math.max(0, wait - late));
}
