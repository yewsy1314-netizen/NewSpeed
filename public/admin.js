const form=document.querySelector('[data-admin]');
if(form){
  const status=form.querySelector('[data-upload-status]');
  const save=form.querySelector('button');
  form.querySelectorAll('[data-upload]').forEach(input=>input.addEventListener('change',async()=>{
    if(!input.files.length)return;
    save.disabled=true;
    form.querySelectorAll('[data-upload]').forEach(item=>item.disabled=true);
    try{
      status.textContent='Uploading…';
      const result=await fetch('/admin/upload',{method:'POST',headers:{'X-CSRF-Token':form.elements.csrf.value},body:input.files[0]});
      if(!result.ok)throw new Error(await result.text());
      form.elements[input.dataset.upload].value=(await result.json()).url;
      status.textContent='Image uploaded. Save the entry to attach it.';
    }catch(error){
      status.textContent=error.message;
    }finally{
      save.disabled=false;
      form.querySelectorAll('[data-upload]').forEach(item=>item.disabled=false);
    }
  }));
}
