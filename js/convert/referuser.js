(function () {
  'use strict';
  function money(v){var n=Number(v)||0;try{return '$'+n.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});}catch(_){return '$'+n.toFixed(2);}}
  async function getClient(){if(window.api)return window.api;if(window.waitForApi)return await window.waitForApi(8000);return null;}

  async function init(){
    try{if(window.requireAuthPage&&!(await window.requireAuthPage()))return;}catch(_){}
    var user=null;
    try{user=window.getCurrentUser?window.getCurrentUser():JSON.parse(localStorage.getItem('user')||'null');}catch(_){}
    var link='';
    var bonus=0;
    try{
      var client=await getClient();
      if(client){
        var res=await client.get('/user/dashboard/feature/account-settings');
        var body=res.data||{};
        if(body.profile){
          link=body.profile.ref_link||'';
          bonus=Number(body.profile.ref_bonus||0);
          user=Object.assign({},user||{},body.profile);
        }
      }
    }catch(_){}
    if(!link&&user){
      var base=window.location.origin;
      link=user.ref_link||(base+'/register.html?ref='+encodeURIComponent(user.username||''));
      bonus=Number(user.ref_bonus||0);
    }
    var input=document.getElementById('axiom-ref-link');
    if(input)input.value=link;
    var b=document.getElementById('axiom-ref-bonus');
    if(b)b.textContent=money(bonus);
    var copy=document.getElementById('axiom-ref-copy');
    if(copy){
      copy.addEventListener('click',function(){
        if(!input)return;
        input.select();
        try{navigator.clipboard.writeText(input.value);}catch(_){document.execCommand('copy');}
        copy.textContent='Copied';
        setTimeout(function(){copy.textContent='Copy';},1500);
      });
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
