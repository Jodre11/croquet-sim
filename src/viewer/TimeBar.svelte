<!--
    The time bar: steps the detail's side-on picture through the stroke by hand. The shot is played in its own view
    (Struck).
-->
<script lang="ts">
    interface Props {
        t: number;
        start: number;
        end: number;
        disabled: boolean;
        onseek: (t: number) => void;
    }
    let { t, start, end, disabled, onseek }: Props = $props();
</script>

<label class="panel row time-bar">
    Step through the stroke
    <input
        type="range"
        min={start}
        max={end}
        step="0.0001"
        value={t}
        {disabled}
        oninput={(e) => onseek(Number(e.currentTarget.value))}
    />
    <span class="time" data-testid="time">{(t * 1000).toFixed(1)} ms</span>
</label>
