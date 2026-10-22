import { HistoryGrid } from "@/components/HistoryGrid";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = { title: "我的作品 · FlexForge 肌塑" };

export default async function HistoryPage() {
  const user = await getCurrentUser();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">我的作品</h1>
        <p className="mt-1 text-sm text-stone-500">
          {user?.email
            ? `已登录为 ${user.email}，作品保存在你的账号中，在任何设备登录都能查看。`
            : "未登录时作品保存在当前浏览器会话中；注册账号后可在其他设备上查看。"}
        </p>
      </div>
      <HistoryGrid />
    </div>
  );
}
