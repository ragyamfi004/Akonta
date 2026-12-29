// The words of the Privacy and Terms pages. The app and the website both show these, so they can never say different things.
// If Akontaa starts keeping or sending anything new, change this file in the same release.
import { HOST, OPEN, PHONES, TESTERS } from "./place.js";
export const CONTACT = "ragyamfi003@gmail.com";
export const TERMS_DATE = "2026-12-28"; // saved with each new account, so it is clear which terms were agreed to
const UPDATED = "28 December 2026";
const mail = `<a href="mailto:${CONTACT}">${CONTACT}</a>`;

// `accounts`: true in the version that has sign-in and an online copy
export const privacyText = ({ accounts = OPEN } = {}) => `
  ${accounts ? `<p><b>In short: your book is kept on this phone and under your Akontaa account.</b> Only someone signed in to your account can open it.</p>
  <h2>What your account keeps online</h2>
  <ul><li>Your customers, sales, payments, stock, shop settings and change history are copied to Akontaa's database in London (kept by a company called Supabase), so you can get them back if this phone is lost.</li>
    <li>Your name, ${PHONES ? "the phone number or email address you sign in with, your shop's phone number," : "email address, phone number,"} shop name and area. Your ${PHONES ? "number or email" : "email"} and password sign you in. Your password is stored scrambled, so nobody can read it.</li>
    ${PHONES ? `<li>If you use a phone number, a company in Ghana called Arkesel gets that number and the code we text to it, only to deliver the message.</li>` : ""}<li>The date of the terms you agreed to.</li>
    <li>No other shop can open your book. The person who runs Akontaa's database could, and does so only to fix a problem you report.</li>
    <li>Your PIN and the photos of your stock are never sent.</li>
    <li>Your account is kept until you delete it. Settings → Account → Delete account removes all of it from the database at once, and from our backups within 30 days.</li>
    <li><b>Backups of the database.</b> Every night a copy is locked with a password and kept for 30 days by GitHub, a company outside Ghana, in case the database is ever damaged. GitHub can't open it.</li></ul>`
  : `<p><b>In short: your records stay on your phone.</b> The app has no account and keeps no online copy. Nobody at Akontaa can see your customers, sales or payments.</p>`}
  <h2>Who runs Akontaa</h2>
  <p>Robert Adjei Gyamfi, in Accra, Ghana. For any question about your information, write to ${mail}.</p>
  <h2>What the app keeps</h2>
  <ul><li>Customers: name, phone number, area, note and reminder language.</li><li>Sales, payment plans and payments.</li><li>Stock items and their photos.</li><li>Your settings, your PIN (only as a scrambled code, never the PIN itself) and the change history.</li></ul>
  <h2>Where your records go</h2>
  <ul><li><b>Nowhere, ${accounts ? "apart from your account" : "unless you send them"}.</b> Everything else is stored inside your phone's browser.</li>
    <li><b>Reminders</b> open WhatsApp with the message ready. You choose to press send, and WhatsApp's own privacy rules apply from there.</li>
    <li><b>Backups</b> are files you save or share. With a backup password, only someone who knows it can open them. Without one, anyone who has the file can read your book.</li>
    <li><b>Report a problem</b> opens your email app with your message and your phone's app details. No customer records are added.</li></ul>
  <h2>Other companies your phone contacts</h2>
  <p>Like every website, these see your phone's internet address when it connects to them. Your phone sends none of them your records.</p>
  <ul><li><b>${HOST}</b> stores ${HOST === "GitHub" ? "the website and the app, and sends them" : "this version of the app, and sends it"} to your phone.</li>
    <li><b>Find online</b> (stock photos) sends only the item's name to the Wikimedia Commons picture search, or to Openverse if that one is busy.</li></ul>
  <h2>Cookies</h2>
  <p>Akontaa uses no cookies, no adverts and no visitor tracking. The app saves only what it needs to work: your book${accounts ? ", your sign-in" : ""} and the page you were on.</p>
  <h2>Your customers' information</h2>
  <p>You are looking after other people's details. Ask before you save a customer's number, use it only for their account with you, show them what you hold if they ask, and delete customers you no longer deal with.</p>
  <h2>Your rights</h2>
  <p>Under Ghana's Data Protection Act, 2012 (Act 843) you can ask what is held about you, have it corrected, object to its use, or have it deleted. Write to ${mail}. You can also complain to the Data Protection Commission of Ghana. If you are a customer of a shop that uses Akontaa, ask the shop first, because the shop keeps your record.</p>
  <h2>Deleting</h2>
  <p>Settings → Data → Delete everything removes every record from the phone${accounts ? ". To remove the online copy too, use Delete account" : ""}. Uninstalling Akontaa or clearing the browser's data can remove them too, so save a backup first.</p>
  <h2>Keeping it safe</h2>
  <p>Turn on the PIN lock in Settings. The PIN keeps other people out of the app, but it doesn't encrypt the phone's storage, so also keep the phone itself locked.</p>
  <p class="hint">Last updated ${UPDATED}.</p>`;

export const termsText = ({ accounts = OPEN, testing = TESTERS } = {}) => `
  <p><b>In short: Akontaa is a free record book and calculator, still being tested. You stay in charge of your prices, your customers and your backups.</b> By using Akontaa you agree to these terms.</p>
  <h2>Who you are dealing with</h2>
  <p>Akontaa is run by Robert Adjei Gyamfi, in Accra, Ghana. Write to ${mail}.</p>
  <h2>What Akontaa does</h2>
  <ul><li>It records what your customers buy, owe and pay, and prepares reminders for you to send.</li>
    <li>It works out prices, payment plans and likely sales from what you type. These are estimates, not financial, tax or legal advice. Check them before you act on them.</li>
    <li>It never lends, holds or moves money. Every sale and debt is between you and your customer.</li></ul>
  <h2>What we ask of you</h2>
  <ul><li>Be 18 or older, and have the right to run the shop's records.</li>
    <li>Keep to the law when you sell on credit, and when you keep and use your customers' details.</li>
    <li>Send reminders only to people who owe you, politely, and never to shame or threaten anyone.</li>
    <li>Keep your phone${accounts ? ", password" : ""} and PIN safe, and save a backup often.</li>
    <li>Don't use Akontaa to break the law, and don't try to open another shop's book.</li></ul>
  ${accounts ? `<h2>Your account</h2>
  <p>${testing ? "This is the testers' version. Use a made-up shop and made-up customers. " : ""}You can delete your account at any time in Settings → Account. An account that breaks these terms may be closed; you will be told by email${PHONES ? " or text message" : ""} first, unless waiting would put other people at risk.</p>` : ""}
  <h2>Price and refunds</h2>
  <p>Akontaa is free, so there is nothing to refund. If a paid extra comes later, its price and refund rules will be shown before you pay, and you will never be charged without agreeing first.</p>
  <h2>Your records are yours</h2>
  <p>You own what you put in Akontaa. It is never sold.</p>
  <h2>If something goes wrong</h2>
  <p>Akontaa is being tested and may have faults or be unavailable at times. As far as Ghana's law allows, we are not responsible for lost sales, lost records or decisions made from its estimates. Nothing here takes away rights the law gives you.</p>
  <h2>Changes and the law</h2>
  <p>If these terms change in a way that matters, the app will say so before the change applies. The law of Ghana applies to them.</p>
  <p class="hint">Last updated ${UPDATED}.</p>`;
