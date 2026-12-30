<!--
    Two buttons, and the left and right arrow keys, that turn what is chosen a little either way, for lining up at long
    range (the user, 2026-12-30). A press is one small turn; held, it goes on turning, and after a while faster.
-->
<script lang="ts">
    import { onDestroy, type Snippet } from "svelte";
    import { heldStep, HOLD, REPEAT } from "./fineTurn";

    interface Props {
        /** What is turned, in the player's words. */
        what: string;
        /** Whether what is chosen does not turn. */
        disabled: boolean;
        /** Turns it by so much (rad), clockwise. */
        onturn: (by: number) => void;
        /** What stands between the two buttons. */
        children?: Snippet;
    }
    let { what, disabled, onturn, children }: Props = $props();

    const WAYS = [
        { way: -1, side: "left", key: "ArrowLeft", arrow: "M15 5L8 12L15 19" },
        { way: 1, side: "right", key: "ArrowRight", arrow: "M9 5L16 12L9 19" },
    ] as const;

    /** The key, or the pointer, that holds it, and how many turns it has made. */
    let holder: string | number | null = null;
    let turns = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function turn(way: 1 | -1): void {
        if (disabled) {
            stop();
            return;
        }
        onturn(way * heldStep(turns));
        turns += 1;
        timer = setTimeout(() => turn(way), turns === 1 ? HOLD : REPEAT);
    }
    function start(by: string | number, way: 1 | -1): void {
        stop();
        holder = by;
        turn(way);
    }
    function stop(): void {
        clearTimeout(timer);
        holder = null;
        turns = 0;
    }
    const letGo = (by: string | number): void => {
        if (by === holder) {
            stop();
        }
    };
    onDestroy(stop);

    function keyDown(e: KeyboardEvent): void {
        const pressed = WAYS.find(({ key }) => key === e.key);
        const modified = e.altKey || e.ctrlKey || e.metaKey || e.shiftKey;
        if (modified && typeof holder === "string") {
            // A Mac does not tell of a key let go while Cmd is down.
            stop();
        }
        // A slider or a list has its own use for the arrows.
        const taken = e.target instanceof Element && e.target.closest("input, select, textarea") !== null;
        if (pressed === undefined || disabled || modified || taken) {
            return;
        }
        e.preventDefault();
        if (!e.repeat) {
            start(e.key, pressed.way);
        }
    }
</script>

<svelte:window onkeydown={keyDown} onkeyup={(e) => letGo(e.key)} onblur={stop} />

<div class="fine" role="group" aria-label={`Turn ${what} a little`}>
    {#each WAYS as { way, side, arrow } (side)}
        {#if way === 1}
            {@render children?.()}
        {/if}
        <button
            type="button"
            {disabled}
            aria-label={`Turn ${what} a little to the ${side}`}
            title={`Turn ${what} a little to the ${side}: hold to go on, or use the ${side} arrow key`}
            onpointerdown={(e) => {
                if (e.button === 0) {
                    start(e.pointerId, way);
                }
            }}
            onpointerup={(e) => letGo(e.pointerId)}
            onpointerleave={(e) => letGo(e.pointerId)}
            onpointercancel={(e) => letGo(e.pointerId)}
            oncontextmenu={(e) => e.preventDefault()}
            onclick={(e) => {
                // Enter, the space bar or a screen reader: a pointer has turned it already.
                if (e.detail === 0) {
                    onturn(way * heldStep(0));
                }
            }}
        >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={arrow} /></svg>
            <span>A&nbsp;little {side}</span>
        </button>
    {/each}
</div>
