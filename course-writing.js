window.CourseWriting=(()=>{
  const {action,primary,foot,snd,shell}=CourseView;
  function current(ctx){
    const w=ctx.step;
    w.mode||='frame';w.fields||=ctx.seg.unit.write[1].split('□').slice(1).map(()=>'');
    w.slot??=0;w.free??='';
    return w;
  }
  function sentence(ctx){
    const w=current(ctx);if(w.mode==='free')return w.free.trim();
    return ctx.seg.unit.write[1].split('□').map((part,i)=>part+(w.fields[i]||'').trim()).join('');
  }
  function clearResult(w){delete w.checked;delete w.verdict;delete w.confirmed;delete w.tip;}
  function models(ctx){
    return '<details class="course-models" '+(ctx.step.checked||ctx.step.said?'open':'')+'><summary>对照两种说法</summary>'+
      ctx.seg.models.map((m,i)=>'<div><p lang="ja">'+E(m.jp)+'</p><small lang="ja">'+E(m.kana)+'</small><p>'+E(m.zh)+'</p>'+snd('write-model','听例句',i)+'</div>').join('')+'</details>';
  }
  function readInput(input,ctx){
    const w=current(ctx);clearResult(w);
    if(input.dataset.courseInput==='free')w.free=input.value;
    else{const i=Number(input.dataset.slot);if(i>=0&&i<w.fields.length){w.slot=i;w.fields[i]=input.value;}}
    save();
    const msg=document.querySelector('.course-verdict');if(msg)msg.remove();
    document.querySelectorAll('[data-action="course-write-save"],[data-action="course-write-record"]').forEach(b=>{b.hidden=true;});
  }
  function suggestions(ctx,i){
    const frame=ctx.seg.unit.write[1],list=ctx.seg.models.map(m=>CourseModel.sampleSlots(m.jp,frame)[i]).filter(Boolean);
    return [...new Set(list)];
  }
  function view(ctx){
    const s=ctx.seg,w=current(ctx),[prompt,frame]=s.unit.write;
    const free=w.mode==='free',parts=frame.split('□');
    const tabs='<div class="course-switch" aria-label="选择造句方式">'+['frame','free'].map((key,i)=>
      '<button type="button" data-action="course-write-mode" data-value="'+key+'" aria-pressed="'+(w.mode===key)+'">'+['按句型写','自由造句'][i]+'</button>').join('')+'</div>';
    const fields=free?'<label class="course-free">写一句你会对这个角色说的话<textarea data-course-input="free" lang="ja" rows="2" maxlength="240" placeholder="在这里写日语">'+E(w.free)+'</textarea></label>':
      '<div class="course-frame" lang="ja" aria-label="补全句型">'+parts.map((part,i)=>E(part)+(i<w.fields.length?'<input data-course-input="slot" data-slot="'+i+'" aria-label="句型空格 '+(i+1)+'" lang="ja" maxlength="90" autocomplete="off" value="'+E(w.fields[i])+'" placeholder="第 '+(i+1)+' 空">':'')).join('')+'</div>'+
      '<div class="course-slot-words">'+w.fields.map((_,i)=>{
        const list=suggestions(ctx,i);
        return list.length?'<div><small>'+(w.fields.length>1?'第 '+(i+1)+' 空':'可选词块')+'</small>'+list.map((v,j)=>action('write-chip',E(v),'course-tile','',i+'-'+j)).join('')+'</div>':'';
      }).join('')+'</div>';
    let verdict='';
    if(w.checked){
      const text=w.verdict==='frame'?'固定句型已对上。再和例句对照，核对选词、助词和意思。':
        w.verdict==='tip'?w.tip:w.verdict==='other'?'你的写法和参考句型不同。可以修改，也可以对照例句核对自己的表达。':(free?'先写一句含假名的日语，再来核对。':'先补全每个空，或者切到自由造句。');
      verdict='<div class="course-verdict" role="status"><strong>'+E(text)+'</strong>'+
        (w.verdict==='other'?'<p lang="ja">本段练习 '+E(frame)+'</p>':'')+'</div>';
    }
    const allow=w.checked&&['frame','other'].includes(w.verdict);
    const ask=s.prompt;
    const tools='<div class="course-ask-tools">'+snd('write-ask','重听问题')+action('write-slow','0.75×','speed-btn')+
      action('write-translation',w.translation?'收起提示':'假名和中文','text-button')+
      action('write-say',w.said?'再说一次':'先开口答','text-button','mic')+'</div>';
    const help=w.translation?'<p lang="ja" class="course-reading">'+E(ask.kana)+'</p><p class="translation" data-original-zh>'+E(ask.zh)+'</p>':'';
    const oral=w.said&&!allow?primary('write-spoken','核对过口答，继续测验'):'';
    const guidance='<p class="course-body">'+E(prompt)+'</p>';
    const buttons=foot(action('write-check','检查句型',allow||oral?'btn compact':'btn primary-btn'),
      allow?action('write-record','录下这句话','btn compact','mic'):'',
      allow?primary('write-save','已核对意思，收入手帖'):oral);
    return shell('第 '+pad(ctx.n)+' 课 · 自己造句 · '+lesson().speaker,state.blind&&!w.translation?'听一听，试着回答':ask.jp,
      tools+help+guidance+tabs+fields+verdict+buttons+models(ctx))
      .replace('<h2>','<h2 class="course-ask" lang="'+(state.blind&&!w.translation?'zh-CN':'ja')+'">');
  }
  function handle(op,value,ctx){
    const w=current(ctx);
    const cue=ctx.seg.prompt;
    if(op==='write-ask'||op==='write-slow'){playText(cue.jp,op==='write-slow'?.75:1,cue.sound.bank);return;}
    if(op==='write-translation'){w.translation=!w.translation;ctx.draw();return;}
    if(op==='write-say'){
      speakTo(['','',cue.jp+'　'+ctx.seg.unit.write[0]],()=>{
        w.said=true;ctx.draw();notify('已练过口答。对照下面的两种说法，也可以继续写。');
      },null);return;
    }
    if(op==='write-spoken'&&w.said){
      w.confirmed=true;w.spokenOnly=true;w.savedDay=SpacedWords.calendarDay();ctx.forward();return;
    }
    if(op==='write-mode'&&['frame','free'].includes(value)&&w.mode!==value){
      if(value==='free'&&!w.free&&w.fields.some(v=>v.trim())&&w.fields.every(v=>v.trim()))w.free=sentence(ctx);
      w.mode=value;clearResult(w);ctx.draw();return;
    }
    if(op==='write-model'){const m=ctx.seg.models[Number(value)];if(m)playText(m.jp,1,m.sound.bank);return;}
    if(op==='write-chip'&&w.mode==='frame'){
      const [i,j]=value.split('-').map(Number),v=suggestions(ctx,i)[j];if(!v||i>=w.fields.length)return;
      w.slot=i;w.fields[i]=v;clearResult(w);ctx.draw();return;
    }
    if(op==='write-check'){
      const text=sentence(ctx),unit=ctx.seg.unit;
      const complete=w.mode==='free'?CourseModel.jpText(text):w.fields.every(v=>/[\p{L}\p{N}]/u.test(v)&&!/[□＿]/u.test(v));
      const checks=[unit.write[1],unit.kanaFrame].filter(Boolean).map(frame=>CourseModel.frameCheck(text,frame));
      w.tip=checks.find(r=>r.tip)?.tip||'';
      w.checked=true;w.verdict=!complete?'empty':checks.some(r=>r.ok)?'frame':w.tip?'tip':'other';
      ctx.draw();return;
    }
    if(!w.checked||!['frame','other'].includes(w.verdict))return;
    if(op==='write-record'){speakTo([sentence(ctx),'','我的造句'],()=>notify('已回听本次造句。'),null);return;}
    if(op==='write-save'){
      w.confirmed=true;w.written=sentence(ctx);w.savedDay=SpacedWords.calendarDay();ctx.forward();
    }
  }
  return {view,handle,readInput};
})();
