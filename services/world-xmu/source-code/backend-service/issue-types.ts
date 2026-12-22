// Shared by the form, the board and the API. Public reports contain no
// profile, coordinates, page URL, contact, storage key or device metadata.
export const categories = {
  scene: "场景还原",
  controls: "操作体验",
  performance: "运行性能",
  idea: "功能建议",
  other: "其他",
} as const;
export const statuses = {
  open: "待处理",
  progress: "处理中",
  resolved: "已解决",
} as const;
export type Category = keyof typeof categories;
export type Status = keyof typeof statuses;
export const messageLimit = 600;
export const sceneLimit = 48;
export type Report = { category: Category; message: string; scene: string };
export type Issue = Report & { id: number; status: Status; createdAt: number; updatedAt: number };
export type IssuePage = {
  items: Issue[];
  counts: Record<Status, number>;
  nextCursor: number | null;
};

export function reportError({ message, scene, category }: Report) {
  if (!Object.hasOwn(categories, category)) return "请选择反馈类型";
  if (message.length < 2 || !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(message))
    return "请描述你遇到的问题，至少填写两个字";
  if (message.length > messageLimit) return "内容请控制在 600 字以内";
  if (scene.length > sceneLimit || /[\r\n]/.test(scene)) return "请取消附上地点后重试";
  for (const text of [message, scene]) {
    if (/[\p{Cc}\p{Bidi_Control}]/u.test(text.replace(/[\n\t]/g, "")))
      return "请去掉不可见的控制字符";
    if (/(?:^|\D)1[3-9]\d{9}(?!\d)|[^\s@]+@[^\s@]+\.[^\s@]+/u.test(text))
      return "反馈会公开显示，请移除手机号码或邮箱";
  }
}
