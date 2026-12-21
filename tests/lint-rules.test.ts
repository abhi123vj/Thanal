import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

async function violations(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .map((m) => m.ruleId)
    .filter((rule) => rule?.startsWith("no-restricted-"));
}

const from = (module: string) => `import * as x from "${module}";\nvoid x;\n`;

describe("import boundaries", { timeout: 30_000 }, () => {
  it.each([
    ["src/lib/a.ts", "firebase/app"],
    ["src/server/a.ts", "@google-cloud/storage"],
    ["src/server/db/a.ts", "@aws-sdk/client-s3"],
    ["src/app/page.tsx", "@vercel/analytics"],
    ["src/app/page.tsx", "@/server/db/pool"],
    ["src/server/sync/a.ts", "../db/pool"],
    ["src/server/sync/a.ts", "@/components/ui/button"],
    ["src/server/sync/a.ts", "@/lib/local"],
    ["src/server/sync/a.ts", "@/features/episodes/data/store"],
    ["src/components/a.tsx", "@/server/db"],
    ["src/features/episodes/components/a.tsx", "@/server/db"],
    ["src/features/episodes/components/a.tsx", "@/lib/local"],
    ["src/features/episodes/data/a.ts", "../components/card"],
    ["src/features/episodes/domain/a.ts", "@/lib/local"],
    ["src/features/episodes/domain/a.ts", "../data/store"],
    ["src/features/episodes/domain/a.ts", "react"],
  ])("%s may not import %s", async (file, module) => {
    expect(await violations(file, from(module))).toEqual([
      "no-restricted-imports",
    ]);
  });

  it.each([
    ["src/server/sync/a.ts", "@/server/db"],
    ["src/server/sync/a.ts", "@/features/episodes/domain/schema"],
    ["src/server/auth/a.ts", "../db/pool"],
    ["src/app/api/health/ready/route.ts", "@/server/db/pool"],
    ["src/features/episodes/components/a.tsx", "../data/store"],
    ["src/features/episodes/data/a.ts", "@/lib/local"],
    ["src/features/episodes/domain/a.ts", "@/lib/dates"],
    ["src/features/episodes/domain/a.ts", "zod"],
  ])("%s may import %s", async (file, module) => {
    expect(await violations(file, from(module))).toEqual([]);
  });

  it("bans NEXT_PUBLIC_ variables and Server Actions", async () => {
    const code = `"use server";\nexport const a = process.env.NEXT_PUBLIC_A;\n`;
    expect(await violations("src/app/a.ts", code)).toHaveLength(2);
  });
});
