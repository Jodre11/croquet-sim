/** Settings of the whole game, and not of one shot, kept on this device between visits. */

/** What is kept on this device under `key`; `usual` where that is none of `choices`, or none can be read. */
export function saved<T extends string>(key: string, choices: Readonly<Record<T, unknown>>, usual: T): T {
    try {
        const value = localStorage.getItem(key);
        return value !== null && Object.hasOwn(choices, value) ? (value as T) : usual;
    } catch {
        return usual;
    }
}

/** Keeps `value` on this device under `key`. */
export function keep(key: string, value: string): void {
    try {
        localStorage.setItem(key, value);
    } catch {
        // The browser keeps nothing: it holds until the page is left.
    }
}
