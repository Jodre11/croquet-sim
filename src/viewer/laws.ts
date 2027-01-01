/** The Laws behind the faults told of (mallet hits the hoop design §5): what each says, and where it is published. */
import { lawsReference, type FaultLawKey } from "../reference/index";

/** The Laws that say when a fault under the one named is one. */
const LIMITS: Partial<Record<FaultLawKey, readonly FaultLawKey[]>> = {
    "29.1.5": ["29.2.3"],
    "29.1.6.1": ["29.2.5", "29.2.4"],
    "29.1.6.2": ["29.2.4"],
    "29.1.6.3": ["29.2.6", "29.2.4"],
    "29.1.7": ["29.2.7", "29.2.4"],
    "29.1.14": ["29.2.3"],
};

/** A Law as shown: its number, what leads into its words, the words, and the page they are from. */
export interface LawShown {
    readonly key: FaultLawKey;
    readonly lead: string;
    readonly words: string;
    readonly source: string;
}

/** The Law `key` as shown. */
function shown(key: FaultLawKey): LawShown {
    const { quote, source } = lawsReference.faults[key];
    const fault = /if the striker: (.*)$/.exec(quote)?.[1];
    return {
        key,
        lead: fault === undefined ? "" : "It is a fault if the striker",
        words: (fault ?? quote)
            .replace(/^\[\.\.\.\] /, "")
            .replaceAll(" [...]", " …")
            .replace(/;$/, ""),
        source: /https:\S+/.exec(source)?.[0] ?? "",
    };
}

/** The Law `key`, then those that limit it. */
export const lawAndLimits = (key: FaultLawKey): LawShown[] => [key, ...(LIMITS[key] ?? [])].map(shown);
