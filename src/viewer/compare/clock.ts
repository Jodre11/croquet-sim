/**
 * The recording's clock (comparison mode design, decision 3, amended 2026-12-15): film frames read from the frame
 * counter the original footage carries in its picture. YouTube's frames are not film frames (Series C's
 * are converted from 25 to 30 a second, some blending two); two or more of the counter's readings, each at a recording time, fix a straight line from
 * recording time to film frame, whatever the upload, the playback speed or the screen recorder did between them.
 */

/** A reading of the picture's frame counter: the film frame it shows at recording time `time` (s). */
export interface Reading {
    readonly time: number;
    readonly frame: number;
}

/** Film frame = `at` + `rate` · recording time; `residual` is the readings' largest miss (film frames). */
export interface Clock {
    readonly at: number;
    readonly rate: number;
    readonly residual: number;
}

/** The least-squares line through the readings; it needs two at different times, the counter rising with time. */
export function clockOf(readings: readonly Reading[]): Clock {
    if (readings.length < 2) {
        throw new Error("clock: read the counter on two frames");
    }
    const n = readings.length;
    const mt = readings.reduce((s, r) => s + r.time, 0) / n;
    const mf = readings.reduce((s, r) => s + r.frame, 0) / n;
    const stt = readings.reduce((s, r) => s + (r.time - mt) ** 2, 0);
    if (!(stt > 0)) {
        throw new Error("clock: the readings must be on different frames of the recording");
    }
    const rate = readings.reduce((s, r) => s + (r.time - mt) * (r.frame - mf), 0) / stt;
    if (!(rate > 0)) {
        throw new Error("clock: the counter must rise as the recording plays");
    }
    const at = mf - rate * mt;
    const residual = Math.max(...readings.map((r) => Math.abs(at + rate * r.time - r.frame)));
    return { at, rate, residual };
}

/** The film frame (fractional) at recording time `time` (s). */
export function filmFrame(time: number, clock: Clock): number {
    return clock.at + clock.rate * time;
}

/** The recording time (s) of film frame `frame`, filmFrame's inverse. */
export function mediaTimeOf(frame: number, clock: Clock): number {
    return (frame - clock.at) / clock.rate;
}
