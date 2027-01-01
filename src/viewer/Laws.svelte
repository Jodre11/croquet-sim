<!-- The Laws behind the faults in a shot, each to be opened and read (mallet hits the hoop design §5). -->
<script lang="ts">
    import type { FaultLawKey } from "../reference/index";
    import { lawAndLimits } from "./laws";

    let { laws }: { laws: readonly FaultLawKey[] } = $props();
</script>

{#each laws as law (law)}
    {@const all = lawAndLimits(law)}
    <details class="law" data-testid={`law-${law}`}>
        <summary>What Law {law} says</summary>
        {#each all as { key, lead, words } (key)}
            <p>
                <strong>Law {key}.</strong>
                {lead}
                <q>{words}</q>
            </p>
        {/each}
        <p>
            <a href={all[0]?.source} target="_blank" rel="noreferrer">
                The Laws of Association Croquet, 7th edition, with the official commentary
            </a>
        </p>
    </details>
{/each}

<style>
    summary {
        display: flex;
        align-items: center;
        min-height: 48px;
        cursor: pointer;
        text-decoration: underline;
    }

    p {
        margin: 0 0 8px;
    }

    a {
        display: inline-block;
        padding: 12px 0;
        color: inherit;
    }
</style>
