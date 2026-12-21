import { keepChoice } from "@/lib/i18n/keep-choice";
import { isLocale, LANGUAGE_COOKIE } from "@/lib/i18n/language";

export const dynamic = "force-dynamic";

export const PUT = (request: Request) => keepChoice(request, LANGUAGE_COOKIE, isLocale);
