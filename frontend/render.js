/* Builds the four faces and the project cubes from content.js */
const C = CONTENT;
const ICONS = {
  down: '<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>',
  out: '<path d="M8 16 18 6M9 6h9v9"/>',
  code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  save: '<circle cx="10" cy="8" r="4"/><path d="M3 20c0-4 3-6 7-6 1.5 0 3 .3 4 1m4-2v7m-3.5-3.5h7"/>',
};
const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const ext = 'target="_blank" rel="noopener noreferrer"';
const cutOut = (cls) => `<img class="${cls}" src="${C.portrait}" alt="Portrait of ${C.name.join(" ")}">`;

function projectHTML(p, i) {
  const picture = p.image
    ? `<img class="shot" src="${p.image}" alt="Screenshot of ${p.title}">`
    : `<div class="shot cover" aria-hidden="true">${p.stack.map((s) => `<span>${s}</span>`).join("")}</div>`;
  const github = p.github
    ? `<a class="btn btn--primary" href="${p.github}" ${ext} aria-label="${p.title} on GitHub">${icon("code")}GitHub</a>` : "";
  const demo = p.demo
    ? `<a class="btn" href="${p.demo}" ${ext} aria-label="${p.title} live demo">${icon("out")}Live demo</a>` : "";
  return `${picture}<div class="project__text"><p class="project__count">Project ${i + 1} of ${C.projects.length}</p>
    <h2>${p.title}</h2><p>${p.text}</p><p class="project__stack">${p.stack.join(", ")}</p>
    <div class="actions">${github}${demo}
      <a class="btn" href="#contact" aria-label="Contact me about ${p.title}">${icon("mail")}Contact me</a></div></div>`;
}
const dotsHTML = C.projects.map((p, i) =>
  `<button class="dot" data-go="${i}" aria-label="Project ${i + 1} of ${C.projects.length}, ${p.title}"></button>`).join("");

document.getElementById("home").innerHTML = `<div class="card home">
  <div class="home__photo"><img class="home__backdrop" src="${C.backdrop}" alt="">
    ${cutOut("home__portrait")}</div>
  <h1>${C.name[0]} <span class="accent">${C.name[1]}</span></h1>
  <div class="home__left"><p class="home__role">${C.role}</p><p>${C.lead}</p></div>
  <div class="home__right">
    <a class="btn btn--primary" href="#projects">View projects</a>
    <a class="btn" href="${C.resume}" download>${icon("down")}Download resume</a>
    <a class="btn" href="#contact">Contact me</a></div></div>`;

document.getElementById("projects").innerHTML = `
  <div class="card project" id="project" aria-live="polite">${projectHTML(C.projects[0], 0)}</div>
  <div class="strip"><h2>Projects</h2><ul>${C.projects.map((p, i) =>
    `<li class="card project">${projectHTML(p, i)}</li>`).join("")}</ul><div class="dots">${dotsHTML}</div></div>`;
document.getElementById("dots").innerHTML = dotsHTML;

document.getElementById("skills").innerHTML = `<div class="card skills"><div class="tiles"><h2>Skills</h2>${
  Object.entries(C.skills).map(([g, items]) => `<div class="tile tile--${g.toLowerCase()}"><h3>${g}</h3>
    <p><strong>${items[0]}</strong>${items.slice(1).join(", ")}</p></div>`).join("")}
  <div class="tile tile--edu"><h3>Education</h3><p>${C.education}</p></div></div></div>`;

const vcard = "data:text/vcard;charset=utf-8," + encodeURIComponent(
  ["BEGIN:VCARD", "VERSION:3.0", `N:${C.name[1]};${C.name[0]};;;`, `FN:${C.name.join(" ")}`, `TITLE:${C.role}`,
    `EMAIL:${C.email}`, `URL:${C.github}`, "END:VCARD"].join("\r\n"));

document.getElementById("contact").innerHTML = `<div class="card contact">
  <div class="pop"><img class="pop__city" src="${C.backdrop}" alt="">
    <div class="pop__person">${cutOut("")}</div>
    <div class="pop__text"><p class="pop__name">${C.name[0]}<br><span class="accent">${C.name[1]}</span></p>
      <p>${C.role}<br>${C.location}</p></div></div>
  <div class="contact__side"><h2>Let's <span class="accent">connect</span></h2><p>${C.email}</p>
    <div class="actions"><a class="btn btn--primary" href="mailto:${C.email}">${icon("mail")}Write an email</a>
      <a class="btn" href="${vcard}" download="${C.name.join("_")}.vcf">${icon("save")}Save contact</a>
      <a class="btn" href="${C.github}" ${ext}>${icon("out")}GitHub</a>
      <a class="btn" href="${C.linkedin}" ${ext}>${icon("out")}LinkedIn</a>
      <a class="btn" href="${C.resume}" download>${icon("down")}Download resume</a></div></div></div>`;

/* The left and right walls of a cube carry the stack of its project */
const sideHTML = (p) => `<div class="cover">${p.stack.map((s) => `<span>${s}</span>`).join("")}</div>`;
document.querySelectorAll("#cube > .side").forEach((el) => { el.innerHTML = sideHTML(C.projects[0]); });

/* One extra cube per project, complete with all the faces the main cube has, so that the main
   cube can take any of their places without a visible change. */
const copyFace = (id) => {
  const copy = document.querySelector(`#${id} > .card`).cloneNode(true);
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  return copy.outerHTML;
};
const otherFaces = `<div class="pcube__face pcube__face--top">${copyFace("home")}</div>
  <div class="pcube__face pcube__face--bottom">${copyFace("skills")}</div>
  <div class="pcube__face pcube__face--back">${copyFace("contact")}</div>`;
document.getElementById("scene").insertAdjacentHTML("afterbegin", C.projects.map((p, i) => `
  <div class="pcube" data-project="${i}">
    <div class="pcube__body" aria-hidden="true" inert>${otherFaces}
      <div class="side side--right">${sideHTML(p)}</div><div class="side side--left">${sideHTML(p)}</div>
      <div class="pcube__face pcube__face--front"><div class="card project">${projectHTML(p, i)}</div></div></div>
    <button class="pcube__hit" aria-label="Show project ${p.title}"></button>
  </div>`).join(""));
