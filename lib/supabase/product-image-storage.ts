import { createClient } from "@supabase/supabase-js";

const bucketName = "product-images";
const maxImageSizeBytes = 5 * 1024 * 1024;
const imageExtensions: Record<string, string> = {
  "image/avif": "avif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface UploadedProductImage {
  path: string;
  url: string;
}

export function getProductImageFiles(
  formData: FormData,
  fieldName: string,
  maxFiles: number,
): File[] {
  const values = formData.getAll(fieldName);
  const files = values.filter(
    (value): value is File => value instanceof File && value.size > 0,
  );

  if (values.some((value) => !(value instanceof File))) {
    throw new Error(`Le champ ${fieldName} contient un fichier invalide.`);
  }
  if (files.length > maxFiles) {
    throw new Error(`Vous pouvez téléverser au maximum ${maxFiles} image(s).`);
  }

  for (const file of files) {
    if (!Object.hasOwn(imageExtensions, file.type)) {
      throw new Error("Format d'image invalide. Utilisez JPEG, PNG, WebP ou AVIF.");
    }
    if (file.size > maxImageSizeBytes) {
      throw new Error("Chaque image doit peser au maximum 5 Mo.");
    }
  }

  return files;
}

export async function uploadProductImageFiles(
  files: File[],
  entity: "products" | "variants",
): Promise<UploadedProductImage[]> {
  if (files.length === 0) return [];

  const storage = createStorageClient();
  const uploadedImages: UploadedProductImage[] = [];

  try {
    for (const file of files) {
      if (!(await hasExpectedImageSignature(file))) {
        throw new Error("Le contenu d'une image ne correspond pas à son format déclaré.");
      }

      const extension = imageExtensions[file.type];
      const path = `${entity}/${crypto.randomUUID()}.${extension}`;
      const { data } = storage.storage.from(bucketName).getPublicUrl(path);
      uploadedImages.push({ path, url: data.publicUrl });
      const { error } = await storage.storage.from(bucketName).upload(path, file, {
        cacheControl: "31536000",
        contentType: file.type,
        upsert: false,
      });

      if (error) throw new Error(`Échec du téléversement : ${error.message}`);
    }
  } catch (error) {
    try {
      await removeProductImageFiles(uploadedImages);
    } catch (cleanupError) {
      throw new Error(
        `Le téléversement a échoué (${getErrorMessage(error)}) et les fichiers temporaires n'ont pas pu être supprimés (${getErrorMessage(cleanupError)}).`,
        { cause: error },
      );
    }
    throw error;
  }

  return uploadedImages;
}

export async function removeProductImageFiles(
  images: UploadedProductImage[],
): Promise<void> {
  if (images.length === 0) return;

  const { error } = await createStorageClient()
    .storage.from(bucketName)
    .remove(images.map((image) => image.path));

  if (error) {
    throw new Error(`Impossible de supprimer les fichiers téléversés : ${error.message}`);
  }
}

function createStorageClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !secretKey) {
    throw new Error(
      "Le téléversement nécessite SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) et SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY).",
    );
  }

  return createClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function hasExpectedImageSignature(file: File): Promise<boolean> {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...header.slice(start, end));

  switch (file.type) {
    case "image/jpeg":
      return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    case "image/png":
      return ascii(0, 8) === "\x89PNG\r\n\x1a\n";
    case "image/webp":
      return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
    case "image/avif":
      return ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12));
    default:
      return false;
  }
}
