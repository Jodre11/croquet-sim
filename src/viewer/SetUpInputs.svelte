<!--
    The set-up's inputs: the shot to start from, how the player stands, and the exact figures.
-->
<script lang="ts">
    import { SET_UP_STEPS, stepSpan, type Aim, type OwnShot, type SetUpStep, type Stroke } from "../lab/setUp";
    import Slider from "./Slider.svelte";
    import { STEPS } from "./say";
    import { shotsOn, type Shot } from "./shots";

    interface Props {
        /** The shot the set-up and swing were started from. */
        shot: Shot;
        own: OwnShot;
        stroke: Stroke;
        onshot: (shot: Shot) => void;
        /** Another way to stand to the same balls. */
        onstand: (aim: Aim) => void;
        onstep: (step: SetUpStep, value: number) => void;
    }
    let { shot, own, stroke, onshot, onstand, onstep }: Props = $props();
</script>

<p class="note">Choose a shot. Then drag the hands, the lean or the feet on the picture, if you want to.</p>
<div class="choices" role="group" aria-label="Shot" data-testid="shot">
    {#each shotsOn(own.aim, shot) as choice (choice.id)}
        <!-- Pressed again, the one chosen leaves the player's set-up as it is. -->
        <button
            type="button"
            aria-pressed={choice === shot}
            onclick={() => {
                if (choice !== shot) {
                    onshot(choice);
                }
            }}
        >
            {choice.name}
        </button>
    {/each}
</div>
<div class="choices wide" role="group" aria-label="How you stand">
    <button
        type="button"
        aria-pressed={own.aim.away ?? false}
        onclick={() => onstand({ ...own.aim, away: own.aim.away !== true })}
    >
        Face away from the aim
    </button>
    <button
        type="button"
        aria-pressed={own.aim.jump ?? false}
        onclick={() => onstand({ ...own.aim, jump: own.aim.jump !== true })}
    >
        Try to jump the ball
    </button>
</div>
<details>
    <summary>Exact figures</summary>
    <p class="note">
        Moving one sets everything after it, the swing too, back to usual. The feet leave the hands and the lean alone.
    </p>
    {#each SET_UP_STEPS as step (step)}
        <Slider
            name={STEPS[step].name}
            value={stroke.setUp[step]}
            {...stepSpan(own, stroke, step)}
            shown={STEPS[step].shown}
            onmove={(value) => onstep(step, value)}
        />
    {/each}
</details>
