(function () {
  'use strict';
  function money(v){var n=Number(v)||0;try{return '$'+n.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});}catch(_){return '$'+n.toFixed(2);}}
  function esc(v){return String(v||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  async function getClient(){if(window.api)return window.api;if(window.waitForApi)return await window.waitForApi(8000);return null;}
  function toast(type,text){if(window.Swal){Swal.fire({icon:type==='success'?'success':'error',title:type==='success'?'Success':'Error',text:String(text||''),timer:type==='success'?2000:undefined,showConfirmButton:type!=='success'});}else alert(text);}

  function renderPlans(plans){
    var el=document.getElementById('axiom-loan-plans');if(!el)return;
    if(!plans||!plans.length){el.innerHTML='<div class="col-span-full text-center text-gray-500 py-6">No loan plans available.</div>';return;}
    el.innerHTML=plans.map(function(p){
      var id=String(p._id||p.id);
      return '<button type="button" class="axiom-pick-plan text-left rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 hover:border-blue-500 transition" data-id="'+esc(id)+'" data-name="'+esc(p.name||'Plan')+'" data-min="'+Number(p.min_amount||0)+'" data-max="'+Number(p.max_amount||0)+'" data-months="'+Number(p.min_duration||12)+'">'+
        '<div class="font-bold text-gray-900 dark:text-white mb-1">'+esc(p.name||'Plan')+'</div>'+
        '<div class="text-sm text-gray-500">'+esc(money(p.min_amount))+' – '+esc(money(p.max_amount))+'</div>'+
        '<div class="text-xs text-gray-400 mt-1">Rate: '+esc(String(p.interest_rate||p.rate||0))+'% · '+esc(String(p.min_duration||1))+'-'+esc(String(p.max_duration||12))+' months</div></button>';
    }).join('');
    el.querySelectorAll('.axiom-pick-plan').forEach(function(btn){
      btn.addEventListener('click',function(){
        document.getElementById('axiom-loan-plan-id').value=btn.getAttribute('data-id');
        document.getElementById('axiom-loan-plan-name').textContent=btn.getAttribute('data-name');
        var min=Number(btn.getAttribute('data-min')||0);
        var amount=document.getElementById('axiom-loan-amount');
        if(amount&&!amount.value)amount.value=String(min||1000);
        var months=document.getElementById('axiom-loan-months');
        if(months)months.value=btn.getAttribute('data-months')||'12';
      });
    });
  }

  async function onSubmit(e){
    e.preventDefault();
    var planId=(document.getElementById('axiom-loan-plan-id')||{}).value;
    var amount=Number((document.getElementById('axiom-loan-amount')||{}).value||0);
    var months=Number((document.getElementById('axiom-loan-months')||{}).value||0);
    if(!planId)return toast('error','Select a loan plan');
    if(!(amount>0))return toast('error','Enter a valid amount');
    try{
      var client=await getClient();
      var res=await client.post('/user/dashboard/feature/loans/apply',{plan_id:planId,amount:amount,duration_months:months});
      var body=res.data||{};
      if(body.success===false)return toast('error',body.message||'Application failed');
      toast('success',body.message||'Loan application submitted');
      setTimeout(function(){location.href='./viewloan.html';},900);
    }catch(err){
      var d=(err&&err.response&&err.response.data)||{};
      toast('error',d.message||err.message||'Failed');
    }
  }

  async function init(){
    try{if(window.requireAuthPage&&!(await window.requireAuthPage()))return;}catch(_){}
    var client=await getClient();if(!client)return;
    try{
      var res=await client.get('/user/dashboard/feature/loan-plans');
      renderPlans((res.data&&res.data.plans)||[]);
    }catch(e){console.error(e);}
    var form=document.getElementById('axiom-loan-form');
    if(form)form.addEventListener('submit',onSubmit);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
