(()=>{
"use strict";

let offer=null;
let box=null;
let installed=false;

const standalone=()=>
window.matchMedia(
"(display-mode: standalone)"
).matches||navigator.standalone===true;

window.addEventListener(
"beforeinstallprompt",event=>{

event.preventDefault();

offer=event;

});

window.addEventListener(
"appinstalled",()=>{

offer=null;

installed=true;

if(box)box.hidden=true;

});

function mount(){

if(
installed||
standalone()||
document.getElementById("ppInstallApp")
)return;

box=document.createElement("section");

box.id="ppInstallApp";

box.style.cssText=
"box-sizing:border-box;max-width:650px;background:#171c26;border:1px solid #66552b;border-radius:16px;padding:14px;margin:16px auto;text-align:center;color:white;font-family:Arial,sans-serif;direction:rtl";

const button=document.createElement("button");

button.type="button";

button.style.cssText=
"display:block;box-sizing:border-box;width:100%;background:#d4af37;color:#111;border:0;border-radius:12px;padding:14px;font:bold 15px Arial;cursor:pointer";

button.textContent=
"📲 تثبيت تطبيق PROFIT PLUS";

const help=document.createElement("p");

help.style.cssText=
"font-size:13px;line-height:1.8;color:#a5acb8;margin:8px 0 0";

help.setAttribute("role","status");

button.onclick=async()=>{

if(offer){

const prompt=offer;

offer=null;

button.disabled=true;

try{

await prompt.prompt();

const choice=await prompt.userChoice;

if(choice.outcome==="accepted"){

help.textContent="تم قبول طلب التثبيت.";

}else{

help.textContent=
"يمكنك التثبيت لاحقاً من قائمة المتصفح.";

}

}catch(e){

help.textContent=
"افتح الموقع في Chrome أو Safari واستخدم الإضافة إلى الشاشة الرئيسية.";

}finally{

button.disabled=false;

}

}else{

help.textContent=
"Android: افتح الموقع في Chrome واضغط ⋮ ثم تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية. iPhone: افتح Safari ثم مشاركة ← إضافة إلى الشاشة الرئيسية.";

}

};

box.append(button,help);

const host=
document.getElementById("accountContent")
||document.querySelector("main")
||document.body;

host.appendChild(box);

}

if(document.readyState==="loading"){

document.addEventListener(
"DOMContentLoaded",
mount,
{once:true}
);

}else mount();

})();
