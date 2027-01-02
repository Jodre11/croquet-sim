<!--
    The app: practice, or a game (golf croquet design §2), whichever it was left in.
-->
<script lang="ts">
    import App from "./App.svelte";
    import { keep, saved } from "./viewer/kept";
    import MatchPage from "./viewer/match/MatchPage.svelte";
    import { wake } from "./viewer/sounds.svelte";

    const MODES = { practice: true, game: true } as const;
    type Mode = keyof typeof MODES;
    const KEY = "croquet-sim.mode";

    let mode = $state<Mode>(saved(KEY, MODES, "practice"));
    function go(next: Mode): void {
        mode = next;
        keep(KEY, next);
        window.scrollTo(0, 0);
    }
</script>

<svelte:window onpointerup={wake} onkeydown={wake} />

{#if mode === "game"}
    <MatchPage onpractice={() => go("practice")} />
{:else}
    <App ongame={() => go("game")} />
{/if}
