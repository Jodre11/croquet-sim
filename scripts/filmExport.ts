/**
 * The model's play of one of Gugan's filmed strokes (scripts/filmPlay.ts) as JSON on stdout, from 20 ms before the face's
 * first contact to 40 ms after it, or the times given in ms. Run with
 * `npx --no-install tsx scripts/filmExport.ts <preset> [from] [to]`.
 */
import { filmPlay } from "./filmPlay";

declare const process: { readonly argv: readonly string[]; readonly stdout: { write(text: string): void } };

const [name, from, to] = process.argv.slice(2);
if (name === undefined) throw new Error("usage: filmExport.ts <preset> [from] [to]");
process.stdout.write(`${JSON.stringify(filmPlay(name, Number(from ?? -20), Number(to ?? 40)))}\n`);
