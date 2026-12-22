import type { Place } from "./album-lens";

export const places: Place[] = ["lake", "beach", "gate"];

export const subject = {
  lake: {
    title: "芙蓉湖",
    noun: "黑天鹅",
    hint: "拍下两只天鹅，或等近处这只低头点水。",
    lose: "把近处的天鹅放进框里，等它低头或让另一只也入镜。",
  },
  beach: {
    title: "白城沙滩",
    noun: "纸风筝",
    hint: "让风筝贴着海飞，也可以放线，追着它抬高镜头。",
    lose: "拖动画面，收进风筝的顶尖和两只翅膀。",
  },
  gate: {
    title: "大南校门",
    noun: "毕业照",
    hint: "拍一张毕业照，或喊声阿禾，抓拍她挥手的瞬间。",
    lose: "让帽子、衣领和举起来的手都留在框里。",
  },
} as const;

// Three little screen prints occupy the spaces that will hold the player's photos.
function scene(place: Place) {
  if (place === "lake")
    return `<path fill="#aacfc1" d="M0 46Q24 35 50 46T116 45L160 39V80H0"/>
 <path fill="#376966" d="M106 45V17h4l7-6 6 6h4v28m-26 0H41V33h12V26l8-4 10 5v6h30"/>
 <path fill="#b65231" d="m99 19 18-9 18 9m-91 9 17-7 18 7"/>
 <path stroke="#fae9bb" stroke-width="2" d="M112 20v20m5-20v20m5-20v20M51 39h33"/>
 <path fill="#193d43" d="M36 59q-3-10 2-14t11 0l-2 3q-11-5-5 8 13-6 28-3-6 17-31 11zM91 53q0-11-8-8l-2-2q12-6 15 8l18-2q-7 13-23 7"/>
 <path stroke="#f9eccc" stroke-width="1.4" d="M16 71h47m-7-4h27m3-5h39m-10 7h20"/>`;
  if (place === "beach")
    return `<path fill="#469195" d="M0 46h160v34H0z"/><path fill="#1c566b" d="M0 63Q41 50 93 67t90-9v31H0"/>
 <path fill="#ffe4ad" d="M0 54q20 12 82 26H0"/><path fill="#fff4d3" d="M29 52h16V30zm20 0h10L48 37z"/>
 <g transform="rotate(-16 99 24)"><path fill="#df5734" d="M75 23 99 5l26 18-26 26z"/><path fill="#176172" d="m75 23 24-18v18h26L99 49V23z"/>
 <path stroke="#a84b2f" fill="none" stroke-width="2" d="M99 46q1 14-21 16t-24 8"/></g>`;
  return `<path fill="#70a592" d="M0 35Q14 22 35 47T73 46Q105 35 139 42L160 31V80H0"/>
 <path fill="#fff2ce" fill-rule="evenodd" d="M24 72V35h25V21h62v14h25v37H24Zm39 0V50a17 17 0 1 1 34 0v22zm-31 0V54a8 8 0 1 1 16 0v18zm80 0V54a8 8 0 1 1 16 0v18z"/>
 <path fill="#ae4a30" d="m14 35 9-5h26l5 5m52 0 7-5h24l9 5M38 22q26-8 28-11h28q8 7 28 11"/>
 <path fill="#155263" d="M0 69h160v11H0zm54-44h52v5H54z"/><path fill="#e3b35c" d="m65 68-11 12h52L95 68z"/>`;
}
export function vignette(place: Place) {
  return `<svg class="vignette" viewBox="0 0 160 80" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <path fill="${place === "beach" ? "#f4bf76" : "#d0e8d7"}" d="M0 0h160v80H0z"/>
    <circle fill="${place === "beach" ? "#ffefb0" : "#f2b467"}" cx="33" cy="23" r="13"/>
    <path fill="none" stroke="#fff8da" stroke-width="2.5" stroke-linecap="round" d="M132 12h18m-27 5h20M5 31h18"/>
    ${scene(place)}</svg>`;
}
