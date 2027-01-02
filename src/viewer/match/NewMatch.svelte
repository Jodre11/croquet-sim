<!--
    A match set up (golf croquet design §2): who plays, for how many points, on what lawn, and who starts.
-->
<script lang="ts">
    import { LENGTHS, type Length } from "../../match/golf";
    import { savedHolding } from "../grips";
    import { LAWNS } from "../keptLawn";
    import { NAME_MOST, type Match, type Player, type Players } from "./match";

    interface Props {
        onstart: (match: Match) => void;
        onpractice: () => void;
    }
    let { onstart, onpractice }: Props = $props();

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

    function start(): void {
        const first = starts === "toss" ? (Math.random() < 0.5 ? 0 : 1) : starts;
        const holding = savedHolding();
        const players = (side: number): Players =>
            named(side).map((name): Player => ({ name, holding })) as unknown as Players;
        onstart({ sides: [players(first), players(1 - first)], lawn, game: { length, first: 0, turns: [] } });
    }
</script>

{#snippet choice(says: string, on: boolean, onclick: () => void)}
    <button type="button" aria-pressed={on} {onclick}>{says}</button>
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
                <div class="pair">
                    <button type="button" onclick={() => (typed[side] = [names[1] ?? "", names[0]])}>
                        Swap their balls
                    </button>
                    <button type="button" onclick={() => (names[1] = null)}>Take the partner off</button>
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
    <!-- Until the offside rule is built (golf croquet design §11). -->
    <p class="wide">The offside rule is not in the app yet: this game is played without it.</p>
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
    }

    .note {
        font-size: 1rem;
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
