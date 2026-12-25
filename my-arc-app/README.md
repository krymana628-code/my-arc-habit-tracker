# MY ARC

تطبيق ويب قابل للتثبيت لمتابعة عادات رحلة الـ90 يوم. التطبيق يشتغل أوفلاين على نفس الجهاز، والمزامنة بين الموبايل واللاب تستخدم Firebase Authentication وCloud Firestore.

## تجهيز المزامنة

1. أنشئ Firebase project وسجّل فيه Web app.
2. فعّل **Authentication → Sign-in method → Email/Password**.
3. أنشئ Cloud Firestore database.
4. انسخ إعدادات Web app إلى `firebase-config.js` بدل القيم التجريبية. إعدادات الويب عامة؛ لا تضع هنا Service Account أو private key.
5. انشر قواعد `firestore.rules` في Firebase Console. القواعد تسمح لكل حساب بقراءة وتعديل مستنده هو فقط.
6. بعد نشر التطبيق على GitHub Pages، أضف نطاق `USERNAME.github.io` إلى **Authentication → Settings → Authorized domains**.
7. افتح التطبيق على الجهازين وسجّل الدخول بنفس البريد وكلمة المرور.

المزامنة تحتاج اتصال إنترنت. عند انقطاعه، التغييرات تفضل محفوظة محليًا وتترفع بعد رجوع الاتصال. لنقل بياناتك القديمة: افتح نسخة `MY ARC.html` الموجودة على جهازك، اضغط **نسخة احتياطية**، ثم في التطبيق المنشور افتح لوحة **المزامنة** واختر **استعادة نسخة قديمة** قبل تسجيل الدخول لأول مرة.

## تثبيت التطبيق

- Android: افتح رابط GitHub Pages في Chrome ثم اختر **Install app** أو **Add to Home screen**.
- iPhone: افتح الرابط في Safari، ثم **Share → Add to Home Screen**.
- Laptop: افتح الرابط في Chrome أو Edge ثم استخدم زر التثبيت بجانب شريط العنوان، أو خيار **Install app** من القائمة.

## GitHub Pages

ملف `.github/workflows/pages.yml` ينشر محتويات `my-arc-app` تلقائيًا بعد كل تحديث على فرع `main`. أول مرة، افتح **Settings → Pages** واختر **GitHub Actions** كمصدر للنشر. GitHub Pages ينشر الواجهة فقط؛ بيانات العادات تظل في Firestore تحت حساب المستخدم، محمية بالقواعد الموجودة في `firestore.rules`.
