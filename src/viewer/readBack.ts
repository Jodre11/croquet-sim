/** What was kept on the device as text, read back with each part of it checked. */

export type Found = Readonly<Record<string, unknown>>;

/** What is thrown, and caught by readBack, where what was kept is not what it should be. */
class Unreadable extends Error {}

export const refuse = (why: string): never => {
    throw new Unreadable(why);
};
export const thing = (value: unknown): Found =>
    typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Found) : refuse("not a thing");
export const list = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : refuse("not a list"));
export const number = (value: unknown, least = -Infinity, most = Infinity): number =>
    typeof value === "number" && Number.isFinite(value) && value >= least && value <= most
        ? value
        : refuse("not a number, or too great");
export const truth = (value: unknown): boolean => (typeof value === "boolean" ? value : refuse("not true or false"));
/** One of `choices`. */
export const oneOf = <T>(value: unknown, choices: readonly T[]): T =>
    choices.find((choice) => choice === value) ?? refuse("none of the choices");

/** What `from` makes of `text`; null where a part of it is refused, or it is no text that was kept. */
export function readBack<T>(text: string, from: (found: Found) => T): T | null {
    try {
        return from(thing(JSON.parse(text)));
    } catch (error) {
        if (error instanceof Unreadable || error instanceof SyntaxError) {
            return null;
        }
        throw error;
    }
}
