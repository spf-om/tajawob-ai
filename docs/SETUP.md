# دليل الإعداد والتشغيل

## 1. إنشاء مشروع Firebase
1. أنشئ مشروع Firebase جديداً من حساب المؤسسة.
2. فعّل Authentication > Email/Password وأنشئ حساب المدير الأول.
3. أنشئ قاعدة Cloud Firestore في وضع الإنتاج.
4. أضف تطبيق Web وانسخ إعداداته إلى `public/firebase-config.js`.
5. اختر خطة Blaze إذا تطلب نشر Cloud Functions أو استخدام الخدمات المدفوعة ذلك؛ راجع التكاليف قبل التفعيل.

## 2. إعداد صلاحية المدير
أنشئ صلاحية المدير من بيئة موثوقة بعد الحصول على UID للحساب:
\`\`\`bash
cd functions
GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json node scripts/set-admin.js FIREBASE_AUTH_UID
\`\`\`
ثم سجّل الخروج والدخول مجدداً حتى يتم تحديث Custom Claims.


تستخدم لوحة الإدارة Firebase custom claim باسم `admin=true`. لا يكفي إخفاء زر الإدارة في الواجهة؛ التحقق يتم أيضاً داخل الخادم وقواعد Firestore.
بعد إعداد حساب المدير، عيّن الصلاحية من بيئة موثوقة باستخدام Firebase Admin SDK:
```js
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
initializeApp({ credential: applicationDefault() });
getAuth().setCustomUserClaims('FIREBASE_AUTH_UID', { admin: true });
```
نفّذ ذلك من بيئة إدارية موثوقة فقط، ولا تضع مفاتيح Service Account في المستودع. بعد التعيين، سجّل الخروج ثم الدخول مجدداً.

## 3. إعداد Claude
من جذر المشروع:
```bash
firebase functions:secrets:set CLAUDE_API_KEY
```
أدخل المفتاح في مطالبة الطرفية الآمنة، ولا ترسله في المحادثات أو تضعه في ملفات الواجهة. يمكن تعديل نموذج Claude من متغير البيئة `CLAUDE_MODEL` في إعدادات Functions عند الحاجة.

## 4. التثبيت والنشر
```bash
npm install
cd functions && npm install && cd ..
firebase login
firebase use --add
firebase deploy --only firestore:rules,functions,hosting
```
اختر مشروع Firebase الصحيح عند ربطه. لا تنشر قبل مراجعة إعدادات المشروع والمفاتيح والصلاحيات.

## 5. استيراد الردود
بعد النشر وتعيين صلاحية المدير:
- سجّل الدخول بحساب المدير.
- افتح «إدارة قاعدة الردود».
- اضغط «استيراد الردود الآن».
سيتم تحميل `public/data/responses.json` ورفع سجلاته إلى Firestore. الاستيراد يستبدل السجل الذي يحمل الرقم نفسه ولا يغير نصوص المصدر.

## 6. مصدر البيانات وحدود المزامنة
البيانات المضمنة في `public/data/responses.json` مستخرجة آلياً من `EMBEDDED_RESPONSES` داخل `spf-om/responses/index.html` عند بدء هذا المشروع. فحص المصدر الحالي وجد 110 سجلات، و17 قسماً، ومعرّفات غير متسلسلة (آخر معرّف 115). لم يتم إصلاح هذه الفجوات أو تحرير النصوص.
التغييرات التي يحفظها موقع الردود في localStorage على أجهزة المستخدمين ليست مصدراً مركزياً ولا تصل تلقائياً إلى هذا المشروع. عند اعتماد تحديث جديد، يجب إعادة استخراج البيانات من المستودع المصدر ومراجعة عدد السجلات ثم تحديث ملف JSON واستيراده.

## 7. ملاحظات تشغيلية
- Claude API key محفوظ كـ Secret في الخادم فقط.
- لا يرسل المساعد جواباً من Claude إذا لم يجد سجلات مرشحة؛ بل يوضح أن قاعدة المعرفة لا تحتوي ما يكفي.
- البحث الأولي عن السجلات يعتمد مطابقة كلمات عربية بسيطة؛ يمكن تحسين الاسترجاع لاحقاً بعد قياس الجودة.
- لا يحتوي المشروع حالياً على ربط تلقائي عبر GitHub Actions، ولا يدّعي وجود مزامنة تلقائية.
