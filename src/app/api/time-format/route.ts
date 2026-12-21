import { CLOCK_COOKIE, isClock } from "@/lib/i18n/clock";
import { keepChoice } from "@/lib/i18n/keep-choice";

export const dynamic = "force-dynamic";

export const PUT = (request: Request) => keepChoice(request, CLOCK_COOKIE, isClock);
