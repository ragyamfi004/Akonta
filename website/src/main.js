// The 3D at the top of the page. page.js loads this once everything else has arrived; until it is drawn, a still picture of it shows.
import { mountStory } from "./story.js";
import { scrollBeat } from "./beats.js";
const canvas = document.getElementById("hero3d");
const screen = new Image(); screen.src = canvas.dataset.screen; // a real picture of the app's Home, for the 3D phone
let failed = false;
mountStory(canvas, { screen, beat: scrollBeat(), onFail: () => { failed = true; } });
if (!failed) requestAnimationFrame(() => document.documentElement.classList.add("live")); // swap the still picture for the real thing
