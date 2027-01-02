<!--
    What the player does after a shot (rehearsal design §3): croquet from a ball that was hit, the same ball again, another
    ball, or the balls put back. It offers them all, whatever the Laws would have: the player decides. A swing that did not
    get to the ball, but counts as the shot, comes to the same (faults by playing design §3).
-->
<script lang="ts">
    import { ballOf, croquetFrom, struckBy, type Code, type Laid } from "../lab/index";
    import type { After } from "./after";
    import { NAMES } from "./balls";
    import OverShot from "./OverShot.svelte";
    import Rules from "./Rules.svelte";

    interface Props extends After {
        /** The laws the balls are brought in by. */
        code: Code;
        /** The next shot is to be aimed, with the balls lying so. */
        onplayon: (laid: Laid) => void;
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

<OverShot title="What next?" onescape={onclose ?? onback}>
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
</OverShot>

<style>
    p {
        margin: 0;
        font-size: 1.1rem;
    }

    .dot {
        flex: none;
        width: 18px;
        height: 18px;
        border-radius: 50%;
    }
</style>
