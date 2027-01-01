/** What is kept on this device between visits: settings of the whole game, and the lawn as it was left. */

/** What is kept on this device under `key`; null where there is none, or none can be read. */
export function read(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

/** What is kept on this device under `key`; `usual` where that is none of `choices`, or none can be read. */
export function saved<T extends string>(key: string, choices: Readonly<Record<T, unknown>>, usual: T): T {
    const value = read(key);
    return value !== null && Object.hasOwn(choices, value) ? (value as T) : usual;
}

/** Keeps `value` on this device under `key`. */
export function keep(key: string, value: string): void {
    try {
        localStorage.setItem(key, value);
    } catch {
        // The browser keeps nothing: it holds until the page is left.
    }
}
