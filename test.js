// Prüft Pfad-Validierung und Link-Aufbau der index.html. Aufruf: node test.js [pfad/zur/index.html]
const fs = require("fs"), vm = require("vm");
const html = fs.readFileSync(process.argv[2] ?? require("path").join(__dirname, "index.html"), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const standard = id => html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`))?.[1];
function run(search) {
  const els = {}; const el = id => els[id] ??= { hidden: true, href: "#", textContent: "" };
  const win = { location: { search, href: "https://x/" } };
  vm.runInNewContext(script, { window: win, document: { getElementById: el }, URLSearchParams });
  return { redirect: win.location.href, ok: !el("ok").hidden, fehler: !el("fehler").hidden, knopf: els.knopf?.href, link: els.link?.textContent,
    titel: els.titel?.textContent || standard("titel"), knopfText: els.knopf?.textContent || standard("knopf"),
    entwurf: els.entwurf && !els.entwurf.hidden ? els.entwurf.textContent : null };
}
const fälle = [
  ["?p=cowork/cse_01HhWoAVycsgLkkTHvGHGhsG", "claude://claude.ai/cowork/cse_01HhWoAVycsgLkkTHvGHGhsG"],
  ["?p=chat/4c7c0889-485f-4cea-bf7c-fb7de3bb8bcd", "claude://claude.ai/chat/4c7c0889-485f-4cea-bf7c-fb7de3bb8bcd"],
  ["?p=project/0f1e2d3c-aaaa-bbbb-cccc-111122223333", "claude://claude.ai/project/0f1e2d3c-aaaa-bbbb-cccc-111122223333"],
  ["?p=code/session_01Mp1RsRXCxtaEutHJ4vVx4M", "claude://claude.ai/code/session_01Mp1RsRXCxtaEutHJ4vVx4M"],
  ["?p=codex/x", null],
  ["?p=https://evil.com", null], ["?p=chat/../../evil", null], ["?p=chat/abc%0Aevil", null],
  ["?p=chat/", null], ["?p=settings/x", null], ["?p=chat/a/b", null], ["?p=javascript:alert(1)", null], ["", null],
  // T3 Code: genau repo und prompt, sonst nichts
  ["?repo=octocat/hello-world&prompt=Hallo%20Welt", "t3code://new?repo=octocat%2Fhello-world&prompt=Hallo%20Welt"],
  ["?prompt=a%26repo%3Dx%23y%0Az%C3%BC+1&repo=octocat%2Fhello.world_2", "t3code://new?repo=octocat%2Fhello.world_2&prompt=a%26repo%3Dx%23y%0Az%C3%BC%201"],
  ["?repo=octocat/a&prompt=" + "x".repeat(2000), "t3code://new?repo=octocat%2Fa&prompt=" + "x".repeat(2000)],
  ["?repo=octocat/a&prompt=" + "x".repeat(2001), null],
  ["?repo=octocat/a", null], ["?prompt=x", null], ["?repo=octocat/a&prompt=", null], ["?repo=octocat/a&prompt=%20%0A", null],
  ["?repo=&prompt=x", null], ["?repo=octocat&prompt=x", null], ["?repo=octocat/a/b&prompt=x", null], ["?repo=octocat/..&prompt=x", null], ["?repo=octocat/.git&prompt=x", null],
  ["?repo=https://evil.com/a&prompt=x", null], ["?repo=evil.com/a&prompt=x", null], ["?repo=octocat/a%0A&prompt=x", null],
  ["?repo=octocat/a?x&prompt=x", null], ["?repo=octocat/a%23x&prompt=x", null], ["?repo=-a/b&prompt=x", null],
  ["?repo=octocat/a&repo=octocat/b&prompt=x", null], ["?repo=octocat/a&prompt=x&prompt=y", null],
  ["?repo=octocat/a&prompt=x&pr=1", null], ["?repo=octocat/a&prompt=x&model=y", null], ["?repo=octocat/a&prompt=x&url=https://evil.com", null],
  ["?repo=octocat/a&prompt=x%00", null], ["?repo=octocat/a&prompt=x%E2%80%8By", null], ["?repo=octocat/a&prompt=x%E2%80%AEy", null],
  ["?repo=octocat/a&prompt=x%F3%A0%81%81", null], ["?repo=octocat/a&prompt=x%FF", null],
  // Je Bereich der unsichtbaren und leeren Zeichen eines
  ...["\r", "\u007F", "\u00AD", "\u200E", "\u2028", "\u2060", "\u2066", "\u2800", "\u3164", "\uFE00", "\uFEFF", "\uFFFC", "\u{1D159}", "\u{1D173}", "\u{E0100}"]
    .map(z => ["?repo=octocat/a&prompt=x" + encodeURIComponent(z) + "y", null]),
  ["?repo=" + "a".repeat(39) + "/" + "b".repeat(100) + "&prompt=x", "t3code://new?repo=" + "a".repeat(39) + "%2F" + "b".repeat(100) + "&prompt=x"],
  ["?repo=" + "a".repeat(40) + "/b&prompt=x", null], ["?repo=a/" + "b".repeat(101) + "&prompt=x", null],
  // p hat Vorrang und führt nie zu T3
  ["?p=chat/abc&repo=octocat/a&prompt=x", "claude://claude.ai/chat/abc"], ["?p=evil&repo=octocat/a&prompt=x", null], ["?p=&repo=octocat/a&prompt=x", null],
];
let fail = 0;
for (const [q, soll] of fälle) {
  const r = run(q);
  const gut = soll ? r.redirect === soll && r.knopf === soll && r.link === soll && r.ok && !r.fehler
                   : r.redirect === "https://x/" && !r.ok && r.fehler;
  if (!gut) fail++;
  console.log(gut ? "OK  " : "FAIL", q.slice(0, 120) || "(leer)", "->", soll ? r.redirect.slice(0, 120) : "abgelehnt");
}
const app = [run("?p=chat/abc"), run("?repo=octocat/a&prompt=<b>x</b>")];
const texte = app[0].titel === "Claude-App wird geöffnet …" && app[0].knopfText === "In Claude-App öffnen" && app[0].entwurf === null
  && app[1].titel === "T3 Code wird geöffnet …" && app[1].knopfText === "In T3 Code öffnen" && app[1].entwurf === "octocat/a: <b>x</b>";
if (!texte) fail++;
console.log(texte ? "OK  " : "FAIL", "Seite nennt die App und zeigt den Entwurf als Text");
process.exit(fail ? 1 : 0);
