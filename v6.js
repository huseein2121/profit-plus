(()=>{
"use strict";
const $=id=>document.getElementById(id);
const page=document.body.dataset.page;
const adminPage=page.startsWith("admin-");
const make=(tag,text,cls)=>{
 const e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e;
};
const put=(id,v)=>{if($(id))$(id).textContent=v??"—"};
const count=v=>v!=null&&v!==""&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):"—";
const labels={draft:"مسودة",published:"منشور",archived:"مؤرشف",pending:"قيد المراجعة",approved:"معتمد",rejected:"مرفوض"};
const date=v=>{const d=new Date(v);return v&&!isNaN(d.getTime())?d.toLocaleString("ar-IQ",{timeZone:"Asia/Baghdad"}):"—"};
let db=null,busy=false,offset=0,lastOffset=0,lastChecked=false;
function say(message,error=false){
 put("status",message);$("status").style.color=error?"#ff9292":"#a5acb8";
}
function setBusy(v){
 busy=v;
 document.querySelectorAll("#content button,#refresh").forEach(b=>{
  if(v){b.dataset.wasDisabled=b.disabled?"1":"0";b.disabled=true;}
  else if(b.dataset.wasDisabled!==undefined){b.disabled=b.dataset.wasDisabled==="1";delete b.dataset.wasDisabled;}
 });
}
function valid(r){if(r.error)throw r.error;return r.data;}
async function rpc(name,args){return valid(await db.rpc(name,args||{}));}
async function verify(){
 const auth=await db.auth.getUser();
 if(auth.error){
  if(auth.error.name==="AuthSessionMissingError"||auth.error.status===401){location.replace("index.html");return false;}
  throw auth.error;
 }
 if(!auth.data?.user){location.replace("index.html");return false;}
 if(adminPage){
  if(await rpc("is_admin")!==true){say("هذه الصفحة مخصصة للإدارة فقط.",true);return false;}
 }else{
  const a=await rpc("pp_my_approval_status");
  if(!a||a.status!=="approved"||a.name_required!==false){location.replace("approval.html");return false;}
 }
 return true;
}
function button(text,fn,cls){
 const b=make("button",text,cls);b.type="button";b.onclick=fn;return b;
}
function item(title,sub){
 const e=make("article",null,"entry");
 e.append(make("h3",title));if(sub)e.append(make("p",sub,"note"));return e;
}
function tag(e,t,cls){e.append(make("span",t,cls||"badge"));}
function empty(root,msg){if(!root.children.length)root.append(make("p",msg,"note"));}
function list(root,rows,render){if(!Array.isArray(rows))throw Error("Invalid list");root.replaceChildren();for(const row of rows)root.append(render(row));}
function requireObject(s){if(!s||typeof s!=="object"||Array.isArray(s))throw Error("Invalid result");return s;}
function errorText(e){
 const m=String(e?.message||"");
 if(m.includes("already submitted"))return "سبق إرسال هذه المهمة.";
 if(m.includes("unavailable"))return "المهمة غير متاحة الآن.";
 if(m.includes("funding integration"))return "لا يمكن نشر مسودة مالية حالياً.";
 if(m.includes("Admin access")||m.includes("Membership approval"))return "الصلاحية غير متوفرة.";
 return "تعذر تنفيذ العملية. تحقق من البيانات وحاول مجدداً.";
}
function finishBusy(){
 setBusy(false);
 if($("checkin"))$("checkin").disabled=lastChecked;
 if(page==="admin-tasks")syncKind();
 if(adminPage&&$("prev")){$("prev").disabled=offset===0;$("next").disabled=offset>=lastOffset;}
}
async function runAction(fn,message){
 if(busy)return;
 setBusy(true);say("جاري تنفيذ العملية...");
 try{
  if(!await verify()){$("content").hidden=true;return;}
  const result=await fn();
  if(result===false)throw Error("Not changed");
  await render();say(message);
 }catch(e){console.error(e);say(errorText(e),true);}
 finally{finishBusy();}
}
function showPageNav(total){
 lastOffset=Math.max(0,Math.floor((Number(total)-1)/50)*50);
 $("prev").disabled=offset===0;
 $("next").disabled=offset>=lastOffset;
 put("pageNumber","صفحة "+(Math.floor(offset/50)+1));
}
function nav(){
 $("prev").onclick=()=>{if(!busy&&offset>0){offset=Math.max(0,offset-50);load();}};
 $("next").onclick=()=>{if(!busy&&offset<lastOffset){offset+=50;load();}};
}
function trainingRows(s){
 list($("tasks"),s.tasks,t=>{
  const card=item(t.title);card.append(make("p",t.description));
  tag(card,"تدريبية • بلا مكافأة مالية");
  if(t.submission_status){card.append(make("p",labels[t.submission_status]||"غير معروفة","note"));return card;}
  const input=document.createElement("textarea");input.maxLength=2000;input.placeholder="اشرح إنجازك (10 أحرف على الأقل)";input.setAttribute("aria-label","دليل الإنجاز");
  const send=button("إرسال للمراجعة",()=>{
   const evidence=input.value.trim();
   if(evidence.length<10||evidence.length>2000){say("أضف وصفاً واضحاً من 10 إلى 2000 حرف.",true);return;}
   runAction(()=>rpc("pp_v6_submit_task",{p_task_id:t.id,p_evidence:evidence}),"✓ تم إرسال المهمة للمراجعة");
  });
  card.append(input,send);return card;
 });empty($("tasks"),"لا توجد مهام تدريبية منشورة حالياً.");
 list($("history"),s.history,r=>{
  const card=item(r.title,date(r.created_at));tag(card,labels[r.status]||"غير معروفة");
  if(r.review_note)card.append(make("p","ملاحظة الإدارة: "+r.review_note));
  return card;
 });empty($("history"),"لا توجد مشاركات سابقة.");
}
function resetTask(){
 $("editId").value="";$("taskForm").reset();$("taskKind").value="training";syncKind();
}
function syncKind(){
 const funded=$("taskKind").value==="funded_draft";
 $("reward").disabled=!funded;
 if(!funded)$("reward").value="0";
 $("publish").disabled=funded;
}
function adminTaskRows(s){
 ["published","drafts","pending","approved","financial_pending"].forEach(id=>put(id,count(s[id])));
 showPageNav(s.total);
 list($("rows"),s.tasks,t=>{
  const card=item(t.title,t.description);
  tag(card,(labels[t.status]||"—")+" • "+(t.kind==="training"?"تدريبية":"مسودة مالية"));
  if(t.kind==="funded_draft")card.append(make("p","مكافأة مقترحة (غير معتمدة): $"+String(t.proposed_reward_usd),"note"));
  if(t.status==="draft"){
   card.append(button("تعديل المسودة",()=>{
    if(busy)return;
    $("editId").value=t.id;$("title").value=t.title;$("description").value=t.description;
    $("taskKind").value=t.kind;$("reward").value=t.proposed_reward_usd;syncKind();$("title").focus();
   },"secondary"));
  }
  if(t.status!=="archived"){
   card.append(button("أرشفة المهمة",()=>{
    if(confirm("أرشفة هذه المهمة؟ لن تُقبل مشاركات جديدة."))runAction(()=>rpc("pp_v6_admin_archive_task",{p_id:t.id}),"✓ تم حفظ الأرشفة");
   },"danger"));
  }
  return card;
 });empty($("rows"),"لا توجد مهام في هذه الصفحة.");
 list($("queue"),s.queue,r=>{
  const card=item(r.title,(r.full_name||"عضو")+" • رقم "+(r.member_number??"—")+" • "+date(r.created_at));
  card.append(make("p",r.evidence));
  const note=document.createElement("textarea");note.maxLength=500;note.placeholder="ملاحظة المراجعة؛ إلزامية عند الرفض";note.setAttribute("aria-label","ملاحظة المراجعة");
  const actions=make("div",null,"grid");
  const review=approve=>{
   const n=note.value.trim();if(!approve&&n.length<3){say("اكتب سبب الرفض.",true);return;}
   runAction(()=>rpc("pp_v6_admin_review_task",{p_id:r.id,p_approve:approve,p_note:n}),"✓ تم حفظ قرار المراجعة");
  };
  actions.append(button("قبول تدريبي",()=>review(true)),button("رفض",()=>review(false),"danger"));card.append(note,actions);return card;
 });empty($("queue"),"لا توجد مشاركات تدريبية معلقة.");
 syncKind();
}
function initTaskForm(){
 $("taskKind").onchange=syncKind;
 $("cancel").onclick=resetTask;
 $("taskForm").onsubmit=e=>{
  e.preventDefault();
  const title=$("title").value.trim(),description=$("description").value.trim(),kind=$("taskKind").value;
  const publish=e.submitter?.id==="publish",reward=kind==="training"?0:Number($("reward").value);
  if(title.length<3||description.length<10||!Number.isFinite(reward)||(kind==="funded_draft"&&(reward<=0||publish))){
   say("تحقق من عنوان المهمة ووصفها وقيمة المسودة. النشر للتدريب فقط.",true);return;
  }
  runAction(async()=>{
   await rpc("pp_v6_admin_save_task",{p_id:$("editId").value||null,p_title:title,p_description:description,p_kind:kind,p_reward:reward,p_publish:publish});
   resetTask();offset=0;return true;
  },publish?"✓ تم نشر المهمة التدريبية":"✓ تم حفظ المسودة");
 };
 resetTask();nav();
}
function announcements(rows){
 list($("rows"),rows,r=>{
  const card=item(r.title,date(r.published_at));if(r.kind==="important")tag(card,"مهم");card.append(make("p",r.body));return card;
 });empty($("rows"),"لا توجد إعلانات داخلية منشورة حالياً.");
}
function resetAnnouncement(){
 $("editId").value="";$("announcementForm").reset();
}
function adminAnnouncementRows(s){
 put("published",count(s.published));put("drafts",count(s.drafts));showPageNav(s.total);
 list($("rows"),s.rows,r=>{
  const card=item(r.title,date(r.created_at));tag(card,(labels[r.status]||"—")+" • "+(r.kind==="important"?"مهم":"عام"));card.append(make("p",r.body));
  if(r.status==="draft")card.append(button("تعديل المسودة",()=>{
   if(busy)return;
   $("editId").value=r.id;$("title").value=r.title;$("bodyText").value=r.body;$("kind").value=r.kind;$("title").focus();
  },"secondary"));
  if(r.status!=="archived")card.append(button("أرشفة",()=>{
   if(confirm("إخفاء هذا الإعلان من الأعضاء؟"))runAction(()=>rpc("pp_v6_admin_archive_announcement",{p_id:r.id}),"✓ تمت الأرشفة");
  },"danger"));
  return card;
 });empty($("rows"),"لا توجد إعلانات.");
}
function initAnnouncementForm(){
 $("cancel").onclick=resetAnnouncement;
 $("announcementForm").onsubmit=e=>{
  e.preventDefault();
  const title=$("title").value.trim(),body=$("bodyText").value.trim(),publish=e.submitter?.id==="publish";
  if(title.length<3||body.length<5){say("اكتب العنوان ومحتوى الإعلان.",true);return;}
  runAction(async()=>{
   await rpc("pp_v6_admin_save_announcement",{p_id:$("editId").value||null,p_title:title,p_body:body,p_kind:$("kind").value,p_publish:publish});
   resetAnnouncement();offset=0;return true;
  },publish?"✓ نُشر الإعلان للأعضاء":"✓ تم حفظ المسودة");
 };
 nav();
}
function activity(s){
 ["period_end","rank","attendance_days","longest_streak","completed_tasks","pending_tasks","today_approved","today_submitted","training_active","financial_active"].forEach(id=>put(id,s[id]));
 put("total_score",count(s.total_score)==="—"?"—":s.total_score+" / 100");
 if(typeof s.checked_in_today==="boolean"){
  put("checkinState",s.checked_in_today?"✓ حضور اليوم مسجل":"لم تسجل حضور اليوم بعد");
  lastChecked=s.checked_in_today;
  if($("checkin"))$("checkin").disabled=lastChecked;
 }
 for(const id of ["attendance_score","task_score","discipline_score","total_score"]){
  const el=$("p_"+id);
  if(el){const n=Number(s[id]);el.value=Number.isFinite(n)?Math.min(el.max,Math.max(0,n)):0;}
  if(id!=="total_score")put(id,count(s[id]));
 }
}
async function render(){
 switch(page){
 case "training":trainingRows(requireObject(await rpc("pp_v6_my_tasks")));break;
 case "admin-tasks":adminTaskRows(requireObject(await rpc("pp_v6_admin_tasks",{p_offset:offset})));break;
 case "announcements":announcements(await rpc("pp_v6_announcements_list"));break;
 case "admin-announcements":adminAnnouncementRows(requireObject(await rpc("pp_v6_admin_announcements",{p_offset:offset})));break;
 case "daily":case "practice":case "performance":activity(requireObject(await rpc("pp_v6_member_activity")));break;
 default:throw Error("Unknown page");
 }
}
async function load(){
 if(busy)return;
 $("content").hidden=true;setBusy(true);say("جاري التحقق وتحميل البيانات...");
 try{
  if(!db)db=window.supabase.createClient("https://nrhmdcxcrextgderorqr.supabase.co","sb_publishable_BnHKjiO5pOe2B994RRBBdg_Lg4GxoeI");
  if(!await verify())return;
  await render();$("content").hidden=false;say("✓ تم تحديث البيانات بنجاح");
 }catch(e){console.error(e);say("تعذر تحميل البيانات أو التحقق من الصلاحية. حاول التحديث.",true);}
 finally{finishBusy();}
}
$("refresh").onclick=load;
if(page==="admin-tasks")initTaskForm();
if(page==="admin-announcements")initAnnouncementForm();
if($("checkin"))$("checkin").onclick=()=>runAction(()=>rpc("pp_v6_check_in"),"✓ تم تسجيل الحضور اليومي");
window.addEventListener("pageshow",e=>{if(e.persisted)load()});
load();
})();
