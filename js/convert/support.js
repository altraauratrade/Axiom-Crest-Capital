(function () {
  'use strict';
  function esc(v){return String(v||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function toast(type,text){if(window.Swal){Swal.fire({icon:type==='success'?'success':'error',title:type==='success'?'Success':'Error',text:String(text||''),timer:type==='success'?2000:undefined,showConfirmButton:type!=='success'});}else alert(text);}
  async function getClient(){if(window.api)return window.api;if(window.waitForApi)return await window.waitForApi(8000);return null;}

  function renderTickets(tickets){
    var el=document.getElementById('axiom-support-tickets');if(!el)return;
    if(!tickets||!tickets.length){el.innerHTML='<div class="text-gray-500 text-sm">No tickets yet.</div>';return;}
    el.innerHTML=tickets.map(function(t){
      return '<div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">'+
        '<div class="flex items-center justify-between gap-2"><div class="font-semibold text-gray-900 dark:text-white">'+esc(t.subject||'Ticket')+'</div>'+
        '<span class="text-xs px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-700">'+esc(t.status||'Open')+'</span></div>'+
        '<div class="text-xs text-gray-500 mt-1">#'+esc(t.ticket_id||t._id)+' · '+esc(t.priority||'Medium')+'</div>'+
        '<div class="text-sm text-gray-600 dark:text-gray-400 mt-2">'+esc(t.lastPreview||'')+'</div></div>';
    }).join('');
  }

  async function load(){
    var client=await getClient();if(!client)return;
    try{
      var res=await client.get('/user/dashboard/feature/support');
      renderTickets((res.data&&(res.data.tickets||res.data.data))||[]);
    }catch(e){console.error(e);}
  }

  async function onSubmit(e){
    e.preventDefault();
    var subject=(document.getElementById('sup-subject')||{}).value||'';
    var message=(document.getElementById('sup-message')||{}).value||'';
    var priority=(document.getElementById('sup-priority')||{}).value||'Medium';
    try{
      var client=await getClient();
      var res=await client.post('/user/dashboard/feature/support',{subject:subject,message:message,priority:priority});
      var body=res.data||{};
      if(body.success===false)return toast('error',body.message||'Failed');
      toast('success',body.message||'Ticket created');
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
    var form=document.getElementById('axiom-support-form');
    if(form)form.addEventListener('submit',onSubmit);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
