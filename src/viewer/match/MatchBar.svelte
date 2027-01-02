<!--
    The bar across the top of a match (golf croquet design §3 and §7): whose turn it is, the hoop, the score, and a menu of
    what is seldom wanted.
-->
<script lang="ts">
    import { untrack } from "svelte";
    import { callOf, sideOf, type Game, type Sent, type State } from "../../match/golf";
    import { NAMES } from "../balls";
    import type { Stage } from "../stages";
    import SoundButton from "../SoundButton.svelte";
    import Score from "./Score.svelte";
    import { sideSays, type Match } from "./match";
    import { SENT_TO, ballSays, begun, notOffsideSays, turnSays } from "./say";

    interface Props {
        match: Match;
        /** The game as the turn on the screen began. */
        state: State;
        /** Whether that turn has been played. */
        played: boolean;
        /** Goes back to the aim or the set-up; null while there is no going back. */
        onstage: ((stage: Stage) => void) | null;
        /** Takes back the last shot; null where there is none. */
        back: (() => void) | null;
        /** The game that a call of offside is judged by; null while the other side has still to answer a fault. */
        call: Game | null;
        /** An offside ball is sent back to a side of the lawn. */
        onsend: (ball: number, to: Sent["to"]) => void;
        /** The game as the turn on the screen began, for the strokes left. */
        game: Game;
        /** The last turn's player goes on to an extra stroke after all; null where they may not. */
        onextra: (() => void) | null;
        /** The ball is not to be played; an extra stroke is given up. */
        onpass: () => void;
        onpractice: () => void;
        onend: () => void;
    }
    let {
        match,
        state: now,
        played,
        onstage,
        back,
        call,
        onsend,
        game,
        onextra,
        onpass,
        onpractice,
        onend,
    }: Props = $props();

    let open = $state<"more" | "offside" | null>(null);
    /** The ball called offside. */
    let called = $state<number | null>(null);
    const judged = $derived(call === null || called === null ? null : callOf(call, called));
    /** What is asked once more before it is done. */
    let asked = $state.raw<{ readonly says: string; readonly yes: string; readonly does: () => void } | null>(null);
    function close(): void {
        open = null;
        asked = null;
        called = null;
    }
    // What was asked of one turn is not to be answered in another, nor once its shot is played.
    $effect(() => {
        void [game, played];
        untrack(close);
    });
    function toggle(which: "more" | "offside"): void {
        const opens = open !== which;
        close();
        open = opens ? which : null;
    }
    const sure = (says: string, yes: string, does: () => void): void => {
        asked = { says, yes, does };
    };
</script>

<header class="bar">
    <h1 data-testid="turn">
        {#if now.winner === null}
            <span class="dot" style:background="var(--{ballSays(now.ball)})"></span>
            {turnSays(match, now)}
        {:else}
            The game is over
        {/if}
    </h1>
    <Score {match} score={now.score} {game} />
    <div class="ways">
        {#if onstage !== null}
            <button type="button" onclick={() => onstage("aim")}>Change the aim</button>
            <button type="button" onclick={() => onstage("setUp")}>Change the set-up</button>
        {/if}
        <!-- There on every turn, for a side to call it or not: the app never says that a ball is offside (design §6). -->
        {#if now.winner === null}
            <button
                type="button"
                data-testid="offside"
                aria-expanded={open === "offside"}
                onclick={() => toggle("offside")}
            >
                {open === "offside" ? "Close" : "Call offside"}
            </button>
        {/if}
        <button type="button" data-testid="menu" aria-expanded={open === "more"} onclick={() => toggle("more")}>
            {open === "more" ? "Close" : "More"}
        </button>
    </div>
</header>
{#if open === "offside"}
    <div class="panel items" data-testid="offside-items">
        {#if call === null}
            <p>First choose what should happen to the balls after the fault.</p>
        {:else if called === null || judged === null}
            <p>Which ball? The side that does not play it makes the call.</p>
            {#each NAMES as name, ball (name)}
                <button type="button" onclick={() => (called = ball)}>
                    <span class="dot" style:background="var(--{name})"></span>
                    {begun(name)}
                </button>
            {/each}
        {:else if !judged.offside}
            <p data-testid="not-offside">{notOffsideSays(match, called, judged.why)}</p>
            <button type="button" onclick={close}>Go on</button>
        {:else}
            {@const ball = called}
            <p data-testid="is-offside">
                {begun(ballSays(ball))} is offside. <strong>{sideSays(match, sideOf(ball) === 0 ? 1 : 0)}:</strong>
                leave it, or send it back?
                {#if judged.again !== null}
                    Sent back, its last shot is taken back and it is played again from there.
                {/if}
            </p>
            <button type="button" onclick={close}>Leave it</button>
            {#each ["west", "east"] as const as to (to)}
                <button
                    type="button"
                    data-testid={to}
                    onclick={() => {
                        onsend(ball, to);
                        // Only now, for with it goes which ball was called.
                        close();
                    }}
                >
                    {SENT_TO[to]}
                </button>
            {/each}
        {/if}
    </div>
{:else if open === "more"}
    <div class="panel items" data-testid="menu-items">
        {#if asked !== null}
            <p>{asked.says}</p>
            <button
                type="button"
                class="run"
                data-testid="yes"
                onclick={() => {
                    const does = asked?.does;
                    close();
                    does?.();
                }}
            >
                {asked.yes}
            </button>
            <button type="button" onclick={close}>No</button>
        {:else}
            {#if onextra !== null}
                <button
                    type="button"
                    data-testid="late-extra"
                    onclick={() =>
                        sure(
                            "Has the last player not said no to it? Having said so, they may not change their mind " +
                                "(Rule 20.6.5).",
                            "Yes, play it",
                            onextra,
                        )}
                >
                    Extra stroke for the last player
                </button>
            {/if}
            {#if now.extra && !played}
                <button type="button" data-testid="no-extra" onclick={() => sure("Keep it for later?", "Yes", onpass)}>
                    Do not play the extra stroke
                </button>
            {:else if now.winner === null && !played}
                <button
                    type="button"
                    onclick={() =>
                        sure(
                            `Leave ${ballSays(now.ball)} where it is? It counts as the turn (Rule 6.3.1).`,
                            "Yes, leave it",
                            onpass,
                        )}
                >
                    Do not play this ball
                </button>
            {/if}
            {#if back !== null}
                <button type="button" onclick={() => sure("Do both sides agree?", "Yes, take it back", back)}>
                    Take back the last shot
                </button>
            {/if}
            <SoundButton />
            <button type="button" onclick={onpractice}>Practice, and come back to this game</button>
            <button type="button" onclick={() => sure("End this game? It is not kept.", "Yes, end it", onend)}>
                End this game
            </button>
        {/if}
    </div>
{/if}

<style>
    .bar {
        align-items: center;
    }

    h1 {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .dot {
        flex: none;
        width: 22px;
        height: 22px;
        border-radius: 50%;
    }

    .items {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 8px;
    }

    .items p {
        margin: 0 8px 0 0;
        font-size: 1.1rem;
    }

    .items button {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 48px;
        padding: 4px 18px;
        border-radius: 999px;
        font-size: 1.05rem;
    }

    /* On a phone the score has its own row, and the menu stays beside whose turn it is. */
    @media (max-width: 800px) {
        .bar :global(.score) {
            order: 1;
            width: 100%;
        }

        h1 {
            flex: 1 1 220px;
            font-size: 1.2rem;
        }
    }
</style>
