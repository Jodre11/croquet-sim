<!--
    A game of golf croquet on one device, handed round (golf croquet design): its set-up, or the match being played.
-->
<script lang="ts">
    import MatchPlay from "./MatchPlay.svelte";
    import NewMatch from "./NewMatch.svelte";
    import { keepMatch, savedMatch, type Match } from "./match";
    import { keepPlayers, savedPlayers, withPlayer, withoutPlayer, type Player } from "./players";

    interface Props {
        /** Back to practice: a match is kept as it stands. */
        onpractice: () => void;
    }
    let { onpractice }: Props = $props();

    let match = $state.raw(savedMatch());
    function change(next: Match | null): void {
        match = next;
        keepMatch(next);
    }
    let players = $state.raw(savedPlayers());
    function changePlayers(next: readonly Player[]): void {
        players = next;
        keepPlayers(next);
    }
    const save = (player: Player): void => changePlayers(withPlayer(players, player));
    /** A match set up, or ended. */
    function open(next: Match | null): void {
        change(next);
        window.scrollTo(0, 0);
    }
</script>

<main>
    {#if match === null}
        <NewMatch
            onstart={open}
            {onpractice}
            {players}
            onkeep={save}
            onforget={(name) => changePlayers(withoutPlayer(players, name))}
        />
    {:else}
        <MatchPlay {match} {players} onkeep={save} onmatch={change} {onpractice} onend={() => open(null)} />
    {/if}
</main>
