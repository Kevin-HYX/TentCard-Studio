import { COPY } from "@/config/copy";

// 仅将项目主动生成的提示交给界面，外部异常按操作上下文翻译。
export class UserError extends Error {}

export function userMessage(error: unknown, fallback: string = COPY.app.operationFailed) {
  return error instanceof UserError ? error.message : fallback;
}
