<!--
    One of the stages a shot is made in (three stages design §2): open, with its inputs and the way on to the next, or down
    to a line.
-->
<script lang="ts" module>
    import type { Stage } from "./stages";

    /** The stage just gone on to by its button, now gone: the next one's header takes the focus from it. */
    let going: Stage | null = null;
</script>

<script lang="ts">
    import type { Snippet } from "svelte";
    import { STAGES, nextStage } from "./stages";

    interface Props {
        key: Stage;
        number: number;
        /** The stage open. */
        stage: Stage;
        /** It in a line, for when it is closed. */
        summary: string;
        onstage: (stage: Stage) => void;
        /** Its inputs, where it is ever open here. */
        children?: Snippet;
    }
    let { key, number, stage, summary, onstage, children }: Props = $props();

    const next = $derived(nextStage(key));
    let header: HTMLButtonElement | undefined = $state();
    $effect(() => {
        if (stage === key && going === key) {
            going = null;
            header?.focus();
        }
    });
</script>

<section class={["panel", "inputs", { closed: stage !== key }]} data-testid={`stage-${key}`}>
    <h2 class="stage-name">
        <button
            type="button"
            aria-expanded={stage === key}
            bind:this={header}
            onclick={() => stage !== key && onstage(key)}
        >
            <strong>{number}. {STAGES[key].name}</strong>
            {#if stage !== key}
                <span class="note">{summary}</span>
            {/if}
        </button>
    </h2>
    {#if stage === key}
        {@render children?.()}
        {#if next !== null}
            <button
                type="button"
                class="run"
                onclick={() => {
                    going = next;
                    onstage(next);
                }}
            >
                Next: {STAGES[next].name}
            </button>
        {/if}
    {/if}
</section>
