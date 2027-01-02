<!--
    The bar across the top of a match (golf croquet design §3 and §7): whose turn it is, the hoop, the score, and a menu of
    what is seldom wanted.
-->
<script lang="ts">
    import type { State } from "../../match/golf";
    import type { Stage } from "../stages";
    import Score from "./Score.svelte";
    import type { Match } from "./match";
    import { ballSays, turnSays } from "./say";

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
        /** The ball is not to be played. */
        onpass: () => void;
        onpractice: () => void;
        onend: () => void;
    }
    let { match, state: now, played, onstage, back, onpass, onpractice, onend }: Props = $props();

    let open = $state(false);
    /** What is asked once more before it is done. */
    let asked = $state.raw<{ readonly says: string; readonly yes: string; readonly does: () => void } | null>(null);
    function close(): void {
        open = false;
        asked = null;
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
    <Score {match} score={now.score} />
    <div class="ways">
        {#if onstage !== null}
            <button type="button" onclick={() => onstage("aim")}>Change the aim</button>
            <button type="button" onclick={() => onstage("setUp")}>Change the set-up</button>
        {/if}
        <button type="button" data-testid="menu" aria-expanded={open} onclick={() => (open ? close() : (open = true))}>
            {open ? "Close" : "More"}
        </button>
    </div>
</header>
{#if open}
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
            {#if now.winner === null && !played}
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
