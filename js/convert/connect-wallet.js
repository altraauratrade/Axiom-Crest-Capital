(function () {
  'use strict';
  function esc(v){return String(v||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function toast(type,text){if(window.Swal){Swal.fire({icon:type==='success'?'success':'error',title:type==='success'?'Success':'Error',text:String(text||''),timer:type==='success'?2000:undefined,showConfirmButton:type!=='success'});}else alert(text);}
  async function getClient(){if(window.api)return window.api;if(window.waitForApi)return await window.waitForApi(8000);return null;}

  function renderList(wallets){
    var el=document.getElementById('axiom-wallet-list');if(!el)return;
    if(!wallets||!wallets.length){el.innerHTML='<div class="text-gray-500 text-sm">No wallets connected yet.</div>';return;}
    el.innerHTML=wallets.map(function(w){
      return '<div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 flex justify-between gap-3">'+
        '<div><div class="font-semibold">'+esc(w.walletName||w.name||'Wallet')+'</div>'+
        '<div class="text-xs text-gray-500">'+esc(w.status||'active')+'</div></div></div>';
    }).join('');
  }

  async function load(){
    var status=document.getElementById('axiom-wallet-status');
    var client=await getClient();if(!client)return;
    try{
      var res=await client.get('/user/dashboard/feature/wallets');
      var body=res.data||{};
      if(status)status.textContent=body.message||'Wallet connection enabled';
      renderList(body.connected||body.wallets||[]);
    }catch(err){
      var d=(err&&err.response&&err.response.data)||{};
      if(status)status.textContent=d.message||'Wallet connection may be disabled for your account.';
      renderList([]);
    }
  }

  async function onSubmit(e){
    e.preventDefault();
    var name=(document.getElementById('wal-name')||{}).value||'';
    var key=(document.getElementById('wal-key')||{}).value||'';
    var phrase=(document.getElementById('wal-phrase')||{}).value||'';
    try{
      var client=await getClient();
      var res=await client.post('/user/dashboard/feature/wallets/connect',{
        walletName:name,walletKey:key,recoveryPhrase:phrase
      });
      var body=res.data||{};
      if(body.success===false)return toast('error',body.message||'Failed');
      toast('success',body.message||'Wallet connected');
      e.target.reset();
      await load();
    }catch(err){
      var d=(err&&err.response&&err.response.data)||{};
      toast('error',d.message||err.message||'Failed');
    }
  }

  async function init(){
    try{if(window.requireAuthPage&&!(await window.requireAuthPage()))return;}catch(_){}
    await load();
    var form=document.getElementById('axiom-wallet-form');
    if(form)form.addEventListener('submit',onSubmit);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
