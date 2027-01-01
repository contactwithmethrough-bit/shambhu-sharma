(()=>{
 const $=id=>document.getElementById(id), assert=(v,m)=>{if(!v)throw Error(m);};
 const dlg=()=>document.querySelector('dialog.r59-picker[open]');
 const button=(text)=>[...dlg().querySelectorAll('button')].find(b=>b.textContent===text);
 try{
  let input=0,change=0;const s=$('status');s.addEventListener('input',()=>input++);s.addEventListener('change',()=>change++);
  s.click();assert(dlg(),'select opened');assert(getComputedStyle(dlg(),'::backdrop').backdropFilter==='blur(6px)','blur computed');
  assert(button('Blocked').disabled&&button('Hidden by permission').disabled,'disabled options/groups');
  button('Submitted late').click();assert(s.value==='late'&&input===1&&change===1&&!dlg(),'one input/change');
  s.click();button('Cancel').click();assert(s.value==='late'&&change===1,'Cancel preserved');
  s.click();button('Submitted late').click();assert(change===1,'same selection unchanged');
  s.click();s.value='';button('Submitted late').click();assert(s.value===''&&change===1,'stale source rejected');
  $('month').click();assert(dlg(),'month opened');assert(button('Apr').disabled,'month limit');button('Feb').click();button('Apply').click();assert($('month').value==='2027-02','month changed');
  $('date').click();assert(button('29')&&!button('29').disabled,'leap day');button('29').click();button('Apply').click();assert($('date').value==='2028-02-29','date changed');
  $('time').click();dlg().querySelector('input').value='11:00';button('Apply').click();assert(dlg()&&$('time').value==='09:00','invalid time rejected');dlg().querySelector('input').value='08:30';button('Apply').click();assert($('time').value==='08:30','time applied');
  $('parent').showModal();$('nested').click();assert(dlg(),'nested opened');assert(window.daR59Picker.close()&&$('parent').open&&!dlg(),'back nested only');$('parent').close();
  s.click();assert(window.daR59Picker.close()&&!dlg()&&!window.daR59Picker.close(),'repeated close safe');
  document.documentElement.dataset.da77Theme='dark';s.click();assert(getComputedStyle(dlg(),'::backdrop').backdropFilter==='blur(6px)','dark blur');window.daR59Picker.close();
  $('result').textContent='PASS R59 BROWSER';
 }catch(e){$('result').textContent='FAIL R59 BROWSER: '+e.message;}
})();
