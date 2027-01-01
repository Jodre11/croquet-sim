<!--
    The Laws or Rules that a shot has come up against, each to be opened and read (faults by playing design §4).
-->
<script lang="ts">
    import type { Rule } from "./rules";

    let { rules }: { rules: readonly Rule[] } = $props();
    let open = $state.raw<Rule | null>(null);
</script>

{#if rules.length > 0}
    <div class="rules" data-testid="rules">
        {#each rules as rule (rule.name)}
            <button type="button" onclick={() => (open = rule)}>Read {rule.name}</button>
        {/each}
    </div>
{/if}

{#if open !== null}
    <!-- Its keys are its own: Escape closes it alone, and the space bar lowers no mallet. -->
    <dialog
        aria-labelledby="rule-name"
        data-testid="rule"
        {@attach (dialog) => dialog.showModal()}
        onclose={() => (open = null)}
        onkeydown={(e) => e.stopPropagation()}
        onkeyup={(e) => e.stopPropagation()}
    >
        <h2 id="rule-name">{open.name}</h2>
        <p>{open.says}</p>
        {#each open.quotes as { of, words } (of)}
            <figure>
                <figcaption>{of} says:</figcaption>
                <blockquote>{words}</blockquote>
            </figure>
        {/each}
        <p>
            <a href={open.href} target="_blank" rel="noopener noreferrer">
                {open.quotes.length > 0 ? "See it" : "Read its wording"} in {open.book}, page {open.page}
            </a>
        </p>
        <form method="dialog"><button>Close</button></form>
    </dialog>
{/if}

<style>
    .rules {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin: 6px 0 2px;
    }

    button {
        min-height: 48px;
        padding: 4px 18px;
        border-radius: 999px;
        font-size: 1.05rem;
    }

    dialog {
        box-sizing: border-box;
        width: min(100vw - 16px, 600px);
        max-height: calc(100dvh - 16px);
        padding: 16px 20px;
        overflow: auto;
        border: 1px solid var(--line);
        border-radius: 16px;
        background: var(--panel);
        color: var(--ink);
        font-size: 1.15rem;
        line-height: 1.45;
        user-select: text;
        -webkit-user-select: text;
        touch-action: auto;
    }

    dialog::backdrop {
        background: rgb(0 0 0 / 45%);
    }

    h2 {
        margin: 0 0 8px;
        font-size: 1.4rem;
    }

    p {
        margin: 0 0 12px;
    }

    figure {
        margin: 0 0 12px;
    }

    figcaption {
        font-size: 1rem;
    }

    blockquote {
        margin: 4px 0 0;
        padding-left: 12px;
        border-left: 4px solid var(--line);
    }

    a {
        display: inline-block;
        padding: 10px 0;
        color: inherit;
    }

    form button {
        width: 100%;
    }
</style>
