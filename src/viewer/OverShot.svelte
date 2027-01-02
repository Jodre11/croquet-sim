<!--
    A panel over the shot, for what is asked once it is over: the buttons in it are large, and those in a `row` side by
    side.
-->
<script lang="ts">
    import type { Snippet } from "svelte";

    interface Props {
        title: string;
        /** What the Escape key does; null for nothing. */
        onescape: (() => void) | null;
        children: Snippet;
    }
    let { title, onescape, children }: Props = $props();
</script>

<svelte:window
    onkeydown={(e) => {
        if (e.key === "Escape") {
            onescape?.();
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
        <h2 id="what-next">{title}</h2>
        {@render children()}
    </div>
</div>

<style>
    .over {
        position: absolute;
        inset: 0;
        z-index: 3;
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

    h2 {
        margin: 0;
        font-size: 1.3rem;
    }

    .next :global(.row) {
        display: grid;
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
        gap: 8px;
    }

    .next > :global(button),
    .next :global(.row button) {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 48px;
        padding: 4px 12px;
        border-radius: 999px;
        font-size: 1.1rem;
    }

    @media (max-width: 480px) {
        .next {
            padding: 8px 10px 10px;
        }

        .next :global(.row button) {
            gap: 6px;
            padding: 4px 6px;
            font-size: 1rem;
        }
    }
</style>
