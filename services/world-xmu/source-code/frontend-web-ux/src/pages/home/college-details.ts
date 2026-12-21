import type { Campus } from "./campus";
import { coastalColleges } from "./college-coast";
import { architectureCourts } from "./college-courtyard";
import { economicsColleges } from "./college-economics";
import { haiyunColleges } from "./college-haiyun";
import { jiagengColleges } from "./college-jiageng";
import { jiannanColleges } from "./college-jiannan";
import { nanguangColleges } from "./college-nanguang";
import { westColleges } from "./college-west";

// Applied after the existing lots, before the shared spatial instancing pass.
export function buildCollegeDetails(c: Campus) {
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  architectureCourts(c);
  coastalColleges(c);
  jiannanColleges(c);
  jiagengColleges(c);
  haiyunColleges(c);
  economicsColleges(c);
  nanguangColleges(c);
  westColleges(c);
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.rooftop = rooftop;
}
