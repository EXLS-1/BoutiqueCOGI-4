import { pathToFileURL } from "node:url";
import { runProvisioning } from "./batch-provisioner";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runProvisioning()
    .then(() => {
      console.log("✨ Processus de provisionnement global terminé avec succès.");
      process.exit(0);
    })
    .catch((error) => {
      const reason =
        error &&
        typeof error === "object" &&
        "why" in error &&
        typeof error.why === "string" &&
        error.why.trim()
          ? error.why
          : error instanceof Error
            ? error.message
            : String(error);
      if (error && typeof error === "object") {
        const details = error as {
          name?: unknown;
          code?: unknown;
          status?: unknown;
          statusCode?: unknown;
          errors?: Array<{ code?: unknown; longMessage?: unknown; message?: unknown }>;
        };
        const apiErrors = details.errors?.map(({ code, longMessage, message }) => ({
          code,
          message: longMessage ?? message,
        }));
        console.error("Détails:", JSON.stringify({
          name: details.name,
          code: details.code,
          status: details.status ?? details.statusCode,
          errors: apiErrors,
        }));
      }
      console.error(`❌ Erreur critique de provisionnement : ${reason}`);
      process.exitCode = 1;
    });
}
