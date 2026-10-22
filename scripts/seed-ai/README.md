# 用 Grok Imagine 重新生成示例图

1. 以 `AI_PROVIDER=xai` 启动应用（例如 `PORT=3001 npm start`），并在环境变量中提供 `XAI_API_KEY` / `XAI_BASE_URL`。
2. `cd scripts/seed-ai && python3 bases.py` —— 用文生图生成 6 位虚构的成年人（base1..6.jpg）。
3. `python3 run.py`（可加输出名只重跑某几张）—— 通过应用的 `/api/jobs` 为每个风格 / 展示生成 after 图。
4. 人工检查结果（服装是否保持、有无不当内容），不满意的单独重跑。
5. `node to-webp.mjs` 压缩为 600×800 webp 写入 `public/seed/`。

所有人物均为虚构，不得使用真实人物、名人或未成年人的照片。
