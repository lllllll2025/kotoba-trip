// During travel, a member of the exhibition crew needs the learner's earlier recordings.
window.TravelRecall=(()=>{
  const label=(zh,ja)=>Immersion.pair(zh,ja,2);
  const tracker=()=>state.travelRecall||={total:0,words:{},sources:{},stops:{},pending:{}};
  const fold=s=>String(s||'').normalize('NFKC').replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const clean=s=>fold(s).replace(/[\s。、「」『』，！？!?.,]/gu,'');
  const button=(op,zh,ja,cls='btn',value='')=>'<button type="button" class="'+cls+'" data-delivery="'+op+'" data-value="'+E(value)+'">'+E(label(zh,ja))+'</button>';
  function learnedBefore(lesson){
    const result=new Map();
    function add(w,id,weak,bank){
      id=Number(id);if(!Array.isArray(w)||!w[2]||!(id>=1&&id<lesson))return;
      const key=wordMemory.identify(w),existing=result.get(key);
      if(!existing||id<existing.id)result.set(key,{key,w:w.slice(0,3),id,weak:!!weak||!!existing?.weak,bank});
      else if(weak)existing.weak=true;
    }
    for(const r of Object.values(state.vocabLearning?.records||{}))if(r.status&&r.status!=='new')add(r.w,r.id,r.status==='weak');
    for(const r of Object.values(state.immersion?.learned||{}))add(r.w,r.id,false,r.bank);
    for(const [n,r] of Object.entries(state.shortCourse?.lessons||{})){
      const {id,side}=ShortCourses.locate(+n);
      if(id<lesson&&r.stage>=2)for(const row of WORD_TASKS[id][side].turns)add(row.word,id,false);
    }
    // Older courses predate word-level history. A passed gate still identifies the exact three words studied.
    for(const [id,c] of Object.entries(state.guidedLessons||{})){
      if(Number(id)>=lesson)continue;
      for(const side of [0,1])if(c.stage>=(side?7:2))for(const t of WORD_TASKS[id][side].turns)add(t.word,id,false);
    }
    // Legacy free-play missions kept the individual words inside the completed errand.
    for(const [id,p] of Object.entries(state.wordPaths||{})){
      if(Number(id)>=lesson)continue;
      for(const [i,m] of Object.entries(p.missions||{}))if(m.done)for(const t of WORD_TASKS[id]?.[i]?.turns||[])add(t.word,id,false);
    }
    return [...result.values()];
  }
  function nextWord(lesson,items){
    const log=tracker(),visits=log.sources[lesson]||{},sources=[...new Set(items.map(e=>e.id))];
    // Visiting a new chapter starts its own circuit. The source chosen longest ago breaks ties.
    const firstStop=!Object.keys(visits).length,originLast=log.originLast||{};
    sources.sort((a,b)=>(visits[a]||0)-(visits[b]||0)||
      (firstStop?Number(b===lesson-1)-Number(a===lesson-1):0)||
      (originLast[a]||0)-(originLast[b]||0)||b-a);
    const candidates=items.filter(e=>e.id===sources[0]);
    const count=e=>log.words[e.key]?.count||0,last=e=>log.words[e.key]?.last||0;
    candidates.sort((a,b)=>{
      if(log.total%3===2&&a.weak!==b.weak)return a.weak?-1:1;
      if(log.total%4===3){
        const due=e=>count(e)>0&&count(e)<5&&log.total-last(e)>=3;
        if(due(a)!==due(b))return due(a)?-1:1;
      }
      return count(a)-count(b)||Number(b.weak)-Number(a.weak)||last(a)-last(b);
    });
    return candidates[0];
  }
  function sample(ref){
    const [id,kind,a,b,start,length]=ref;
    let row,bank;
    switch(kind){
      case 'd':row=LESSONS[id-1].dialogue[a].slice(1);bank={name:'scene',id,key:row[0]};break;
      case 'b':case 'p':{
        const brief=ShortCourses.segment(ShortCourses.number(id,a)),t=kind==='p'?brief.prompt:brief.turns[b];
        row=[t.jp,t.kana,t.zh];bank=t.sound.bank;break;
      }
      case 'c':case 'w':{
        const unit=CourseModel.segment(id,a),t=(kind==='c'?unit.turns:unit.models)[b];
        row=[t.jp,t.kana,t.zh];bank=t.sound.bank;break;
      }
      case 's':row=STORY_CHAPTERS[id].scenes[a].lines[b].slice(1);bank={name:'story',id,key:'line-'+a+'-'+b};break;
      case 'm':case 'q':{
        const part=kind==='m'?'main':'ask';
        row=MORE_TALK[id][a][part][b].slice(1);bank={name:'talk',id,key:part+'-'+a+'-'+b};break;
      }
      case 'n':{
        const contact=TRAVEL_STOPS[id][a];row=contact.lines[b];bank={name:'travel',id,key:contact.key+'-'+b};break;
      }
      case 'r':row=REPLY_PRACTICE[id].lines[a].slice(1);bank={name:'talk',id,key:'reply-'+a};break;
      case 'k':row=STORY_KEEPSAKES[id].lines[a].slice(1);bank={name:'story',id,key:'memory-'+a};break;
    }
    return {jp:row[0],kana:row[1],zh:row[2],surface:row[0].slice(start,start+length),bank};
  }
  function nextSample(entry,lesson,scene,history){
    const refs=TRAVEL_SAMPLES[entry.key.slice(2)]||[],used=history?.clips||[];
    const reached=scene>=4?(state.storyJourneys?.[lesson]?.reached||0)-1:scene;
    const available=refs.filter(([id,kind,spot,turn])=>{
      if(id>lesson)return false;
      if(kind==='b'){
        const r=state.shortCourse?.lessons?.[ShortCourses.number(id,spot)];
        return r&&(r.stage>2||(r.stage===2&&(r.steps[2]?.pos||0)>=turn));
      }
      if(kind==='n'){
        const station=state.travelMap?.stations?.[id],contact=TRAVEL_STOPS[id][spot];
        return station?.visits?.[contact.key]||station?.active===contact.key&&station.turn>=turn;
      }
      return id<lesson||['s','m','q'].includes(kind)&&spot<=reached;
    });
    const signature=r=>r.slice(0,4).join('.');
    const unique=available.filter(r=>!used.includes(signature(r)));
    // Keep the reference inside the current leg when the author has used this old word here.
    unique.sort((a,b)=>b[0]-a[0]||Number(b[1]==='n')-Number(a[1]==='n'));
    if(unique.length)return unique[0];
    // Use a different correspondence for remaining contexts before replaying old dialogue.
    if((history?.count||0)<5||!available.length)return null;
    return available[(history.count-5)%available.length];
  }
  const frameKind=new Map(Object.entries(TRAVEL_FRAME_WORDS).flatMap(([kind,words])=>words.split(' ').map(word=>[word,kind])));
  function framedRecording(e,crew){
    const kind=frameKind.get(e.w[0])||'quote',[first,last,meaning]=TRAVEL_FRAMES[kind][crew];
    const spoken=[first,e.w[0],last],jp=spoken.join('');
    const parts=spoken.map((part,i)=>i===1?{text:e.w[1],bank:wordBank(e)}:{text:part,bank:{name:'recall',id:'crew',key:part}}).filter(p=>p.text);
    // Only natural clip completion advances this sequence. Closing the dialogue or pressing replay cancels it.
    const play=()=>{const next=i=>{if(parts[i])playText(parts[i].text,1,parts[i].bank,()=>next(i+1));};next(0);};
    return {jp,zh:meaning.replace('□',e.w[2].split(/[，,；;]/u)[0].replace(/[(（][^()（）]*[)）]/gu,'').trim()||e.w[2]),surface:e.w[0],play};
  }
  function wordBank(entry){
    if(entry.bank?.name)return entry.bank;
    for(const [name,bank] of [['words',AUDIO_WORDS],['scene',AUDIO_SCENE],['gloss',AUDIO_GLOSS]]){
      if(bank[entry.id]?.[entry.w[1]])return {name,id:entry.id,key:entry.w[1]};
    }
    return entry.id;
  }
  function start(lesson,scene,slot){
    const log=tracker();if(log.pending[slot])return log.pending[slot];
    const choices=learnedBefore(lesson);if(!choices.length)return null;
    const e=nextWord(lesson,choices),history=log.words[e.key],ref=nextSample(e,lesson,scene,history),surface=ref?sample(ref).surface:e.w[0];
    const distractions=[],seen=new Set([clean(surface),...e.w.slice(0,2).map(clean)]);
    const words=[...choices.map(x=>x.w),...VOCAB[e.id]];
    for(const w of words){
      if(seen.has(clean(w[0]))||seen.has(clean(w[1]))||w[2]===e.w[2])continue;
      distractions.push(w[0]);seen.add(clean(w[0]));seen.add(clean(w[1]));
      if(distractions.length===3)break;
    }
    const crew=((history?.firstCrew??(log.total%5))+(history?.count||0))%5;
    const run={e,ref,crew,firstCrew:history?.firstCrew??crew,choices:CourseModel.shuffle([surface,...distractions]),draft:'',complete:false,wrong:[]};
    log.pending[slot]=run;save();return run;
  }
  function grade(run,lesson,slot){
    if(run.complete)return;
    const log=tracker(),{e,ref}=run;
    const h=log.words[e.key]||={count:0,clips:[],firstCrew:run.firstCrew};
    h.count++;h.last=++log.total;
    if(ref){const k=ref.slice(0,4).join('.');if(!h.clips.includes(k))h.clips.push(k);}
    const visits=log.sources[lesson]||={};visits[e.id]=(visits[e.id]||0)+1;
    (log.originLast||={})[e.id]=log.total;
    run.complete=true;
    if(!run.missed&&!run.hinted)wordMemory.grade(e.w,e.id,true);
    if(slot[0]==='s')log.stops[slot]=true;
    save();
  }
  function present(lesson,scene,slot,run,back,inline=''){
    const {e,crew}=run,c=TRAVEL_CUES[crew],record=run.ref?sample(run.ref):framedRecording(e,crew);
    const surface=record?.surface||e.w[0];
    const cue=(kind)=>playText(c[kind][0],1,{name:'recall',id:'crew',key:kind+crew});
    const original=()=>record.play?record.play():playText(record.jp,1,record.bank);
    const leave=()=>{if(modal.open)closeModal();back?.();};
    const answerForms=()=>{
      const forms=[surface];if(surface===e.w[0]||fold(surface)===fold(e.w[1]))forms.push(e.w[1]);
      else if(record.kana){
        // Detect a kana spelling of an inflected form only when it occurs in the actual line reading.
        const stem=surface.match(/^[\p{Script=Han}]+/u)?.[0];
        if(stem&&e.w[0].startsWith(stem)){
          const ending=e.w[0].slice(stem.length),writtenKana=fold(e.w[1]);
          if(writtenKana.endsWith(fold(ending))){
            const candidate=writtenKana.slice(0,writtenKana.length-ending.length)+fold(surface.slice(stem.length));
            if(fold(record.kana).includes(candidate))forms.push(candidate);
          }
        }
      }
      return forms;
    };
    function check(answer){
      if(!String(answer).trim()||run.complete)return;
      const ok=SpacedWords.accepts(answer,answerForms())||record&&[record.jp,record.kana].filter(Boolean).some(x=>clean(x)===clean(answer));
      if(ok){grade(run,lesson,slot);render();if(state.auto)cue('found');return;}
      if(!run.missed)wordMemory.grade(e.w,e.id,false);
      run.missed=true;
      if(run.choices.includes(answer)&&!run.wrong.includes(answer))run.wrong.push(answer);
      save();render(true);
    }
    function render(focus=false){
      const done=run.complete;
      const response=done?c.found:c.ask;
      const voiced=button(done?'found':'ask','听留言','伝言を聞く','audio-btn');
      const showZh=run.showZh??(Immersion.level()<2);
      const spoken='<div class="reply-exchange"><h3>'+E(label(...c.person))+'</h3><p class="reply-jp" lang="ja">'+E(response[0])+'</p>'+
        (showZh?'<p class="translation">'+Immersion.mixed(response[1])+'</p>':'')+voiced+
        button('translation',showZh?'收起中文':'看中文',showZh?'訳を閉じる':'中国語で確認','text-button')+'</div>';
      let sheet;
      if(inline){
        stopAudio();
        const board=document.getElementById('stage-content');
        const headline='<div class="trip-cue"><b>'+E(label(...c.person))+'</b><small>'+E(label('第 '+e.id+' 站的声音','第'+e.id+'駅の声'))+'</small></div>';
        const options='<div class="course-tiles">'+run.choices.map((v,i)=>'<button type="button" lang="ja" class="course-tile" data-delivery="pick" data-value="'+i+'"'+
          (run.wrong.includes(v)?' disabled':'')+'>'+E(v)+'</button>').join('')+'</div>';
        const cloze=E(record.jp).split(E(surface)).join('<b class="word-blank" aria-label="填词处">＿＿</b>');
        const question='<p class="trail-jp" lang="ja">'+cloze+'</p>'+
          (showZh?'<p class="translation" data-original-zh>'+E(record.zh)+'</p>':'')+options+
          (run.missed?'<p role="status" class="course-note">'+E(label('听听原句，再试一次。','元の声を聞いて、もう一度。'))+'</p>':'')+
          '<div class="course-actions">'+button('original','听原句','元の声','audio-btn')+button('translation',showZh?'收起中文':'看中文',showZh?'訳を閉じる':'中国語','text-button')+'</div>'+
          '<details class="trip-more"><summary>'+E(label('自己写','自分で書く'))+'</summary><form class="reply-field" data-recall-form>'+
          '<label>'+E(label('缺少的词','足りない言葉'))+'<input name="reply" lang="ja" autocomplete="off" maxlength="180" value="'+E(run.draft)+'"></label><button class="btn" type="submit">'+E(label('确认','決定'))+'</button></form></details>';
        const greeting='<p class="trail-jp" lang="ja">'+E(response[0])+'</p>'+
          (showZh?'<p class="translation">'+Immersion.mixed(response[1])+'</p>':'')+
          (done?'<p class="course-body" lang="ja">'+E(record.jp)+'</p>':'')+
          '<div class="course-actions">'+voiced+button('translation',showZh?'收起中文':'看中文',showZh?'訳を閉じる':'中国語','text-button')+
          (done?button('leave','接着找线索','続きを聞く','btn primary-btn'):button('solve','补上一个词','言葉を補う','btn primary-btn'))+'</div>';
        board.innerHTML='<section class="course-card travel-recall">'+headline+(done||!run.solve?greeting:question)+'</section>';
        board.scrollTop=0;sheet=board.querySelector('.travel-recall');
      }else{
      let content;
      if(done){
        content='<div class="reply-exchange"><p class="reply-jp" lang="ja">'+E(record?.jp||surface)+'</p>'+
          (showZh?'<p class="translation">'+Immersion.mixed(record?.zh||e.w[2])+'</p>':'')+
          button('original','再听原声','録音をもう一度','audio-btn')+'</div>'+spoken+
          '<div class="course-actions">'+button('leave','继续旅程','旅を続ける','btn primary-btn')+button('more','再帮一位','もう一人手伝う')+'</div>';
      }else{
        const blank='<b class="word-blank" aria-label="填词处">＿＿</b>';
        const cloze=record?'<p class="reply-jp" lang="ja">'+E(record.jp).split(E(surface)).join(blank)+'</p>':'';
        content=spoken+'<div class="reply-exchange">'+cloze+
          (showZh?'<p data-original-zh>'+E(record.zh)+'</p>':'')+
          button('original','听录音找线索','録音から探す','audio-btn')+'</div>'+
          '<div class="course-tiles">'+run.choices.map((v,i)=>'<button type="button" lang="ja" class="btn compact" data-delivery="pick" data-value="'+i+'"'+(run.wrong.includes(v)?' disabled':'')+'>'+E(v)+'</button>').join('')+'</div>'+
          '<form class="reply-field" data-recall-form><label>'+E(label('或写出空缺的日语','または日本語で書く'))+'<input lang="ja" autocomplete="off" maxlength="180" value="'+E(run.draft)+'"></label><button class="btn" type="submit">'+E(label('交给对方','相手に渡す'))+'</button></form>'+
          (run.missed?'<p role="status" class="course-note">'+E(label('再听一遍，注意原句里的词形。','録音をもう一度聞いて、言葉の形に注意しましょう。'))+'</p>':'')+
          '<div class="course-actions">'+button('skip','先赶路','先に進む','text-button')+'</div>';
      }
      openModal(label(...c.duty),'<section class="course-plan reply-sheet travel-recall"><small class="course-meta">'+E(label('第 '+e.id+' 站留下的声音','第'+e.id+'駅で出会った言葉'))+'</small><h2>'+E(label(...c.duty))+'</h2><p>'+Immersion.html(...c.scene)+'</p>'+content+'</section>');
      sheet=body.querySelector('.travel-recall');
      }
      const field=sheet.querySelector('input');
      if(field){
        field.oninput=()=>{run.draft=field.value;save();};
        sheet.querySelector('form').onsubmit=event=>{event.preventDefault();check(field.value);};
        if(focus&&run.draft){const details=field.closest('details');if(details)details.open=true;field.focus({preventScroll:true});}
      }
      sheet.onclick=event=>{
        const target=event.target.closest('[data-delivery]');if(!target)return;
        const op=target.dataset.delivery;
        if(op==='solve'){run.solve=true;save();render();return;}
        if(op==='pick')check(run.choices[Number(target.dataset.value)]);
        if(op==='ask'||op==='found')cue(op);
        if(op==='translation'){run.showZh=!showZh;save();render();}
        if(op==='original'){if(!run.complete){run.hinted=true;save();}original();}
        if(op==='skip'||op==='leave'){
          if(slot[0]==='s')tracker().stops[slot]=true;
          delete tracker().pending[slot];save();leave();
        }
        if(op==='more'){
          delete tracker().pending[slot];save();
          open(lesson,back);
        }
      };
    }
    render();if(state.auto&&inline!=='restore'&&!run.solve)cue(run.complete?'found':'ask');
  }
  function guided(lesson,scene,back,restore=false){
    const slot='s'+lesson+'-'+scene,log=tracker();
    if(!log.pending[slot]&&(restore||log.stops[slot]||lesson<2))return false;
    const run=start(lesson,scene,slot);if(!run)return false;
    run.inline=true;save();
    present(lesson,scene,slot,run,back,restore?'restore':'begin');return true;
  }
  function offer(lesson,scene,back,heard=[]){
    const slot='s'+lesson+'-'+scene,log=tracker();
    if(log.stops[slot]&&!log.pending[slot])return false;
    // Alternate a spoken reply with the existing listening errand. Keep a saved errand resumable.
    if(!log.pending[slot]&&(lesson===1||[1,3,5,7].includes(scene))){
      const finish=()=>{log.stops[slot]=true;save();back?.();};
      if(OralCoach.offer(lesson,'story-'+slot,finish,scene!==5&&scene!==0,heard))return true;
    }
    if(lesson<=1)return false;
    const run=start(lesson,scene,slot);if(!run)return false;
    present(lesson,scene,slot,run,back);return true;
  }
  function open(lesson,back){
    const slot='free'+lesson,scene=state.storyJourneys?.[lesson]?.scene??-1,run=start(lesson,scene,slot);
    if(!run){
      openModal(label('展览来信','展示の便り'),'<section class="course-plan"><h2>'+E(label('展览来信','展示の便り'))+'</h2><p>'+Immersion.html('第一站的词会在下一站派上用场。先去跟镇上的人说说话。','前の町で覚えた言葉が、次の町で役に立ちます。まず町の人と話してみましょう。')+'</p>'+button('return','回到现场','元の場所へ','btn primary-btn')+'</section>');
      body.querySelector('[data-delivery="return"]').onclick=()=>{closeModal();back?.();};
      return;
    }
    present(lesson,scene,slot,run,back);
  }
  return {offer,open,sample,guided};
})();
