'use strict';
(()=>{
const db=window.supabase.createClient('https://nrhmdcxcrextgderorqr.supabase.co','sb_publishable_BnHKjiO5pOe2B994RRBBdg_Lg4GxoeI');
const root=document.getElementById('content'),status=document.getElementById('status'),refresh=document.getElementById('refresh');let busy=false;
const rpc=async(n,a={})=>{const r=await db.rpc(n,a);if(r.error)throw r.error;return r.data};
function el(t,v,p,cls){const x=document.createElement(t);if(v!=null)x.textContent=v;if(cls)x.className=cls;if(p)p.append(x);return x}
function card(t){const x=el('article',null,root,'card');el('h2',t,x);return x}
function link(p,t,h){el('a',t,p).href=h}
const money=v=>v==null?'—':'$'+Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:4});
function metrics(p,items){const g=el('div',null,p,'ads-metrics');for(const [k,v] of items){const x=el('div',null,g,'ads-metric');el('small',k,x);el('strong',v??'—',x)}}
const labels={active:'نشطة',paused:'متوقفة',pending:'قيد المراجعة',approved:'معتمدة',completed:'مكتملة',rejected:'مرفوضة'};
async function load(){if(busy)return;busy=true;refresh.disabled=true;root.hidden=true;root.replaceChildren();status.textContent='جاري تحميل التقارير...';try{
const {data,error}=await db.auth.getUser();if(error||!data.user){location.replace('index.html');return}
const admin=await rpc('pp_ads_is_admin');if(!admin){const m=await rpc('pp_my_approval_status');if(m?.status!=='approved'||m.name_required!==false){location.replace('approval.html');return}}
const campaigns=await rpc('pp_v5_campaign_report');
if(admin){const [r,d]=await Promise.all([rpc('pp_v5_admin_report'),rpc('pp_v5_daily_report')]);let c=card('ملخص الإدارة');metrics(c,[['الحسابات المسجلة',r.members],['المعلنون',r.advertisers],['المعلنون المعتمدون',r.approved_advertisers],['معلنون قيد المراجعة',r.pending_advertisers],['الحملات',r.campaigns],['الحملات النشطة',r.active_campaigns],['الحملات المتوقفة',r.paused_campaigns],['حملات قيد المراجعة',r.pending_campaigns],['المهام',r.total_tasks],['مهام قيد المراجعة',r.pending_tasks],['مهام تمت مكافأتها',r.rewarded_tasks],['طلبات السحب التجريبية',r.demo_withdrawals_pending]]);c=card('الملخص المالي التجريبي');metrics(c,[['التمويل المؤكد',money(r.demo_funding)],['الإيراد المستهلك',money(r.demo_revenue)],['مكافآت الأعضاء',money(r.demo_member_rewards)],['حصة المنصة قبل المصاريف',money(r.demo_platform_share)],['نسبة الأعضاء للحملات الجديدة',r.member_percent+'%'],['نسبة المنصة للحملات الجديدة',r.platform_percent+'%']]);c=card('آخر 30 يوماً — توقيت بغداد');if(!d.length)el('p','لا توجد عمليات مسجلة.',c);for(const day of d){const x=el('div',null,c,'ads-entry');el('h3',day.day,x);metrics(x,[['المهام',day.tasks],['الإيراد',money(day.revenue)],['الأعضاء',money(day.member_rewards)],['المنصة',money(day.platform_share)]])}c=card('أدوات الإدارة');link(c,'إدارة الحملات والمعلنين','admin-campaigns.html');el('p',null,c);link(c,'لوحة المدير','admin.html');}
else {const c=card('تقارير حملاتي');link(c,'لوحة المعلن','advertiser-dashboard.html');el('p','تظهر هنا حملات حسابك فقط.',c)}
const c=card('ميزانيات الحملات');if(!campaigns.length)el('p','لا توجد حملات متاحة لهذا الحساب.',c);for(const a of campaigns){const x=el('article',null,c,'ads-entry');el('h3',a.title,x);el('p',a.advertiser+' — '+(labels[a.status]||a.status),x);metrics(x,[['الميزانية',money(a.budget)],['التمويل',money(a.funded)],['المستهلك',money(a.spent)],['المتبقي',money(a.remaining)],['المحجوز',money(a.reserved)],['المتاح',money(a.available_budget)],['مكافأة المهمة',money(a.reward)],['المهام المكتملة',a.completed],['مهام محجوزة',a.pending_tasks],['حصة الأعضاء',a.member_percent+'%'],['حصة المنصة',a.platform_percent+'%']]);if(admin&&['active','paused'].includes(a.status)){const pause=a.status==='active';const b=el('button',pause?'إيقاف الحملة':'استئناف الحملة',x);b.onclick=async()=>{if(busy||!confirm('تأكيد تغيير حالة الحملة؟'))return;busy=true;b.disabled=true;refresh.disabled=true;try{await rpc('pp_v5_campaign_control',{p_campaign_id:a.id,p_action:pause?'pause':'resume'});busy=false;await load()}catch(e){status.textContent='تعذر تغيير الحالة: '+e.message;busy=false;b.disabled=false;refresh.disabled=false}}}}
root.hidden=false;status.textContent='تم تحديث التقارير التجريبية';
}catch(e){root.replaceChildren();status.textContent='تعذر تحميل التقارير: '+e.message}finally{busy=false;refresh.disabled=false}}
refresh.onclick=load;load();
})();
