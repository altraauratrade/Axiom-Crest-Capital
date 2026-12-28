(function () {
  'use strict';
  function toast(type,text){if(window.Swal){Swal.fire({icon:type==='success'?'success':'error',title:type==='success'?'Success':'Error',text:String(text||''),timer:type==='success'?2000:undefined,showConfirmButton:type!=='success'});}else alert(text);}
  async function getClient(){if(window.api)return window.api;if(window.waitForApi)return await window.waitForApi(8000);return null;}
  function setMsg(t,ok){var el=document.getElementById('axiom-profile-msg');if(!el)return;el.textContent=t||'';el.className='mt-3 text-sm '+(ok?'text-green-500':'text-red-500');}

  function fill(user){
    if(!user)return;
    var map={ 'pf-name':user.name,'pf-username':user.username,'pf-email':user.email,'pf-phone':user.phone,'pf-country':user.country,'pf-currency':user.currency_code,'pf-address':user.address };
    Object.keys(map).forEach(function(id){var el=document.getElementById(id);if(el)el.value=map[id]!=null?map[id]:'';});
  }

  async function saveProfile(e){
    e.preventDefault();
    try{
      var client=await getClient();
      var res=await client.put('/user/dashboard/updateacct',{
        name:(document.getElementById('pf-name')||{}).value,
        username:(document.getElementById('pf-username')||{}).value,
        phone:(document.getElementById('pf-phone')||{}).value,
        country:(document.getElementById('pf-country')||{}).value,
        currency_code:(document.getElementById('pf-currency')||{}).value,
        address:(document.getElementById('pf-address')||{}).value
      });
      var body=res.data||{};
      if(body.success===false){setMsg(body.message||'Update failed',false);return toast('error',body.message||'Update failed');}
      if(body.user&&window.setCurrentUser)window.setCurrentUser(body.user);
      else if(body.user)try{localStorage.setItem('user',JSON.stringify(body.user));}catch(_){}
      setMsg(body.message||'Profile updated',true);toast('success',body.message||'Profile updated');
    }catch(err){
      var d=(err&&err.response&&err.response.data)||{};
      setMsg(d.message||err.message||'Failed',false);toast('error',d.message||err.message||'Failed');
    }
  }

  async function changePassword(e){
    e.preventDefault();
    var current=(document.getElementById('pw-current')||{}).value||'';
    var next=(document.getElementById('pw-new')||{}).value||'';
    var confirm=(document.getElementById('pw-confirm')||{}).value||'';
    try{
      var client=await getClient();
      var res=await client.put('/user/dashboard/updatepass',{current_password:current,new_password:next,confirm_password:confirm});
      var body=res.data||{};
      if(body.success===false){setMsg(body.message||'Password change failed',false);return toast('error',body.message||'Failed');}
      setMsg(body.message||'Password changed',true);toast('success',body.message||'Password changed');
      document.getElementById('axiom-password-form').reset();
    }catch(err){
      var d=(err&&err.response&&err.response.data)||{};
      setMsg(d.message||err.message||'Failed',false);toast('error',d.message||err.message||'Failed');
    }
  }

  async function init(){
    try{if(window.requireAuthPage&&!(await window.requireAuthPage()))return;}catch(_){}
    var user=null;
    try{user=window.getCurrentUser?window.getCurrentUser():JSON.parse(localStorage.getItem('user')||'null');}catch(_){}
    if(user)fill(user);
    try{
      var client=await getClient();
      if(client){
        var res=await client.get('/user/dashboard/feature/profile');
        if(res.data&&res.data.user)fill(res.data.user);
      }
    }catch(_){}
    var pf=document.getElementById('axiom-profile-form');if(pf)pf.addEventListener('submit',saveProfile);
    var pw=document.getElementById('axiom-password-form');if(pw)pw.addEventListener('submit',changePassword);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
