import { mount } from "svelte";
import Root from "./Root.svelte";
import "./viewer/app.css";

const target = document.getElementById("app");
if (!target) {
    throw new Error("Missing #app element");
}

export default mount(Root, { target });
