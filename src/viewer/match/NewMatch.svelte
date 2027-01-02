<!--
    A match set up (golf croquet design §2): who plays, for how many points, on what lawn, and who starts.
-->
<script lang="ts">
    import { LENGTHS, type Length } from "../../match/golf";
    import { HANDICAPS, extrasFor } from "../../match/extras";
    import { savedHolding } from "../grips";
    import { LAWNS } from "../keptLawn";
    import type { Match, Players } from "./match";
    import { NAME_MOST, named as known, type Player } from "./players";
    import { extrasSay } from "./say";

    interface Props {
        onstart: (match: Match) => void;
        onpractice: () => void;
        /** The players kept on this device. */
        players: readonly Player[];
        onkeep: (player: Player) => void;
        onforget: (name: string) => void;
    }
    let { onstart, onpractice, players: saved, onkeep, onforget }: Props = $props();

    /** The names typed, of each side's player and of their partner, null for none. */
    let typed = $state<[string, string | null][]>([
        ["", null],
        ["", null],
    ]);
    let length = $state<Length>(13);
    let lawn = $state<number>(10);
    let starts = $state<"toss" | 0 | 1>("toss");

    const SIDES = ["First side", "Second side"] as const;
    /** What a player with no name typed is called. */
    const unnamed = (side: number, part: number): string => `Player ${side + 1 + 2 * part}`;
    const named = (side: number): string[] =>
        (typed[side] ?? []).flatMap((name, part) =>
            name === null ? [] : [name.trim().slice(0, NAME_MOST) || unnamed(side, part)],
        );

    /** The saved players who are not in the match yet. */
    const free = $derived(
        saved.filter((player) => !typed.flat().some((name) => name !== null && known([player], name) !== undefined)),
    );
    /** The player typed as `name`: a saved one, or a guest who holds the mallet as in practice until they change it. */
    const playerFor = (name: string): Player => known(saved, name) ?? { name, holding: savedHolding() };
    /** The saved player whom the app was asked to forget, to be asked once more. */
    let forgetting = $state<string | null>(null);

    /** Whether weaker players have extra strokes, by the handicaps. */
    let byHandicap = $state(false);
    /** A handicap to begin with (extra strokes design §1, assumed). */
    const USUAL = 10;
    /** The handicaps given here, of each side's player and of their partner, as the names are; null for none yet. */
    let given = $state<[number | null, number | null][]>([
        [null, null],
        [null, null],
    ]);
    const handicapsOf = (side: number): number[] =>
        named(side).map((name, part) => given[side]?.[part] ?? known(saved, name)?.handicap ?? USUAL);
    const receives = $derived(extrasFor([handicapsOf(0), handicapsOf(1)], length));
    const signed = (handicap: number): string => `${handicap}`.replace("-", "−");

    function give(side: number, part: number, handicap: number | null): void {
        const [one, other] = given[side] ?? [null, null];
        given[side] = part === 0 ? [handicap, other] : [one, handicap];
    }
    /** Another player in that place, null for none: a handicap given there was the last one's. */
    function pick(side: number, part: 0 | 1, name: string | null): void {
        const [one, other] = typed[side] ?? ["", null];
        typed[side] = part === 0 ? [name ?? "", other] : [one, name];
        give(side, part, null);
    }
    function swap(side: number): void {
        const [one, other] = typed[side] ?? ["", null];
        typed[side] = [other ?? "", one];
        const [first, second] = given[side] ?? [null, null];
        given[side] = [second, first];
    }

    function start(): void {
        const first = starts === "toss" ? (Math.random() < 0.5 ? 0 : 1) : starts;
        const other = first === 0 ? 1 : 0;
        const players = (side: number): Players => {
            const handicaps = handicapsOf(side);
            return named(side).map((name, part) =>
                byHandicap ? { ...playerFor(name), handicap: handicaps[part] ?? USUAL } : playerFor(name),
            ) as unknown as Players;
        };
        if (byHandicap) {
            [...players(0), ...players(1)].filter(({ name }) => known(saved, name) !== undefined).forEach(onkeep);
        }
        onstart({
            sides: [players(first), players(other)],
            lawn,
            game: {
                ...{ length, first: 0, turns: [] },
                ...(byHandicap ? { receives: [receives[first], receives[other]] as const } : {}),
            },
        });
    }
</script>

{#snippet choice(says: string, on: boolean, onclick: () => void)}
    <button type="button" aria-pressed={on} {onclick}>{says}</button>
{/snippet}

<!-- Under a name: the saved players to touch instead of typing, or whether the one typed is saved. -->
{#snippet who(name: string, pick: (name: string) => void)}
    {#if name.trim() === ""}
        {#if free.length > 0}
            <div class="pair" role="group" aria-label="Saved players">
                {#each free as { name: one } (one)}
                    <button type="button" onclick={() => pick(one)}>{one}</button>
                {/each}
            </div>
        {/if}
    {:else}
        <div class="pair">
            {#if known(saved, name) === undefined}
                <button type="button" onclick={() => onkeep(playerFor(name.trim().slice(0, NAME_MOST)))}>
                    Save for other games
                </button>
            {/if}
            <button type="button" onclick={() => pick("")}>Someone else</button>
        </div>
    {/if}
{/snippet}

<header>
    <h1>A game of golf croquet</h1>
    <div class="ways">
        <button type="button" onclick={onpractice}>Back to practice</button>
    </div>
</header>
<form
    class="new"
    data-testid="new-match"
    onsubmit={(e) => {
        e.preventDefault();
        start();
    }}
>
    {#each typed as names, side (side)}
        <section class="panel">
            <h2>{SIDES[side]}</h2>
            <label>
                {names[1] === null ? "Name" : "Plays blue or red"}
                <input bind:value={names[0]} maxlength={NAME_MOST} placeholder={unnamed(side, 0)} autocomplete="off" />
            </label>
            {@render who(names[0], (name) => pick(side, 0, name))}
            {#if names[1] === null}
                <button type="button" onclick={() => (names[1] = "")}>Add a partner</button>
            {:else}
                <label>
                    Plays black or yellow
                    <input
                        bind:value={names[1]}
                        maxlength={NAME_MOST}
                        placeholder={unnamed(side, 1)}
                        autocomplete="off"
                    />
                </label>
                {@render who(names[1], (name) => pick(side, 1, name))}
                <div class="pair">
                    <button type="button" onclick={() => swap(side)}> Swap their balls </button>
                    <button type="button" onclick={() => pick(side, 1, null)}>Take the partner off</button>
                </div>
            {/if}
        </section>
    {/each}
    <section class="panel">
        <h2>How many points</h2>
        <div class="choices three" role="group" aria-label="How many points">
            {#each LENGTHS as n (n)}
                {@render choice(`${n}`, length === n, () => (length = n))}
            {/each}
        </div>
        <p class="note">First to {(length + 1) / 2} wins.</p>
    </section>
    <section class="panel">
        <h2>Lawn speed</h2>
        <div class="choices three" role="group" aria-label="Lawn speed">
            {#each LAWNS as speed (speed)}
                {@render choice(`${speed} s`, lawn === speed, () => (lawn = speed))}
            {/each}
        </div>
        <p class="note">A higher number is a faster lawn.</p>
    </section>
    <section class="panel wide">
        <h2>Who starts</h2>
        <div class="choices three" role="group" aria-label="Who starts">
            {@render choice("Toss a coin", starts === "toss", () => (starts = "toss"))}
            {@render choice(named(0).join(" and "), starts === 0, () => (starts = 0))}
            {@render choice(named(1).join(" and "), starts === 1, () => (starts = 1))}
        </div>
        <p class="note">The side that starts has blue and black. The other has red and yellow.</p>
    </section>
    <section class="panel wide" data-testid="handicaps">
        <h2>Extra strokes for weaker players</h2>
        <div class="choices" role="group" aria-label="Extra strokes">
            {@render choice("None", !byHandicap, () => (byHandicap = false))}
            {@render choice("By handicap", byHandicap, () => (byHandicap = true))}
        </div>
        {#if byHandicap}
            {#each [0, 1] as const as side (side)}
                {#each named(side) as name, part (part)}
                    {@const handicap = handicapsOf(side)[part] ?? USUAL}
                    <div class="handicap" role="group" aria-label={`${name}’s handicap`}>
                        <button
                            type="button"
                            aria-label="Stronger"
                            disabled={handicap <= HANDICAPS.least}
                            onclick={() => give(side, part, handicap - 1)}>−</button
                        >
                        <strong>{signed(handicap)}</strong>
                        <button
                            type="button"
                            aria-label="Weaker"
                            disabled={handicap >= HANDICAPS.most}
                            onclick={() => give(side, part, handicap + 1)}>+</button
                        >
                        <span>{name}: {extrasSay(receives[side][part] ?? 0)}</span>
                    </div>
                {/each}
            {/each}
            <p class="note">
                A lower handicap is a stronger player. An extra stroke is a second shot with the same ball, and scores
                no point for its own side.
            </p>
        {/if}
    </section>
    {#if saved.length > 0}
        <details class="panel wide" data-testid="saved-players">
            <summary>Saved players</summary>
            {#if forgetting === null}
                <p class="note">Touch a name to take it off this device.</p>
                <div class="pair">
                    {#each saved as { name } (name)}
                        <button type="button" onclick={() => (forgetting = name)}>{name}</button>
                    {/each}
                </div>
            {:else}
                {@const name = forgetting}
                <p>Take {name} off this device? Their grip goes too.</p>
                <div class="pair">
                    <button
                        type="button"
                        onclick={() => {
                            onforget(name);
                            forgetting = null;
                        }}
                    >
                        Yes, take {name} off
                    </button>
                    <button type="button" onclick={() => (forgetting = null)}>No</button>
                </div>
            {/if}
        </details>
    {/if}
    <button type="submit" class="run wide" data-testid="start-match">Start the game</button>
</form>

<style>
    .new {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        max-width: 860px;
        margin: 12px auto;
        font-size: 1.1rem;
    }

    .wide {
        grid-column: 1 / -1;
        margin: 0;
    }

    h2 {
        margin: 4px 0;
        font-size: 1.1rem;
    }

    summary {
        min-height: 48px;
        line-height: 48px;
        cursor: pointer;
    }

    label {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin: 8px 0;
    }

    input {
        box-sizing: border-box;
        width: 100%;
        min-height: 48px;
        padding: 4px 12px;
        border: 1px solid var(--muted);
        border-radius: 8px;
        background: var(--panel);
        color: var(--ink);
        font: inherit;
    }

    button {
        min-height: 48px;
        font-size: 1.1rem;
    }

    .choices.three {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .choices button {
        min-height: 48px;
        text-align: center;
        overflow-wrap: anywhere;
    }

    .pair {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 8px;
    }

    .note {
        font-size: 1rem;
    }

    .handicap {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 8px;
    }

    .handicap button {
        flex: none;
        width: 56px;
        font-size: 1.4rem;
    }

    .handicap strong {
        flex: none;
        width: 2.2em;
        text-align: center;
        font-size: 1.3rem;
        font-variant-numeric: tabular-nums;
    }

    .run {
        min-height: 56px;
        border-radius: 999px;
    }

    @media (max-width: 640px) {
        .new {
            grid-template-columns: 1fr;
        }
    }
</style>
