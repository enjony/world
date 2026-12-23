import type { Source } from "./resources";
import part0 from "./assets/landmark-library.bin?url&chunks";
import part1 from "./assets/landmark-main-1.bin?url&chunks";
import part2 from "./assets/landmark-main-4.bin?url&chunks";
import part3 from "./assets/landmark-public.bin?url&chunks";
import part4 from "./assets/landmark-music.bin?url&chunks";
import part5 from "./assets/landmark-technology.bin?url&chunks";
import part6 from "./assets/landmark-humanities.bin?url&chunks";
import part7 from "./assets/landmark-economics.bin?url&chunks";
import part8 from "./assets/landmark-biochem.bin?url&chunks";
import part9 from "./assets/landmark-activity.bin?url&chunks";
import part10 from "./assets/landmark-gym.bin?url&chunks";
import part11 from "./assets/landmark-north-dining.bin?url&chunks";
import part12 from "./assets/landmark-lingyun.bin?url&chunks";
import part13 from "./assets/landmark-fengting.bin?url&chunks";
import part14 from "./assets/landmark-ruogu.bin?url&chunks";

export const sources: Record<string, Source> = {
  library: part0,
  "main-1": part1,
  "main-4": part2,
  public: part3,
  music: part4,
  technology: part5,
  humanities: part6,
  economics: part7,
  biochem: part8,
  activity: part9,
  gym: part10,
  "north-dining": part11,
  lingyun: part12,
  fengting: part13,
  ruogu: part14,
};
