(function () {
  'use strict';
  function money(v){var n=Number(v)||0;try{return '$'+n.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});}catch(_){return '$'+n.toFixed(2);}}
  function esc(v){return String(v||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  async function getClient(){if(window.api)return window.api;if(window.waitForApi)return await window.waitForApi(8000);return null;}

  function render(loans){
    var list=document.getElementById('axiom-loans-list');
    var empty=document.getElementById('axiom-loans-empty');
    if(!list)return;
    if(!loans||!loans.length){
      list.innerHTML='';
      if(empty)empty.classList.remove('hidden');
      return;
    }
    if(empty)empty.classList.add('hidden');
    list.innerHTML=loans.map(function(l){
      var plan=l.plan_id||l.plan||{};
      return '<div class="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">'+
        '<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">'+
        '<div><div class="font-bold text-gray-900 dark:text-white">'+esc(plan.name||'Loan')+'</div>'+
        '<div class="text-sm text-gray-500">Status: '+esc(l.status||'pending')+' · '+esc(String(l.duration_months||''))+' months</div></div>'+
        '<div class="text-right"><div class="font-semibold">'+esc(money(l.approved_amount||l.amount))+'</div>'+
        '<div class="text-xs text-gray-500">Repaid '+esc(money(l.total_repaid||0))+'</div></div></div></div>';
    }).join('');
  }

  async function init(){
    try{if(window.requireAuthPage&&!(await window.requireAuthPage()))return;}catch(_){}
    var client=await getClient();if(!client)return;
    try{
      var res=await client.get('/user/dashboard/feature/my-loans');
      render((res.data&&res.data.loans)||[]);
    }catch(e){
      var list=document.getElementById('axiom-loans-list');
      if(list)list.innerHTML='<div class="text-red-400 text-center py-8">Could not load loans.</div>';
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
