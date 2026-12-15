import { Link } from "react-router";
import { Page } from "../components/layout";
import { buttonClass } from "../components/ui";
import { useI18n } from "../i18n";

export function NotFound() {
  const { t } = useI18n();
  return (
    <Page>
      <div className="mx-auto max-w-md px-4 py-32 text-center">
        <p className="text-sm font-semibold text-brand">404</p>
        <h1 className="mt-2 text-2xl font-bold">{t("notFound.title")}</h1>
        <Link to="/" className={`${buttonClass("secondary")} mt-8`}>
          {t("notFound.back")}
        </Link>
      </div>
    </Page>
  );
}
