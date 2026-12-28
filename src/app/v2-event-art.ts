import "../styles/event-art.css";

// The chain survives save/load and replay. Titles and individual choice ids can change.
const campusScenes = new Map([
  ["before-grad-school", "autumn"],
  ["winter-vacation", "winter"],
  ["phd-decision", "spring"],
  ["summer-vacation", "summer"],
]);

const eventObjects = new Map([
  ["teachers-day", "letter"],
  ["midterm-message", "letter"],
  ["year-summary", "quill"],
  ["internship-invite", "briefcase"],
  ["mentor-assign", "book"],
  ["scholarship", "quill"],
  ["random-1", "book"],         // 毕设辅导
  ["random-2", "quill"],        // 审稿任务
  ["random-4", "flask"],        // 导师项目
  ["random-6", "idea"],         // 组会汇报
  ["random-8", "briefcase"],    // 导师经费
  ["random-9", "book"],         // 不断学习
  ["random-12", "quill"],       // 署名风波
  ["random-14", "flask"],       // 指导同门实验
]);

export function getEventOpeningArt(chainId: string): string {
  const season = campusScenes.get(chainId);
  if (season) return ` data-event-campus="${season}"`;
  const object = eventObjects.get(chainId);
  return object ? ` data-event-object="${object}"` : "";
}
