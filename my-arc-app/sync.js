import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, doc, onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const config = window.MY_ARC_FIREBASE_CONFIG || {};
const panel = document.getElementById("syncPanel");
const form = document.getElementById("syncForm");
const emailInput = document.getElementById("syncEmail");
const passwordInput = document.getElementById("syncPassword");
const status = document.getElementById("syncStatus");
const message = document.getElementById("syncMessage");
const account = document.getElementById("syncAccount");
const accountLabel = document.getElementById("syncAccountLabel");
const loginButton = document.getElementById("syncLogin");
const registerButton = document.getElementById("syncRegister");
const signoutButton = document.getElementById("syncSignout");
const ownerKey = "my-arc-sync-owner-v1";

const configured = Boolean(
  config.apiKey && config.appId && config.projectId &&
  !String(config.apiKey).startsWith("PASTE_") &&
  !String(config.appId).startsWith("PASTE_") &&
  !String(config.projectId).startsWith("YOUR_")
);

let auth = null;
let db = null;
let user = null;
let stopWatching = null;
let firstSnapshotHandled = false;
let pushTimer = null;
let writeInProgress = false;
let pushAgain = false;

function setMessage(text, kind = "") {
  message.textContent = text;
  message.className = `sync-message ${kind}`.trim();
}

function setStatus(text) {
  status.textContent = text;
}

function explainError(error) {
  const code = error?.code || "";
  if (code.includes("email-already-in-use")) return "الإيميل ده عليه حساب بالفعل. جرّب تسجيل الدخول.";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) return "الإيميل أو كلمة المرور مش مظبوطين.";
  if (code.includes("weak-password")) return "اختار كلمة مرور 8 حروف أو أكتر.";
  if (code.includes("invalid-email")) return "اكتب بريد إلكتروني صحيح.";
  if (code.includes("operation-not-allowed")) return "فعّل Email/Password في Firebase Authentication الأول.";
  if (code.includes("unauthorized-domain")) return "ضيف نطاق التطبيق في Firebase Authentication → Settings → Authorized domains.";
  if (code.includes("permission-denied")) return "راجع قواعد Firestore الموجودة في ملف firestore.rules.";
  if (code.includes("network-request-failed")) return "مفيش اتصال ثابت بالإنترنت؛ بياناتك المحلية لسه محفوظة.";
  return "المزامنة ماكملتش. راجع إعدادات Firebase واتصال الإنترنت.";
}

function stateRef(uid) {
  return doc(db, "myArcUsers", uid);
}

async function writeCurrentState() {
  if (!user || !firstSnapshotHandled) return;
  if (writeInProgress) {
    pushAgain = true;
    return;
  }
  writeInProgress = true;
  try {
    const state = window.myArcApp.getStore();
    if (!Number(state.updatedAt)) state.updatedAt = Date.now();
    await setDoc(stateRef(user.uid), { state, updatedAt: state.updatedAt });
    setStatus("متصل • اتزامنت بياناتك");
    setMessage("أي علامة جديدة هتظهر على الجهاز التاني لما يكون متصل بالإنترنت.", "good");
  } catch (error) {
    setStatus("المزامنة متوقفة");
    setMessage(explainError(error), "error");
  } finally {
    writeInProgress = false;
    if (pushAgain) {
      pushAgain = false;
      schedulePush(150);
    }
  }
}

function schedulePush(delay = 450) {
  if (!user || !firstSnapshotHandled) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(writeCurrentState, delay);
}

function startWatching(nextUser) {
  stopWatching?.();
  user = nextUser;
  firstSnapshotHandled = false;
  setStatus("بعمل مزامنة…");
  setMessage("بجيب آخر نسخة محفوظة على حسابك.");

  stopWatching = onSnapshot(stateRef(user.uid), snapshot => {
    const localState = window.myArcApp.getStore();
    const localVersion = Number(localState.updatedAt) || 0;

    if (!snapshot.exists()) {
      if (!firstSnapshotHandled) {
        firstSnapshotHandled = true;
        schedulePush(0);
      }
      return;
    }

    const remote = snapshot.data();
    const remoteState = remote.state || {};
    const remoteVersion = Number(remote.updatedAt ?? remoteState.updatedAt) || 0;

    if (!firstSnapshotHandled) {
      firstSnapshotHandled = true;
      if (localVersion > remoteVersion) {
        schedulePush(0);
      } else {
        window.myArcApp.applyRemote(remoteState);
        setStatus("متصل • اتزامنت بياناتك");
        setMessage("دي آخر نسخة محفوظة. أي تغيير هيتنقل للجهاز التاني مع الإنترنت.", "good");
      }
      return;
    }

    if (remoteVersion > localVersion) {
      window.myArcApp.applyRemote(remoteState);
      setStatus("متصل • وصل تحديث جديد");
      setMessage("التغيير وصل من جهازك التاني.", "good");
    } else if (localVersion > remoteVersion) {
      schedulePush(0);
    }
  }, error => {
    firstSnapshotHandled = false;
    setStatus("المزامنة متوقفة");
    setMessage(explainError(error), "error");
  });
}

window.myArcCloudSync = {
  localChanged() {
    schedulePush();
  }
};

if (!configured) {
  form.hidden = true;
  account.hidden = true;
  setStatus("محتاج إعداد Firebase");
  setMessage("قبل تسجيل الدخول، لازم تحط إعدادات مشروع Firebase في firebase-config.js وتفعّل Authentication وFirestore.");
} else {
  try {
    const app = initializeApp(config);
    auth = getAuth(app);
    db = getFirestore(app);

    onAuthStateChanged(auth, nextUser => {
      if (!nextUser) {
        stopWatching?.();
        stopWatching = null;
        user = null;
        firstSnapshotHandled = false;
        form.hidden = false;
        account.hidden = true;
        setStatus("مش مسجل دخول");
        setMessage("استخدم نفس الحساب على الموبايل واللاب عشان العلامات تتزامن بينهم.");
        return;
      }

      const savedOwner = localStorage.getItem(ownerKey);
      if (savedOwner && savedOwner !== nextUser.uid) {
        setStatus("الحساب مختلف");
        setMessage("الجهاز مربوط بحساب مزامنة تاني. استخدم نفس الحساب اللي سجلت به أول مرة على الجهاز ده.", "error");
        void signOut(auth);
        return;
      }
      localStorage.setItem(ownerKey, nextUser.uid);

      form.hidden = true;
      account.hidden = false;
      accountLabel.textContent = `متصل بالحساب: ${nextUser.email || "حسابك"}`;
      startWatching(nextUser);
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      loginButton.disabled = true;
      setMessage("بنسجل دخولك…");
      try {
        await signInWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
        passwordInput.value = "";
      } catch (error) {
        setMessage(explainError(error), "error");
      } finally {
        loginButton.disabled = false;
      }
    });

    registerButton.addEventListener("click", async () => {
      if (!form.reportValidity()) return;
      registerButton.disabled = true;
      setMessage("بنعمل حساب المزامنة…");
      try {
        await createUserWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
        passwordInput.value = "";
      } catch (error) {
        setMessage(explainError(error), "error");
      } finally {
        registerButton.disabled = false;
      }
    });

    signoutButton.addEventListener("click", async () => {
      await signOut(auth);
    });
    window.addEventListener("online", () => schedulePush(0));
  } catch (error) {
    form.hidden = true;
    setStatus("تعذر تشغيل المزامنة");
    setMessage(explainError(error), "error");
  }
}
