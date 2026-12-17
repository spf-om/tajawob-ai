import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getIdTokenResult } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { firebaseConfig } from "/firebase-config.js";

const $ = (id) => document.getElementById(id);
const loginView=$("loginView"), chatView=$("chatView"), adminView=$("adminView");
let auth=null, currentUser=null, isAdmin=false;
const api = async (path, body={}) => {
  const token=await currentUser.getIdToken();
  const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify(body)});
  const payload=await res.json().catch(()=>({error:"تعذر قراءة استجابة الخادم"}));
  if(!res.ok) throw new Error(payload.error||"حدث خطأ في الطلب");
  return payload;
};
function show(view){[loginView,chatView,adminView].forEach(x=>x.classList.add("hidden"));view.classList.remove("hidden");}
function addMessage(text,kind="assistant",sources=[]){
  const row=document.createElement("div");row.className=kind==="user"?"user-message":"assistant-message";
  if(kind!=="user"){const av=document.createElement("div");av.className="message-avatar";av.textContent="ت";row.append(av);}
  const bubble=document.createElement("div");bubble.className="bubble";
  if(kind!=="user"){const strong=document.createElement("strong");strong.textContent="مساعد تجاوب";bubble.append(strong);}
  const p=document.createElement("p");p.textContent=text;bubble.append(p);
  if(sources.length){const wrap=document.createElement("div");wrap.className="sources";sources.forEach(s=>{const chip=document.createElement("span");chip.className="source-chip";chip.textContent="("+s.id+") "+s.title;wrap.append(chip);});bubble.append(wrap);}
  row.append(bubble);$("messages").append(row);$("messages").scrollTop=$("messages").scrollHeight;
}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("loginError").textContent="";try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);}catch(err){$("loginError").textContent="تعذر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور."; }});
$("logoutBtn").addEventListener("click",()=>signOut(auth));
$("chatForm").addEventListener("submit",async e=>{e.preventDefault();const question=$("question").value.trim();if(!question)return;addMessage(question,"user");$("question").value="";$("sendBtn").disabled=true;$("sendBtn").textContent="جارٍ البحث…";try{const result=await api("/api/chat",{question});addMessage(result.answer||"لم أتمكن من تكوين إجابة.", "assistant",result.sources||[]);}catch(err){addMessage("تعذر إتمام الطلب: "+err.message);}finally{$("sendBtn").disabled=false;$("sendBtn").innerHTML='إرسال <span>←</span>'; }});
$("chatNav").addEventListener("click",()=>{show(chatView);$("pageTitle").textContent="المساعد الذكي";$("chatNav").classList.add("active");$("adminNav").classList.remove("active");});
$("adminNav").addEventListener("click",async()=>{show(adminView);$("pageTitle").textContent="إدارة قاعدة الردود";$("adminNav").classList.add("active");$("chatNav").classList.remove("active");await loadStatus();});
async function loadStatus(){try{const s=await api("/api/admin/status");$("dbCount").textContent=s.count??"—";$("dbUpdated").textContent=s.updatedAt?new Date(s.updatedAt).toLocaleString("ar-OM"):"لم تتم المزامنة";}catch(e){$("adminMessage").textContent=e.message;}}
$("importBtn").addEventListener("click",async()=>{const btn=$("importBtn");btn.disabled=true;btn.textContent="جارٍ الاستيراد…";$("adminMessage").textContent="";try{const res=await fetch("/data/responses.json");if(!res.ok)throw new Error("تعذر تحميل ملف الردود المضمن");const records=await res.json();const result=await api("/api/admin/import",{records});$("adminMessage").textContent="تم استيراد "+result.imported+" رد بنجاح. لم يتم تعديل نصوص الردود.";await loadStatus();}catch(e){$("adminMessage").textContent="فشل الاستيراد: "+e.message;}finally{btn.disabled=false;btn.textContent="استيراد الردود الآن";}});
try{
  if(!firebaseConfig.apiKey||firebaseConfig.apiKey.includes("REPLACE"))throw new Error("يرجى إكمال إعداد Firebase في firebase-config.js");
  const app=initializeApp(firebaseConfig);auth=getAuth(app);
  onAuthStateChanged(auth,async user=>{
    currentUser=user;
    if(!user){isAdmin=false;show(loginView);$("userEmail").textContent="";$("logoutBtn").classList.add("hidden");$("adminNav").classList.add("hidden");return;}
    try{const token=await getIdTokenResult(user,true);isAdmin=token.claims.admin===true;}catch{isAdmin=false;}
    $("userEmail").textContent=user.email||"مستخدم";$("logoutBtn").classList.remove("hidden");$("adminNav").classList.toggle("hidden",!isAdmin);show(chatView);
  });
}catch(e){$("loginError").textContent=e.message;}
