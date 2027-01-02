<!--
    How the player holds the mallet, whatever the shot: their grip, and the hand on top.
-->
<script lang="ts">
    import { GRIPS, TOP_HANDS, type Grip, type Holding, type TopHand } from "./grips";

    interface Props {
        holding: Holding;
        onhold: (holding: Holding) => void;
        /** Who they are. */
        name?: string;
    }
    let { holding, onhold, name = "You" }: Props = $props();
</script>

<details class="panel inputs" data-testid="player">
    <summary>
        <strong>{name}</strong>
        <span class="note">
            {GRIPS[holding.grip].name} grip, {TOP_HANDS[holding.topHand].name.toLowerCase()}
        </span>
    </summary>
    <div class="choices wide" role="group" aria-label="Your grip">
        {#each Object.entries(GRIPS) as [key, { name }] (key)}
            <button
                type="button"
                aria-pressed={holding.grip === key}
                onclick={() => onhold({ ...holding, grip: key as Grip })}
            >
                {name} grip
            </button>
        {/each}
    </div>
    <p class="note">{GRIPS[holding.grip].note}</p>
    <div class="choices" role="group" aria-label="Your top hand">
        {#each Object.entries(TOP_HANDS) as [key, { name }] (key)}
            <button
                type="button"
                aria-pressed={holding.topHand === key}
                onclick={() => onhold({ ...holding, topHand: key as TopHand })}
            >
                {name}
            </button>
        {/each}
    </div>
    <p class="note">These are kept for every shot, and change only how you are drawn.</p>
</details>
