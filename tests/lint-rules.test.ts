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
    ["src/server/a.ts", "firebase/app"],
    ["src/server/a.ts", "@google-cloud/storage"],
    ["src/server/a.ts", "firebase-admin/app"],
    ["src/app/page.tsx", "@vercel/analytics"],
    ["src/app/page.tsx", "firebase/firestore"],
    ["src/app/page.tsx", "@/lib/firebase/firestore"],
    ["src/server/a.ts", "@/components/ui/button"],
    ["src/server/a.ts", "@/features/episodes/data/store"],
    ["src/components/a.tsx", "@/server/env"],
    ["src/features/episodes/components/a.tsx", "@/server/env"],
    ["src/features/episodes/components/a.tsx", "@/lib/firebase/app"],
    ["src/features/episodes/components/a.tsx", "firebase/firestore"],
    ["src/features/episodes/data/a.ts", "../components/card"],
    ["src/features/episodes/domain/a.ts", "firebase/firestore"],
    ["src/features/episodes/domain/a.ts", "../data/store"],
    ["src/features/episodes/domain/a.ts", "react"],
  ])("%s may not import %s", async (file, module) => {
    expect(await violations(file, from(module))).toEqual([
      "no-restricted-imports",
    ]);
  });

  it.each([
    ["src/server/a.ts", "@/features/episodes/domain/schema"],
    ["src/lib/firebase/a.ts", "firebase/app"],
    ["src/features/episodes/components/a.tsx", "../data/store"],
    ["src/features/episodes/data/a.ts", "@/lib/firebase/firestore"],
    ["src/features/episodes/data/a.ts", "firebase/firestore"],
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
