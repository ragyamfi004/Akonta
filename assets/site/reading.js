// Fills the website's Privacy and Terms pages with the same words the app shows.
import { privacyText, termsText } from "../../app/js/legal.js";
const el = document.getElementById("words");
el.innerHTML = el.dataset.page === "terms" ? termsText() : privacyText();
