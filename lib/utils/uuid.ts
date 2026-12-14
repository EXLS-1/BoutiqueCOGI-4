// lib/utils/uuid.ts
import crypto from "node:crypto";

/**
 * Génère un UUID v7 conforme à la RFC 9562.
 * L'UUID v7 est basé sur le temps (millisecondes depuis l'époque) et comporte :
 * - 48 bits de timestamp
 * - 14 bits de clock-seq
 * - 48 bits de nœud (random)
 * - Version défini à 7 (0111) et variant RFC 4122 (10xx)
 */
export function generateUUIDv7(): string {
  // 1. Obtenir le temps actuel en millisecondes depuis l'époque
  const now = Date.now(); // nombre de millisecondes (max ~584 ans)

  // 2. Découper le timestamp en parties UUID
  const timeLow = now & 0xFFFFFFFF; // 32 bits inférieurs (bytes 0-3)
  const timeMid = (now >>> 32) & 0xFFFF; // 16 bits du milieu (bytes 4-5)
  // 12 bits supérieurs du timestamp + 4 bits version (bytes 6-7)
  const timeHiAndVersion = (now >>> 48) & 0x0fff;

  // 3. Générer des octets aléatoires pour clock_seq + node (8 octets = 16 bits + 48 bits)
  const randomBytes = crypto.randomBytes(8);

  // 4. Construire le buffer de 16 octets
  const buf = Buffer.alloc(16);

  // Time low (bytes 0-3)
  buf.writeUInt32BE(timeLow, 0);

  // Time mid (bytes 4-5)
  buf.writeUInt16BE(timeMid, 4);

  // Time hi and version (bytes 6-7) - définir la version à 7 (0111)
  buf.writeUInt16BE(timeHiAndVersion | 0x7000, 6);

  // Clock seq hi and reserved (byte 8) + clock seq low (byte 9)
  // Mettre le variant RFC 4122 à 10xx (bits de poids fort = 0x80)
  buf[8] = (randomBytes[0] & 0x3f) | 0x80;
  buf[9] = randomBytes[1];

  // Node (bytes 10-15) - les 6 octets restants
  buf.set(randomBytes.slice(2), 10);

  // Retourner sous format standard UUID (8-4-4-4-12)
  return [
    buf.slice(0, 4).toString("hex"),
    buf.slice(4, 6).toString("hex"),
    buf.slice(6, 8).toString("hex"),
    buf.slice(8, 10).toString("hex"),
    buf.slice(10, 16).toString("hex"),
  ].join("-");
}

/** Vérifie si une chaîne de caractères correspond au format d'un UUID valide.
 * Utilisé pour éviter les erreurs de typage PostgreSQL lors des requêtes Prisma.
 *
 * @param str - La chaîne à valider.
 * @returns `true` si le format est valide, `false` sinon.
 */
export const isValidUuid = (str: string): boolean => {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
};

/** Vérifie si une chaîne de caractères correspond à un UUID v7 valide.
 * En plus du format, vérifie que la version est bien 7.
 *
 * @param str - La chaîne à valider.
 * @returns `true` si c'est un UUID v7 valide, `false` sinon.
 */
export const isValidUuidV7 = (str: string): boolean => {
  if (!isValidUuid(str)) return false;
  // La version se trouve dans les 4 premiers bits de la troisième groupe (après le second '-')
  // Format: xxxxxxxx-xxxx-Vxxx-xxxx-xxxxxxxxxxxx
  // Le troisième groupe commence après le deuxième '-'; ses 4 premiers bits sont la version
  const versionNibble = parseInt(str.split("-")[2].charAt(0), 16);
  return versionNibble === 7;
};