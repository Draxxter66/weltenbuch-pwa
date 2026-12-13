// Liest das Signaturzertifikat einer APK und gibt seinen SHA-256-Fingerabdruck.
//
// WICHTIG: `META-INF/CERT.RSA` ist eine PKCS#7-Struktur. Ihre Bytes ändern
// sich mit JEDEM anderen Dateiinhalt, weil sie die Signatur über die Digests
// enthält. Android entscheidet beim Update aber nicht über diese Bytes,
// sondern über das ZERTIFIKAT darin – also über den öffentlichen Schlüssel.
//
// Dieses Werkzeug holt deshalb das X.509-Zertifikat aus der PKCS#7-Struktur
// und hasht dessen DER-Kodierung. Genau dieser Wert bleibt bei gleichem
// Schlüssel gleich, auch wenn sich die App ändert.
//
// Als Modul:  certificateOf(apkPuffer) → { der, sha256 }
// Als Aufruf:  node dev/zertifikat.js <apk>

const fs = require('fs');
const crypto = require('crypto');

/** Ein DER-Element lesen: Typ, Länge und Anfang der Nutzdaten. */
function der(b, p) {
  const tag = b[p];
  let len = b[p + 1];
  let start = p + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    len = 0;
    for (let i = 0; i < n; i += 1) len = len * 256 + b[p + 2 + i];
    start = p + 2 + n;
  }
  return { tag, len, start, ende: start + len, gesamt: start + len - p };
}

/**
 * Das erste X.509-Zertifikat aus einer PKCS#7-SignedData holen.
 *
 * Aufbau laut RFC 2315:
 *   ContentInfo      SEQUENCE { contentType OID, content [0] EXPLICIT }
 *   SignedData       SEQUENCE { version, digestAlgorithms SET,
 *                               contentInfo SEQUENCE, certificates [0], … }
 *
 * Wichtig: Nach dem äußeren SEQUENCE kommt ZUERST die OID – nicht der
 * Kontext. Wer das überspringt, landet in der OID und findet nichts.
 */
function certificateFromPkcs7(buf) {
  const aussen = der(buf, 0);
  if (aussen.tag !== 0x30) throw new Error('kein PKCS#7');

  // Kinder des ContentInfo: OID überspringen, dann [0] nehmen
  let p = aussen.start;
  const oid = der(buf, p);
  if (oid.tag !== 0x06) throw new Error('keine ContentInfo-OID');
  p = oid.ende;

  const kontext = der(buf, p);
  if (kontext.tag !== 0xa0) throw new Error('kein SignedData-Kontext');
  const signedData = der(buf, kontext.start);
  if (signedData.tag !== 0x30) throw new Error('kein SignedData');

  // Durch die Felder von SignedData gehen und certificates [0] suchen.
  // Das erste [0] ist der Zertifikatsbehälter.
  let q = signedData.start;
  const ende = signedData.ende;
  while (q < ende) {
    const feld = der(buf, q);
    if (feld.tag === 0xa0) {
      const erstes = der(buf, feld.start);
      if (erstes.tag === 0x30) {
        // Die DER-Kodierung des Zertifikats selbst – ohne den [0]-Kopf
        return buf.slice(feld.start, erstes.ende);
      }
    }
    if (feld.gesamt <= 0) break;
    q = feld.ende;
  }
  throw new Error('kein Zertifikat in der PKCS#7-Struktur');
}

/** Einträge einer ZIP-Datei lesen (nur die Namen und Rohdaten). */
function zipLesen(puffer) {
  let eocd = -1;
  for (let i = puffer.length - 22; i >= 0; i -= 1) {
    if (puffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Kein ZIP-Ende gefunden');
  const anzahl = puffer.readUInt16LE(eocd + 10);
  let p = puffer.readUInt32LE(eocd + 16);
  const eintraege = [];
  for (let n = 0; n < anzahl; n += 1) {
    if (puffer.readUInt32LE(p) !== 0x02014b50) break;
    const nameLen = puffer.readUInt16LE(p + 28);
    const extraLen = puffer.readUInt16LE(p + 30);
    const kommLen = puffer.readUInt16LE(p + 32);
    const gepackt = puffer.readUInt32LE(p + 20);
    const versatz = puffer.readUInt32LE(p + 42);
    const methode = puffer.readUInt16LE(p + 10);
    const name = puffer.slice(p + 46, p + 46 + nameLen).toString('utf8');
    eintraege.push({ name, gepackt, versatz, methode });
    p += 46 + nameLen + extraLen + kommLen;
  }
  return eintraege;
}

function zipInhalt(puffer, eintrag) {
  const off = eintrag.versatz;
  const nameLen = puffer.readUInt16LE(off + 26);
  const extraLen = puffer.readUInt16LE(off + 28);
  const start = off + 30 + nameLen + extraLen;
  const roh = puffer.slice(start, start + eintrag.gepackt);
  return eintrag.methode === 8 ? require('zlib').inflateRawSync(roh) : roh;
}

/** Zertifikat und Fingerabdruck einer APK. */
function certificateOf(apk) {
  const eintraege = zipLesen(apk);
  const zert = eintraege.find((e) => /^META-INF\/.*\.(RSA|DSA|EC)$/i.test(e.name));
  if (!zert) throw new Error('kein Signaturzertifikat in der APK');
  const pkcs7 = zipInhalt(apk, zert);
  const derBytes = certificateFromPkcs7(pkcs7);
  return {
    name: zert.name,
    der: derBytes,
    sha256: crypto.createHash('sha256').update(derBytes).digest('hex'),
    dateiSha256: crypto.createHash('sha256').update(pkcs7).digest('hex'),
  };
}

module.exports = { certificateOf, certificateFromPkcs7, zipLesen, zipInhalt };

if (require.main === module) {
  const args = process.argv.slice(2);
  const nurHash = args.includes('--nur-hash');
  const datei = args.find((a) => !a.startsWith('--'));
  if (!datei) {
    console.error('Aufruf: node dev/zertifikat.js [--nur-hash] <apk>');
    process.exit(1);
  }
  try {
    const r = certificateOf(fs.readFileSync(datei));
    if (nurHash) {
      // Genau eine Zeile – so liest sie der Workflow und die Prüfung ein.
      process.stdout.write(`${r.sha256}\n`);
    } else {
      console.log(`Zertifikat:        ${r.name}`);
      console.log(`  Zertifikat-SHA256: ${r.sha256}`);
      console.log(`  Datei-SHA256:      ${r.dateiSha256}  (ändert sich mit jedem Inhalt)`);
    }
  } catch (e) {
    console.error('Abbruch:', e.message);
    process.exit(1);
  }
}
