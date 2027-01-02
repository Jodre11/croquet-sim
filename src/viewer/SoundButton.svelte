<!--
    Turns the sound on and off, kept on this device (knock sounds design §4).
-->
<script lang="ts">
    import { soundOn, turnSound } from "./sounds.svelte";
</script>

<button type="button" data-testid="sound" onclick={() => turnSound(!soundOn())}>
    {soundOn() ? "Turn sound off" : "Turn sound on"}
</button>

<style>
    button {
        min-height: 44px;
        padding: 2px 16px;
        border-radius: 999px;
        font-size: 1rem;
    }
</style>
