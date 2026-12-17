const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();
const CLAUDE_API_KEY = defineSecret("CLAUDE_API_KEY");
const REGION = "me-central1";
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-4-5-20250929";

function cors(req,res){
  const origin=req.headers.origin||"";
  const allowed=/^https:\/\/[a-z0-9-]+\.web\.app$/.test(origin)||/^https:\/\/[a-z0-9-]+\.firebaseapp\.com$/.test(origin)||/^http:\/\/localhost(:\\d+)?$/.test(origin);
  if(allowed)res.set("Access-Control-Allow-Origin",origin);
  res.set("Vary","Origin");res.set("Access-Control-Allow-Headers","Authorization, Content-Type");res.set("Access-Control-Allow-Methods","POST, OPTIONS");
}
async function authenticate(req, adminOnly=false){
  const h=req.headers.authorization||"";
  if(!h.startsWith("Bearer "))throw new Error("UNAUTHENTICATED");
  const decoded=await admin.auth().verifyIdToken(h.slice(7));
  if(adminOnly&&decoded.admin!==true)throw new Error("FORBIDDEN");
  return decoded;
}
const normalize=s=>(s||"").toLocaleLowerCase("ar").replace(/[ًٌٍَُِّْـ]/g,"").replace(/[^\\p{L}\\p{N}]+/gu," ").trim();
function score(query,item){
  const q=normalize(query).split(/\\s+/).filter(x=>x.length>1);
  const text=normalize([item.title,item.department,item.service,item.requestType,item.classification,(item.tags||[]).join(" ")].join(" "));
  let n=0;for(const word of q){if(text.includes(word))n+=word.length>4?2:1;}
  return n;
}
async function getCandidates(question){
  const snap=await db.collection("knowledgeResponses").get();
  const all=snap.docs.map(d=>d.data());
  return all.map(item=>({item,score:score(question,item)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,8).map(x=>x.item);
}
exports.chat=onRequest({region:REGION,secrets:[CLAUDE_API_KEY],timeoutSeconds:60,memory:"512MiB"},async(req,res)=>{
  cors(req,res);if(req.method==="OPTIONS")return res.status(204).send("");if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});
  try{
    await authenticate(req);
    const question=String(req.body?.question||"").trim();
    if(!question||question.length>3000)return res.status(400).json({error:"يرجى إدخال استفسار لا يتجاوز 3000 حرف."});
    const candidates=await getCandidates(question);
    if(!candidates.length)return res.json({answer:"لم أجد في قاعدة الردود المعتمدة ما يكفي للإجابة عن هذا الاستفسار. يرجى تحديد موضوع الطلب أو إحالته إلى المختص.",sources:[]});
    const sourceText=candidates.map(x=>JSON.stringify({id:x.id,title:x.title,department:x.department,service:x.service,requestType:x.requestType,classification:x.classification,response:x.response})).join("\\n\\n");
    const system="أنت مساعد داخلي لصندوق الحماية الاجتماعية في سلطنة عُمان. أجب باللغة العربية المهنية. استخدم حصراً المعلومات الواردة في الردود المصدرية أدناه. لا تخترع شروطاً أو مبالغ أو مددًا أو روابط أو مواد قانونية. إذا لم تتضمن المصادر إجابة كافية، صرّح بذلك بوضوح ولا تستنتج. يمكنك تلخيص الرد أو اقتراح صياغة مناسبة مع الحفاظ على المعنى وعدم تغيير الحكم أو المعلومة. ميّز بين النص الموجود في المصدر وبين أي صياغة مقترحة. لا تعرض بيانات المصدر كاملة إلا عند الحاجة. أعد إجابة مباشرة.";
    const response=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"content-type":"application/json","x-api-key":CLAUDE_API_KEY.value(),"anthropic-version":"2023-06-01"},body:JSON.stringify({model:MODEL,max_tokens:1200,system,messages:[{role:"user",content:"استفسار المستخدم:\\n"+question+"\\n\\nالردود المصدرية المعتمدة:\\n"+sourceText}]})});
    if(!response.ok){const err=await response.text();console.error("Claude API error",response.status,err.slice(0,500));return res.status(502).json({error:"تعذر الحصول على إجابة من خدمة الذكاء الاصطناعي حالياً."});}
    const payload=await response.json();
    const answer=(payload.content||[]).filter(x=>x.type==="text").map(x=>x.text).join("\\n").trim();
    return res.json({answer,sources:candidates.map(x=>({id:x.id,title:x.title,department:x.department}))});
  }catch(e){console.error(e);const code=e.message==="UNAUTHENTICATED"?401:e.message==="FORBIDDEN"?403:500;return res.status(code).json({error:code===401?"يلزم تسجيل الدخول.":code===403?"ليس لديك صلاحية إدارة النظام.":"حدث خطأ داخلي أثناء معالجة الطلب."});}
});
exports.admin=onRequest({region:REGION,timeoutSeconds:120,memory:"512MiB"},async(req,res)=>{
  cors(req,res);if(req.method==="OPTIONS")return res.status(204).send("");if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});
  try{
    await authenticate(req,true);
    if(req.path.endsWith("/status")){
      const snap=await db.collection("knowledgeResponses").count().get();
      const meta=await db.collection("system").doc("knowledge").get();
      return res.json({count:snap.data().count,updatedAt:meta.exists?meta.data().updatedAt:null});
    }
    if(req.path.endsWith("/import")){
      const records=req.body?.records;
      if(!Array.isArray(records)||records.length===0||records.length>500)return res.status(400).json({error:"ملف البيانات غير صالح أو يتجاوز الحد المسموح."});
      for(const r of records){if(!Number.isInteger(r.id)||typeof r.title!=="string"||typeof r.response!=="string"||!r.department) return res.status(400).json({error:"يوجد سجل لا يحتوي الحقول الأساسية المطلوبة."});}
      const batch=db.batch();
      for(const r of records){const ref=db.collection("knowledgeResponses").doc(String(r.id));batch.set(ref,r,{merge:false});}
      const now=new Date().toISOString();
      batch.set(db.collection("system").doc("knowledge"),{count:records.length,updatedAt:now,source:"spf-om/responses",sourceFile:"index.html"},{merge:true});
      await batch.commit();
      return res.json({imported:records.length,updatedAt:now});
    }
    return res.status(404).json({error:"المسار غير موجود"});
  }catch(e){console.error(e);const code=e.message==="UNAUTHENTICATED"?401:e.message==="FORBIDDEN"?403:500;return res.status(code).json({error:code===401?"يلزم تسجيل الدخول.":code===403?"ليس لديك صلاحية إدارة النظام.":"تعذر تنفيذ العملية الإدارية."});}
});
