const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

async function main() {
  const uid = process.argv[2];
  if (!uid) throw new Error("Usage: node scripts/set-admin.js FIREBASE_AUTH_UID");
  initializeApp({ credential: applicationDefault() });
  await getAuth().setCustomUserClaims(uid, { admin: true });
  process.stdout.write("Admin claim enabled for UID: " + uid + "\n");
}
main().catch((error) => { console.error(error.message); process.exit(1); });
