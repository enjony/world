// Local metres, east and south of 118.100° E, 24.437° N. Markers sit on public-facing approaches.
// The API ships without the scene files. The pin follows dockOrigin in training-dock.ts.
export const waterSportsCenter = {
  x: 83.69332,
  z: -339.62314,
  name: "水上运动中心",
  en: "Water Sports Center",
};
export const stops = [
  { x: -745.8, z: -510, name: "大南校门", en: "Danan Gate" },
  { x: -541, z: -241, name: "芙蓉湖", en: "Furong Lake" },
  { x: -729, z: 37, name: "建南大会堂", en: "Jiannan Hall" },
  { x: -845, z: -612, name: "南普陀寺", en: "Nanputuo Temple" },
  { x: -1519, z: -113, name: "世茂双子塔", en: "Twin Towers" },
  { x: -276, z: 256, name: "白城沙滩", en: "Baicheng Beach" },
  { x: -721, z: -321, name: "颂恩楼", en: "Song’en Tower" },
  { x: -734.5, z: 94.7, name: "上弦场", en: "Shangxian Field" },
  { x: -1160.8, z: -308.2, name: "群贤校门", en: "Qunxian Gate" },
  { x: -986.5, z: -228.8, name: "群贤楼群", en: "Qunxian Complex" },
  { x: -283.3, z: 155, name: "白城校门", en: "Baicheng Gate" },
  { x: -974.7, z: -92.8, name: "演武场", en: "Yanwu Field" },
  { x: -493.5, z: -98.7, name: "三家村广场", en: "Sanjia Village" },
  { x: -102.5, z: -319.3, name: "情人谷", en: "Siyuan Valley" },
  { x: 488, z: 466, name: "艺术学院", en: "College of Arts" },
  { x: 245, z: 230, name: "法学院", en: "School of Law" },
  { x: -210, z: -114, name: "芙蓉隧道", en: "Furong Tunnel" },
  { x: 891, z: -226, name: "厦大学生公寓", en: "Student Apartments" },
  { x: 854, z: 449, name: "厦大海韵校区", en: "Haiyun Campus" },
  waterSportsCenter,
];
// Include the outermost modeled buildings and enough room to approach their eaves.
export const bounds = { west: -2250, east: 1650, north: -1120, south: 715 };
