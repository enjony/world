// Shared by the form, the board and the API. Credit is explicitly entered by the player.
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
export const nameLimit = 32;
export const imageLimit = 6;
export const imageEdge = 2048;
export const imageBytes = 768 * 1024;
export type Report = { category: Category; message: string; scene: string; name?: string };
export type Issue = Report & {
  name: string;
  imageCount: number;
  id: number;
  status: Status;
  createdAt: number;
  updatedAt: number;
};
export type IssuePage = {
  items: Issue[];
  counts: Record<Status, number>;
  nextCursor: number | null;
};

const contact = /(?:^|\D)1[3-9]\d{9}(?!\d)|[^\s@]+@[^\s@]+\.[^\s@]+/u;
export function nameError(name: string) {
  if (!name) return;
  if (
    name.length > nameLimit ||
    !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(name) ||
    /[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(name)
  )
    return "请填写 32 字以内的名字或昵称，也可以留空";
  if (contact.test(name)) return "署名将公开，请勿使用手机号或邮箱";
}

export function reportError({ message, scene, category, name = "" }: Report) {
  if (!Object.hasOwn(categories, category)) return "请选择反馈类型";
  if (message.length < 2 || !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(message))
    return "请描述你遇到的问题，至少填写两个字";
  if (message.length > messageLimit) return "内容请控制在 600 字以内";
  if (scene.length > sceneLimit || /[\r\n]/.test(scene)) return "请取消附上地点后重试";
  for (const text of [message, scene]) {
    if (/[\p{Cc}\p{Bidi_Control}]/u.test(text.replace(/[\n\t]/g, "")))
      return "请去掉不可见的控制字符";
    if (contact.test(text)) return "反馈会公开显示，请移除手机号码或邮箱";
  }
  return nameError(name);
}
