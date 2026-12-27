import { describe, expect, it } from "vitest";
import type { FramedPlay } from "../../src/lab/frames";
import { textBook, type MapSample } from "../../src/lab/index";
import { createRunner, runPlay, type RunPlays, type RunRequest, type WorkerLike } from "../../src/viewer/runner";

const REQUEST: RunRequest = {
    type: "pass-roll",
    plan: textBook("pass-roll"),
    power: 0.6,
    lawn: 10,
    firmness: 0.4,
};

/** A fake worker: it records what it is sent and whether it was terminated. */
class FakeWorker implements WorkerLike {
    readonly sent: unknown[] = [];
    terminated = false;
    onmessage: WorkerLike["onmessage"] = null;
    onerror: WorkerLike["onerror"] = null;
    postMessage(message: unknown): void {
        this.sent.push(message);
    }
    terminate(): void {
        this.terminated = true;
    }
    reply(data: unknown): void {
        this.onmessage?.({ data });
    }
}

/** Plays that fail, recording what each is asked for. */
function fakePlays(): RunPlays & { readonly calls: unknown[] } {
    const calls: unknown[] = [];
    return {
        calls,
        frames(_type, _plan, _power, firmness, _lawn, extras) {
            calls.push({ firmness, extras });
            return { sample: { klass: "mishit", firmness } as unknown as MapSample, rejected: null } as FramedPlay;
        },
    };
}

describe("runPlay (spec §3.2)", () => {
    it("plays the firmness asked for once, and shows the fault", () => {
        const plays = fakePlays();
        const result = runPlay({ ...REQUEST, firmness: 0.25 }, plays);
        expect(plays.calls).toEqual([{ firmness: 0.25, extras: {} }]);
        expect(result.firmness).toBe(0.25);
        expect(result.framed.sample.klass).toBe("mishit");
    });

    it("hands the request's extras to the play", () => {
        const plays = fakePlays();
        const extras = { bottomGrip: 0.5, followThrough: 0.1 };
        runPlay({ ...REQUEST, extras }, plays);
        expect(plays.calls).toEqual([{ firmness: 0.4, extras }]);
    });
});

describe("createRunner (spec §3.2)", () => {
    it("resolves an older run as superseded by a newer one, terminating its worker", async () => {
        const workers: FakeWorker[] = [];
        const runner = createRunner(() => {
            const w = new FakeWorker();
            workers.push(w);
            return w;
        });
        const first = runner.run(REQUEST);
        const second = runner.run({ ...REQUEST, power: 0.7 });
        expect(await first).toBe("superseded");
        expect(workers.length).toBe(2);
        expect((workers[0] as FakeWorker).terminated).toBe(true);
        const fresh = workers[1] as FakeWorker;
        const { id } = fresh.sent[0] as { id: number };
        const third = runner.run({ ...REQUEST, power: 0.8 });
        expect(await second).toBe("superseded");
        const last = workers[2] as FakeWorker;
        const next = (last.sent[0] as { id: number }).id;
        // A reply for a superseded run is ignored.
        last.reply({ id, kind: "done", result: "stale" });
        last.reply({ id: next, kind: "done", result: "fresh" });
        expect(await third).toBe("fresh");
    });

    it("reuses an idle worker", async () => {
        const workers: FakeWorker[] = [];
        const runner = createRunner(() => {
            const w = new FakeWorker();
            workers.push(w);
            return w;
        });
        const first = runner.run(REQUEST);
        (workers[0] as FakeWorker).reply({ id: 1, kind: "done", result: "one" });
        expect(await first).toBe("one");
        const second = runner.run(REQUEST);
        (workers[0] as FakeWorker).reply({ id: 2, kind: "error", message: "boom" });
        await expect(second).rejects.toThrow("boom");
        expect(workers.length).toBe(1);
    });
});

describe("runPlay's target speed (comparison mode plan, task 11)", () => {
    it("plays the power whose planned speed is the target, and says so", () => {
        let played = NaN;
        const plays: RunPlays = {
            frames(_type, _plan, power) {
                played = power;
                return { sample: {}, rejected: null } as unknown as FramedPlay;
            },
        };
        const result = runPlay(
            {
                ...REQUEST,
                type: "drive",
                plan: textBook("drive"),
                target: 2.5,
            },
            plays,
        );
        expect(result.power).toBe(played);
        expect(played).toBeGreaterThan(0);
        expect(runPlay(REQUEST, plays).power).toBeUndefined();
    }, 60_000);

    it("refuses a target beyond the stroke's reach", () => {
        const plays = fakePlays();
        expect(() => runPlay({ ...REQUEST, target: 50 }, plays)).toThrow(/beyond this stroke's reach/);
    }, 60_000);
});
