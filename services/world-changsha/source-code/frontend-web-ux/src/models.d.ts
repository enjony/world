declare module "virtual:changsha-models" {
  type Key =
    | "pavilion"
    | "building_d"
    | "building_k"
    | "building_skyscraper_a"
    | "building_skyscraper_c"
    | "streets"
    | "west"
    | `blocks_${0 | 1 | 2 | 3 | 4 | 5 | 6}`;
  const files: Record<Key, [string, number][]>;
  export default files;
}
