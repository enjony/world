declare module "virtual:suzhou-models" {
  const files: Record<
    "riverside" | "teaware" | "chinese_screen_panels" | "chinese_tea_table" | "chinese_stool",
    [string, number][]
  >;
  export default files;
}

declare module "virtual:suzhou-survey-*" {
  const index: [cells: number[], resource: [string, number]][];
  export default index;
}
