import type { Kind, wing } from "./survey";

// Ridge endpoints measured on rectified maximum-zoom plan sheets.
// Each sheet has a local metre origin and pixels/metre. Store the observations
// here so that a height correction also moves the footprint and the collider.
type Line = [number, number, number, number];
type Section = [number, number, number];
const north: Section = [380, -640, 2],
  south: Section = [-1200, -320, 1.8],
  academic: Section = [-320, -650, 2],
  sports: Section = [310, -140, 2];

export function districts(add: typeof wing) {
  function run(
    sheet: Section,
    id: string,
    name: string,
    kind: Kind,
    d: number,
    h: number,
    rise: number,
    levels: number,
    lines: Line[],
  ) {
    const [ox, oz, ppm] = sheet;
    lines.forEach(([u, v, a, b], i) => {
      const x = ox + (u + a) / (2 * ppm) - h - rise;
      const z = oz + (v + b) / (2 * ppm) + h + rise;
      const width = Math.hypot(a - u, b - v) / ppm;
      // Rectification was measured at the eave, not the ridge. Keep the
      // observed roof in place when varying the number of storeys.
      const floors = id === "faculty-high" && i >= 2 ? 11 : levels;
      const height = (h * floors) / levels;
      const offset =
        h -
        height +
        (kind === "faculty" ? 2.92 : kind === "dorm" ? 2.37 : kind === "teaching" ? 1.55 : 0);
      add(
        id + "-" + (i + 1),
        name,
        kind,
        x + offset,
        z - offset,
        width,
        d,
        height,
        rise,
        floors,
        Math.atan2(v - b, a - u),
      );
    });
  }
  // Southern apartments vary from 8 to 14 storeys. Roof breaks follow
  // individual stairwell stacks rather than a single continuous bar.
  run(south, "faculty-low", "教师公寓", "faculty", 12.5, 29.4, 3.7, 9, [
    [176, 133, 173, 198],
    [233, 130, 229, 238],
    [300, 196, 297, 310],
  ]);
  run(south, "faculty-high", "教师公寓", "faculty", 17.5, 45.3, 3.8, 14, [
    [459, 194, 442, 315],
    [546, 180, 521, 340],
    [386, 419, 358, 541],
    [482, 437, 451, 557],
  ]);
  run(south, "arcade-shops", "教师公寓临街配楼", "market", 9, 6.8, 0, 2, [[275, 618, 416, 642]]);
  run(south, "nursery", "幼儿园", "nursery", 17, 11.45, 0, 3, [
    [501, 416, 485, 561],
    [570, 439, 558, 543],
    [488, 558, 559, 567],
  ]);
  run(south, "nanan", "南安园区", "dorm", 12, 20.2, 3.15, 6, [
    [789, 318, 828, 395],
    [846, 286, 870, 371],
    [834, 420, 877, 507],
    [877, 387, 920, 471],
    [906, 556, 951, 643],
    [936, 511, 970, 592],
    [983, 607, 1021, 693],
  ]);
  run(south, "nanguang-a", "南光园区", "dorm", 11.6, 18.9, 3.06, 6, [
    [918, 293, 975, 388],
    [947, 245, 1009, 346],
    [1008, 250, 1073, 350],
    [1042, 399, 1085, 475],
    [1093, 376, 1153, 478],
    [1126, 345, 1188, 446],
  ]);
  run(south, "nanguang-b", "南光园区", "dorm", 11.8, 18.6, 3.02, 6, [
    [1303, 583, 1347, 656],
    [1327, 537, 1373, 612],
    [1374, 515, 1418, 593],
    [1359, 687, 1404, 763],
    [1405, 681, 1449, 757],
    [1450, 655, 1505, 753],
    [1510, 668, 1554, 739],
  ]);
  run(south, "south-dining", "南区食堂、超市", "dining", 44.9, 15.4, 2.42, 4, [
    [1222, 517, 1304, 517],
  ]);
  run(south, "south-hall", "南区食堂、超市", "market", 13, 9.6, 0, 3, [[1196, 509, 1189, 554]]);
  run(south, "park", "南区林间小屋", "kiosk", 7.6, 4, 1.4, 1, [
    [801, 538, 819, 534],
    [1220, 377, 1230, 383],
  ]);
  // Lake-facing teaching groups.
  run(academic, "public", "公共教学楼1号楼", "teaching", 17, 18, 3.95, 5, [
    [135, 819, 241, 1024],
    [236, 799, 272, 934],
  ]);
  run(academic, "public-link", "公共教学楼1号楼", "academic", 16, 14, 0, 4, [[209, 988, 294, 962]]);
  run(academic, "biochem", "生化大楼", "research", 14.8, 26.7, 0, 7, [
    [649, 166, 644, 302],
    [788, 223, 722, 340],
    [845, 312, 761, 365],
    [879, 416, 784, 421],
  ]);
  run(academic, "biochem-tower", "生化大楼主楼", "research", 14, 32.6, 0, 9, [
    [675, 222, 667, 297],
  ]);
  run(academic, "biochem-lab", "生化楼附楼", "utility", 9, 7.3, 0, 2, [
    [875, 223, 963, 163],
    [902, 278, 960, 233],
  ]);
  run(academic, "technology", "理工大楼", "academic", 15.7, 18.3, 2.9, 5, [
    [715, 570, 807, 663],
    [803, 537, 897, 585],
    [900, 599, 814, 674],
  ]);
  run(academic, "technology-glass", "理工大楼", "research", 14, 21.3, 0, 6, [
    [780, 528, 733, 593],
    [743, 635, 799, 690],
  ]);
  run(academic, "economics", "经管大楼", "academic", 14.6, 18.9, 3.4, 5, [
    [1026, 706, 948, 795],
    [1103, 733, 1038, 852],
  ]);
  run(academic, "economics-link", "经管大楼", "research", 11.4, 14.6, 0, 4, [
    [1012, 675, 1105, 721],
  ]);
  run(academic, "economics-south", "经管大楼", "research", 13.8, 14, 0, 4, [[947, 810, 1000, 854]]);
  run(academic, "humanities", "人文大楼", "academic", 16.6, 18, 3.3, 5, [
    [1186, 742, 1185, 896],
    [1239, 757, 1236, 854],
    [1309, 753, 1316, 892],
  ]);
  run(academic, "humanities-link", "人文大楼", "research", 10, 12.4, 0, 3, [
    [1181, 786, 1323, 788],
  ]);
  run(academic, "central-dining", "中区食堂", "hall", 28, 13.96, 3.4, 4, [[1346, 736, 1395, 703]]);
  run(north, "central-dining-b", "中区食堂", "market", 10, 10, 3.1, 3, [[55, 631, 91, 697]]);
  run(north, "central-store", "中区超市", "market", 10, 4.1, 2.1, 1, [
    [66, 459, 74, 486],
    [129, 690, 151, 727],
  ]);
  run(north, "fengting", "丰庭园区", "dorm", 11.5, 18.95, 3.4, 6, [
    [109, 310, 151, 390],
    [151, 260, 193, 340],
    [204, 210, 246, 287],
    [295, 318, 339, 391],
    [367, 273, 397, 360],
    [105, 555, 149, 638],
    [139, 512, 185, 593],
    [184, 460, 231, 541],
    [245, 463, 267, 504],
    [285, 418, 330, 496],
    [347, 414, 392, 495],
    [413, 380, 436, 463],
  ]);
  run(north, "activity", "学生活动中心", "arts", 15.7, 14.9, 0, 4, [
    [447, 270, 479, 339],
    [458, 275, 536, 310],
    [522, 322, 475, 411],
  ]);
  run(north, "ruogu", "若谷园区", "dorm", 11.2, 18.8, 3.35, 6, [
    [1049, 203, 1094, 271],
    [1097, 278, 1142, 345],
    [1088, 150, 1133, 218],
    [1147, 237, 1201, 312],
  ]);
  run(north, "ruogu-cottage", "若谷园区配楼", "kiosk", 9, 5.9, 2.3, 2, [[1016, 511, 1030, 498]]);
  run(north, "furong", "芙蓉园区", "dorm", 11.2, 19.65, 3.05, 6, [
    [1056, 538, 1050, 605],
    [1053, 610, 1050, 680],
    [1104, 578, 1104, 671],
    [1159, 593, 1156, 685],
    [1216, 592, 1213, 685],
    [1268, 589, 1265, 679],
  ]);
  run(north, "lingyun", "凌云园区", "tower", 17.3, 50.9, 5.7, 16, [
    [1420, 578, 1421, 635],
    [1508, 663, 1508, 716],
    [1532, 781, 1532, 838],
  ]);
  run(north, "yingxue", "映雪园区", "dorm", 11.85, 19.4, 3.27, 6, [
    [1133, 740, 1130, 856],
    [1190, 750, 1187, 844],
    [1247, 736, 1244, 855],
  ]);
  run(north, "duxing", "笃行园区", "dorm", 11.85, 19.4, 3.27, 6, [
    [1306, 736, 1302, 855],
    [1358, 766, 1355, 842],
  ]);
  run(north, "nangying", "囊萤园区", "dorm", 11.8, 19.4, 3.27, 6, [
    [1126, 912, 1123, 1030],
    [1176, 931, 1172, 1021],
    [1232, 918, 1229, 1035],
  ]);
  run(north, "boxue", "博学园区", "dorm", 11.4, 19.4, 3.27, 6, [
    [1293, 912, 1291, 1028],
    [1342, 926, 1340, 1015],
    [1401, 911, 1398, 1026],
    [1482, 942, 1478, 1031],
  ]);
  run(north, "qinye", "勤业园区", "dorm", 11.5, 19.4, 3.27, 6, [
    [1122, 1078, 1119, 1124],
    [1174, 1079, 1172, 1122],
    [1230, 1078, 1227, 1121],
    [1291, 1078, 1289, 1117],
    [1436, 1064, 1433, 1107],
    [1487, 1064, 1484, 1104],
  ]);
  add("north-dining-1", "北区食堂", "hall", 873, -194, 86, 38, 16.7, 4.7, 4, -Math.PI * 0.75);
  run(north, "north-dining-rear", "北区食堂", "market", 10.8, 10.8, 0, 3, [
    [1019, 764, 1084, 766],
    [1081, 771, 1078, 856],
  ]);
  run(north, "north-store", "北区超市", "market", 22, 12.4, 4.1, 3, [[1048, 950, 1048, 1046]]);
  run(north, "hotel", "校区宾馆", "hotel", 22.2, 19.67, 3.7, 5, [
    [1018, 1076, 1016, 1173],
    [915, 1105, 992, 1103],
  ]);
  run(sports, "gym", "风雨球馆", "gym", 51.6, 13.6, 5.87, 3, [[735, 138, 731, 310]]);
  run(sports, "swimming", "游泳馆", "pool", 12.8, 7.4, 2.2, 2, [[796, 139, 946, 133]]);
  add("music", "水上音乐广场", "arts", -217, -534, 38.6, 19.2, 2.1, 12.8, 1, 0.46);
  add("golf", "高尔夫球练习场", "stadium", 33, -658, 84, 11.2, 6.95, 0.85, 2, -1.21);
}
