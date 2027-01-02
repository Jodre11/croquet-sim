<!--
    What the player does after a shot (rehearsal design §3): croquet from a ball that was hit, the same ball again, another
    ball, or the balls put back. It offers them all, whatever the Laws would have: the player decides. A swing that did not
    get to the ball, but counts as the shot, comes to the same (faults by playing design §3).
-->
<script lang="ts">
    import { ballOf, croquetFrom, struckBy, type Code, type Laid } from "../lab/index";
    import { NAMES } from "./balls";
    import Rules from "./Rules.svelte";
    import type { Telling } from "./swung";

    interface Props {
        /** What came of the shot. */
        told: Telling;
        /** The balls as they now lie, the striker's first. */
        laid: Laid;
        /** The laws they are brought in by. */
        code: Code;
        /** The balls the striker's hit, by their places in `laid`, in order. */
        met: readonly number[];
        /** The next shot is to be aimed, with the balls lying so. */
        onplayon: (laid: Laid) => void;
        /** The balls are to go back to where the shot was played from. */
        onback: () => void;
        /** The shot is to be seen again; null where there is none to see. */
        onclose: (() => void) | null;
    }
    let { told, laid, code, met, onplayon, onback, onclose }: Props = $props();

    const nameAt = (i: number): string => NAMES[ballOf(laid, i)] ?? "ball";
    const croquets = $derived(
        met.flatMap((i) => {
            const next = croquetFrom(laid, i);
            return next === null ? [] : [{ name: nameAt(i), next }];
        }),
    );
    /** The other balls, in the order of play, and those off the lawn with them. */
    const others = $derived([...NAMES.entries()].filter(([ball]) => ball !== ballOf(laid, 0)));
</script>

{#snippet choice(name: string, says: string, onclick: () => void)}
    <button type="button" {onclick}>
        <span class="dot" style:background="var(--{name})"></span>
        {says}
    </button>
{/snippet}

<svelte:window
    onkeydown={(e) => {
        if (e.key === "Escape") {
            (onclose ?? onback)();
        }
    }}
/>

<div class="over">
    <!-- It takes the focus from the button pressed to open it, now beneath. -->
    <div
        class="next"
        role="dialog"
        aria-modal="true"
        aria-labelledby="what-next"
        data-testid="what-next"
        tabindex="-1"
        {@attach (panel) => panel.focus({ preventScroll: true })}
    >
        <h2 id="what-next">What next?</h2>
        {#if told.said.length > 0}
            <p data-testid="next-said">{told.said.join(" ")}</p>
        {/if}
        <Rules rules={told.rules} />
        {#each croquets as { name, next } (name)}
            {@render choice(name, `Take croquet from ${name}`, () => onplayon(next))}
        {/each}
        {@render choice(nameAt(0), `Play ${nameAt(0)} again`, () => onplayon(laid))}
        <div class="row">
            {#each others as [ball, name] (ball)}
                {@render choice(name, `Play ${name}`, () => onplayon(struckBy(laid, ball, code)))}
            {/each}
        </div>
        <div class="row">
            {#if onclose === null}
                <button type="button" onclick={onback}>Swing again</button>
            {:else}
                <button type="button" onclick={onback}>Put the balls back</button>
                <button type="button" onclick={onclose}>Back to the shot</button>
            {/if}
        </div>
    </div>
</div>

<style>
    .over {
        position: absolute;
        inset: 0;
        z-index: 1;
        display: flex;
        padding: 8px;
        overflow: auto;
        background: rgb(0 0 0 / 35%);
        touch-action: auto;
    }

    .next {
        display: flex;
        flex-direction: column;
        gap: 8px;
        box-sizing: border-box;
        width: min(100%, 520px);
        margin: auto;
        padding: 12px 16px 16px;
        border-radius: 16px;
        background: var(--panel);
        outline: none;
    }

    h2,
    p {
        margin: 0;
    }

    h2 {
        font-size: 1.3rem;
    }

    p {
        font-size: 1.1rem;
    }

    .row {
        display: grid;
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
        gap: 8px;
    }

    button {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 48px;
        padding: 4px 12px;
        border-radius: 999px;
        font-size: 1.1rem;
    }

    .dot {
        flex: none;
        width: 18px;
        height: 18px;
        border-radius: 50%;
    }

    @media (max-width: 480px) {
        .next {
            padding: 8px 10px 10px;
        }

        .row button {
            gap: 6px;
            padding: 4px 6px;
            font-size: 1rem;
        }
    }
</style>
