<!--
    The shot picker: one choice of stroke, which sets every input to that stroke's text book (its set-up, canonical
    power and preset hold). It sets defaults and nothing else; the inputs below decide the shot.
-->
<script lang="ts">
    import { shotOf, type Shot } from "./shots";

    interface Props {
        /** The shots, and the one whose defaults were last loaded. */
        shots: readonly Shot[];
        shot: Shot;
        onpick: (shot: Shot) => void;
    }
    let { shots, shot, onpick }: Props = $props();
</script>

<fieldset class="panel">
    <legend>Shot</legend>
    <label>
        Start from
        <select value={shot.id} data-testid="shot" onchange={(e) => onpick(shotOf(e.currentTarget.value))}>
            {#each shots as s (s.id)}
                <option value={s.id}>{s.name}</option>
            {/each}
        </select>
    </label>
    <p class="note">Sets every input to this stroke's text book; change any input from there.</p>
</fieldset>
