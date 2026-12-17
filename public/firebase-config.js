// أدخل إعدادات تطبيق الويب من Firebase Console > Project settings > Your apps.
// هذه القيم عامة بطبيعتها، لكن صلاحيات Firestore وCloud Functions يجب أن تبقى محمية.
export const firebaseConfig = {
  apiKey: "REPLACE_WITH_FIREBASE_API_KEY",
  authDomain: "REPLACE_WITH_PROJECT_ID.firebaseapp.com",
  projectId: "REPLACE_WITH_PROJECT_ID",
  appId: "REPLACE_WITH_FIREBASE_APP_ID"
};
