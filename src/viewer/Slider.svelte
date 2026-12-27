<!-- One input's slider: its name, its value as shown, and a tick at its usual value. -->
<script lang="ts">
    interface Props {
        name: string;
        value: number;
        least: number;
        most: number;
        /** Its usual value, ticked; absent: none. */
        usual?: number;
        shown: (value: number) => string;
        onmove: (value: number) => void;
    }
    let { name, value, least, most, usual, shown, onmove }: Props = $props();
    const id = $props.id();
</script>

<label class="input">
    <span>{name}: <strong>{shown(value)}</strong></span>
    <input
        type="range"
        min={least}
        max={most}
        step="any"
        {value}
        aria-valuetext={shown(value)}
        disabled={most <= least}
        list={usual === undefined ? undefined : id}
        oninput={(e) => onmove(Math.min(most, Math.max(least, Number(e.currentTarget.value))))}
    />
    {#if usual !== undefined}
        <datalist {id}><option value={usual}></option></datalist>
    {/if}
</label>
