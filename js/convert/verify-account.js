(function () {
  'use strict';
  function toast(type,text){if(window.Swal){Swal.fire({icon:type==='success'?'success':'error',title:type==='success'?'Success':'Error',text:String(text||''),timer:type==='success'?2200:undefined,showConfirmButton:type!=='success'});}else alert(text);}
  async function getClient(){if(window.api)return window.api;if(window.waitForApi)return await window.waitForApi(8000);return null;}

  function showStatus(user){
    var el=document.getElementById('axiom-kyc-status');if(!el)return;
    var st=String((user&& (user.account_verify||user.verificationStatus))||'Unverified');
    el.innerHTML='Current status: <strong>'+st+'</strong>';
  }

  async function onSubmit(e){
    e.preventDefault();
    var front=document.getElementById('kyc-front');
    var back=document.getElementById('kyc-back');
    var f1=front&&front.files&&front.files[0];
    var f2=back&&back.files&&back.files[0];
    if(!f1||!f2)return toast('error','Upload both front and back of your ID');
    var msg=document.getElementById('axiom-kyc-msg');
    try{
      var client=await getClient();
      var fd=new FormData();
      fd.append('idcardFront',f1);
      fd.append('idcardBack',f2);
      var res=await client.post('/user/dashboard/verifyaccount',fd,{headers:{'Content-Type':'multipart/form-data'}});
      var body=res.data||{};
      if(body.success===false){if(msg){msg.textContent=body.message||'Failed';msg.className='text-sm text-red-500';}return toast('error',body.message||'Failed');}
      if(msg){msg.textContent=body.message||'Submitted for review';msg.className='text-sm text-green-500';}
      toast('success',body.message||'KYC submitted for review');
    }catch(err){
      var d=(err&&err.response&&err.response.data)||{};
      if(msg){msg.textContent=d.message||err.message||'Failed';msg.className='text-sm text-red-500';}
      toast('error',d.message||err.message||'Failed');
    }
  }

  async function init(){
    try{if(window.requireAuthPage&&!(await window.requireAuthPage()))return;}catch(_){}
    var user=null;
    try{user=window.getCurrentUser?window.getCurrentUser():JSON.parse(localStorage.getItem('user')||'null');}catch(_){}
    showStatus(user);
    var form=document.getElementById('axiom-kyc-form');
    if(form)form.addEventListener('submit',onSubmit);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
