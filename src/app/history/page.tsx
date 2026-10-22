import { HistoryGrid } from "@/components/HistoryGrid";

export const metadata = { title: "我的作品 · FlexForge 肌塑" };

export default function HistoryPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">我的作品</h1>
        <p className="mt-1 text-sm text-stone-500">
          未登录时作品保存在当前浏览器会话中；注册账号后可在其他设备上查看。
        </p>
      </div>
      <HistoryGrid />
    </div>
  );
}
