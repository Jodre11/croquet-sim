import { afterEach, describe, expect, it } from "vitest";
import { applyOverrides, currentValues } from "../../scripts/scorecard/params";
import { contactReference, swingReference } from "../../src/reference/index";

const reference = contactReference.pushBodyMass.value;

describe("the scorecard's run-only parameters (push body design §2.5, §3)", () => {
    afterEach(() => {
        (contactReference.pushBodyMass as { value: number }).value = reference;
    });

    it("sets pushBodyMass to Infinity, the limiting case", () => {
        applyOverrides({ pushBodyMass: Infinity });
        expect(contactReference.pushBodyMass.value).toBe(Infinity);
    });

    it("sets pushBodyMass within its bounds and refuses a finite value outside them", () => {
        applyOverrides({ pushBodyMass: 4.9 });
        expect(contactReference.pushBodyMass.value).toBe(4.9);
        expect(() => applyOverrides({ pushBodyMass: 10 })).toThrow(RangeError);
    });

    it("keeps pushBodyMass out of the fit's free parameters", () => {
        expect(Object.keys(currentValues())).not.toContain("pushBodyMass");
    });

    it("sets the full and pass rolls' pendulum shares apart, outside the fit", () => {
        const full = swingReference["full-roll"].pendulumShare as { value: number };
        const pass = swingReference["pass-roll"].pendulumShare as { value: number };
        const before = [full.value, pass.value] as const;
        try {
            applyOverrides({ fullRollPendulumShare: 0.5, passRollPendulumShare: 0.45 });
            expect([full.value, pass.value]).toEqual([0.5, 0.45]);
            expect(() => applyOverrides({ fullRollPendulumShare: 1.1 })).toThrow(RangeError);
            expect(Object.keys(currentValues())).not.toContain("fullRollPendulumShare");
            expect(Object.keys(currentValues())).not.toContain("passRollPendulumShare");
        } finally {
            [full.value, pass.value] = before;
        }
    });
});
