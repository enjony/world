import type { CourseId } from "./trial-courses";

// Four small, original screen prints for the course tickets. The view box
// works as a short landscape banner and as a cropped mobile illustration.
const paper = "#ffedbd",
  shadow = "#102e41";
const row = (n: number, dx: number, shape: string) =>
  Array.from({ length: n }, (_, i) => `<g transform="translate(${i * dx} 0)">${shape}</g>`).join(
    "",
  );
const roof = `<path d="M-7 13Q8 11 10 0H56Q59 10 73 13L63 17H3Z" fill="#ef8052"/>
<path d="M3 16h60v22H3Z" fill="${paper}"/>
<path fill="#205160" d="M8 21h6v17H8zm11 0h6v17h-6zm11 0h6v17h-6zm11 0h6v17h-6zm11 0h6v17h-6z"/>`;
const tree = `<path fill="${shadow}" d="M-2 0l2-20-13 2q5-8 13-4-6-6-11-5 7-6 13 3 3-10 13-11-8 6-9 11 9-6 15 1-8-1-14 3 10-1 11 9-6-6-14-7L2 0Z"/>`;
const scenes: Record<CourseId, string> = {
  track: `<g transform="translate(54 43)">${row(3, 64, roof)}</g>
 <g transform="translate(116 25)">${roof}<path fill="${paper}" d="M2 17h62v40H2Z"/><path fill="#1b5666" d="M10 55V33a6 6 0 0 1 12 0v22zm17 0V31a6 6 0 0 1 12 0v24zm17 0V33a6 6 0 0 1 12 0v22z"/><path fill="#e77950" d="M-2 21h70v3H-2z"/></g>
 <path d="M18 81h265l26 13H-7Z" fill="#28525b"/><path fill="#c85740" d="M0 93H300V130H0Z"/>
 <path fill="none" stroke="${paper}" stroke-width="1.25" d="M235 94Q92 97 67 126M208 94Q61 97 15 126M254 94Q139 99 124 126M269 94Q195 101 179 126M277 94Q247 102 239 126"/>
 <path d="M257 104l5-57 29 11-27 8-4 38Z" fill="${paper}"/><path fill="#f07d46" d="M264 49l24 9-25 5Z"/>`,
  drive: `<g transform="translate(20 85)">${row(8, 38, tree)}</g>
 <path fill="#166369" d="M0 82h300v48H0Z"/><path fill="${shadow}" d="M120 75h60l99 49H15z"/>
 <g transform="translate(150 40)"><path fill="${paper}" d="M-85 0H85v47h-12V17H47v30H35V17H-35v30h-12V17H-73v30H-85Z"/>
 <path fill="#f0794d" d="M-95 2L-80-7H80L95 2ZM-47-7l11-11h72L47-7Z"/>
 <path stroke="#b44b32" stroke-width="4" stroke-dasharray="5 5" d="M-18 8h36"/></g>
 <path fill="#ffe496" d="M149 88h2l1 9h-4zm-3 15h7l3 22h-15z"/>
 <g transform="translate(186 86)"><path fill="#ee6044" d="M0 25V11l9-4L14 0h26l9 11 6 5v9H0Z"/><path fill="#482f3d" d="M12 12L17 3h21l6 9z"/><path stroke="${paper}" stroke-width="3" d="M3 18h12m25 0h12"/><path stroke="${shadow}" stroke-width="4" d="M0 24h55"/></g>`,
  tunnel: `<path fill="#db7250" d="M23 101V78a127 61 0 0 1 254 0v23z"/>
 <path fill="${paper}" d="M47 106V84a103 59 0 0 1 206 0v22z"/>
 <path fill="${shadow}" d="M54 110V84a96 53 0 0 1 192 0v26z"/>
 <path fill="#1c6773" d="M61 100V84a89 44 0 0 1 178 0v16L150 85Z"/>
 <path fill="#173344" d="M0 105l150-27 150 27v22H0Z"/>
 <path stroke="#ffd166" fill="none" stroke-width="2" d="M32 121l113-39M268 121L155 82"/>
 <path stroke="${paper}" fill="none" stroke-width="3.5" d="M134 47h32m-27 12h22m-17 8h12m-8 7h4"/>
 <path fill="#f59a50" d="M63 86l32-31-5 26 27-20-7 22-47 16Zm174 0-32-31 5 26-27-20 7 22 47 16Z"/>`,
  flight: `<path fill="#0a8897" d="M0 66h300v65H0Z"/>
 <path stroke="#6ed1c9" stroke-width="2.6" d="M5 85h46m64-12h49m45 13h80M132 106h76M17 114h44M200 119h105"/>
 <path fill="${shadow}" d="M0 62C118 62 150 83 301 71V76C150 90 120 69 0 68ZM45 64h6v25h-6zm61 6h5v27h-5zm69 5h5v22h-5zm83 0h5v14h-5z"/>
 <g transform="translate(99 72) rotate(-22)" stroke-width="4" fill="none" stroke="${paper}"><ellipse rx="33" ry="41"/><ellipse rx="29" ry="37" stroke="#45e2c5" stroke-dasharray="34 17"/></g>
 <path fill="#ffcb4e" d="M116 66l115-48-52 51-9-25z"/><path fill="${paper}" d="M116 66l99-14-32 21-17-14z"/>
 <path fill="${shadow}" d="M115 66l55-13 11 19-15-12Z"/><path stroke="#afe3dc" stroke-width="1.5" d="M153 64l87 1m-61-15 76-10"/>`,
};
export function illustration(id: CourseId) {
  return `<svg viewBox="0 0 300 120" class="trialArt" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
  <path fill="#50b7bd" d="M0 0h300v120H0z"/><circle cx="72" cy="39" r="25" fill="#ffdb78"/>
  <path fill="#96dbcb" d="M0 68V42L20 31l33 13 21-6 45 22L208 27l38 22 33-17 21 12V80Z"/>
  <path fill="#217a7b" d="M0 95V55l18-9 33 11 44 5 49-14 26-9 44 13 35-8 33 8 18-6v49Z"/>
  ${scenes[id]}</svg>`;
}
