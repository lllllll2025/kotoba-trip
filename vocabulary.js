/* ことばの練習 — cards and their progress belong to the learner, across chapters. */
(() => {
  const normalize=s=>String(s??'').normalize('NFKC').trim();
  const reading=s=>normalize(s).replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const identify=w=>'w:'+JSON.stringify([normalize(w[0]),reading(w[1])]);
  const sound=s=>reading(s).replaceAll('ぢ','じ').replaceAll('づ','ず').replaceAll('を','お').replaceAll('おう','おお').replaceAll('えい','ええ');
  const validTuple=w=>Array.isArray(w)&&w.length>=3&&w.slice(0,3).every(t=>typeof t==='string'&&t.trim());
  const size=3,pageSize=12;
  const labels={short:'本节词包',all:'本站全部',scene:'剧情词',text:'教材词',saved:'生词本',weak:'还不熟',known:'已掌握'};
  const statuses={new:'新词',seen:'已看过',learning:'练习中',review:'待巩固',weak:'还不熟',known:'已掌握'};
  const mix=list=>{
    const copy=list.slice();
    for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}
    return copy;
  };
  const button=(act,label,value='',className='btn',attrs='')=>'<button type="button" data-vocab="'+act+'" data-value="'+E(value)+'" class="'+className+'" '+attrs+'>'+label+'</button>';
  let migrated=false;
  let catalog=null,lessonId=1,scope='all',pageNo=0,listOpen=false;
  function data(){
    if(!state.vocabLearning||state.vocabLearning.version!==1)state.vocabLearning={version:1,records:{},sessions:{},covered:{}};
    if(!migrated){
      migrated=true;
      if(!state.vocabLearning.importedSeen){
        for(const [key,it] of Object.entries(state.immersion?.learned||{})){
          if(!validTuple(it.w)||state.vocabLearning.records[key]?.status&&state.vocabLearning.records[key].status!=='new')continue;
          const r=state.vocabLearning.records[key]||={w:it.w.slice(0,3),id:it.id,saved:false,errors:0};
          r.status='seen';r.views=Math.max(r.views||0,1);SpacedWords.migrate(r);
        }
        state.vocabLearning.importedSeen=true;
      }
      if(!state.vocabLearning.spaced){
        for(const record of Object.values(state.vocabLearning.records))SpacedWords.migrate(record);
        state.vocabLearning.spaced=1;save();
      }
    }
    return state.vocabLearning;
  }
  function source(){
    if(catalog)return catalog;
    const all=new Map(),perLesson=new Map();
    for(const l of window.LESSONS){
      const slots={scene:[],text:[]};
      const contextual=Array.isArray(window.LINE_GLOSS?.[l.id])?window.LINE_GLOSS[l.id].flat():[];
      for(const [kind,rows] of [['scene',[...l.words,...contextual]],['text',window.VOCAB[l.id]||[]]]){
        const local=new Set();
        for(const raw of rows){
          if(!validTuple(raw))continue;
          const key=identify(raw),entry={key,w:raw.slice(0,3),id:l.id};
          if(!all.has(key))all.set(key,entry);
          if(local.has(key))continue;
          local.add(key);slots[kind].push(entry);
        }
      }
      const joined=new Map();
      for(const entry of [...slots.scene,...slots.text])if(!joined.has(entry.key))joined.set(entry.key,entry);
      slots.all=[...joined.values()];perLesson.set(l.id,slots);
    }
    catalog={all,perLesson};return catalog;
  }
  function entryFor(key,id=lessonId) {
    const fromLesson=source().perLesson.get(id)?.all.find(e=>e.key===key);
    const record=data().records[key];
    if(fromLesson)return fromLesson;
    if(record?.w)return {key,w:record.w,id:record.id};
    return source().all.get(key);
  }
  function note(entry) {
    const all=data().records;
    if(!all[entry.key])all[entry.key]={w:entry.w.slice(),id:entry.id,status:'new',saved:false,views:0,errors:0};
    return all[entry.key];
  }
  function seen(raw,id){
    if(!validTuple(raw))return;
    const r=note({key:identify(raw),w:raw.slice(0,3),id});
    if(r.status==='new')r.status='seen';
    if(r.status==='seen')SpacedWords.migrate(r);
    r.views=(r.views||0)+1;
  }
  function grade(raw,id,correct){
    if(!validTuple(raw))return;
    const r=note({key:identify(raw),w:raw.slice(0,3),id});
    SpacedWords.grade(r,correct);window.Immersion?.changed();save();
  }
  function scheduled(){
    return Object.entries(data().records).filter(([,r])=>r.review&&validTuple(r.w))
      .map(([key,r])=>({key,id:r.id,w:r.w,due:r.review.due,level:r.review.level,practiced:r.review.practiced||0}))
      .sort((a,b)=>a.due-b.due||a.practiced-b.practiced||a.key.localeCompare(b.key));
  }
  window.wordMemory={seen,grade,identify,entryFor,scheduled,
    due:()=>scheduled().filter(e=>e.due<=SpacedWords.calendarDay()),
    status:raw=>data().records[identify(raw)]?.status||'new'};
  function add(raw,id) {
    if(!validTuple(raw))return false;
    const w=raw.slice(0,3),key=identify(w),origin=Number(id)||state.lesson;
    const r=note({key,w,id:origin}),added=!r.saved;
    r.saved=true;save();notify(added?'已把「'+w[0]+'」加入生词本。':'「'+w[0]+'」已经在生词本里。');
    return added;
  }
  const isLocal=()=>['short','all','scene','text'].includes(scope);
  const slot=()=>scope==='short'?'unit-'+ShortCourses.current(state,lessonId):isLocal()?'lesson-'+lessonId+'-'+scope:'personal-'+scope;
  function entries(){
    if(scope==='short')return ShortCourses.pack(ShortCourses.current(state,lessonId)).map(w=>({w:w.slice(0,3),key:identify(w),id:lessonId}));
    if(isLocal())return source().perLesson.get(lessonId)?.[scope]||[];
    return Object.entries(data().records).filter(([,r])=>scope==='saved'?r.saved:r.status===scope)
      .map(([key,r])=>({key,w:r.w,id:r.id})).filter(e=>validTuple(e.w));
  }
  function pool(){
    const seen=new Set(data().covered[slot()]||[]);
    const priority=isLocal()?{new:0,seen:1,learning:1,weak:2,review:3,known:4}:{weak:0,seen:1,new:2,learning:2,review:3,known:4};
    return entries().filter(e=>!seen.has(e.key)).sort((a,b)=>{
      const ar=data().records[a.key],br=data().records[b.key];
      return (priority[ar?.status||'new']-priority[br?.status||'new'])||((br?.errors||0)-(ar?.errors||0));
    });
  }
  function mount(caption,html){
    openModal(caption,'<div class="vt">'+html+'</div>');
    body.querySelector('.vt').addEventListener('click',onAction);
  }
  function tab(key){
    return button('scope',E(labels[key]),key,'vt-tab','aria-pressed="'+(scope===key)+'"');
  }
  const stateOf=key=>data().records[key]?.status||'new';
  function heading(kicker,title,summary=''){
    return '<header class="vt-head"><span class="vt-meta">'+E(kicker)+'</span><h2>'+E(title)+'</h2>'+(summary?'<p>'+E(summary)+'</p>':'')+'</header>';
  }
  function wordList(list) {
    const max=Math.max(1,Math.ceil(list.length/pageSize));pageNo=Math.max(0,Math.min(pageNo,max-1));
    if(!list.length)return '';
    const rows=list.slice(pageNo*pageSize,(pageNo+1)*pageSize).map(e=>{
      const r=data().records[e.key],tag=statuses[stateOf(e.key)],token=encodeURIComponent(e.key),practice=window.OralCoach?.status(e.w,e.id);
      return '<article class="vt-row"><span class="vt-row-word"><small lang="ja">'+E(e.w[1])+'</small><b lang="ja">'+E(e.w[0])+'</b></span><span class="vt-gloss">'+E(e.w[2])+'<small>教材第 '+pad(e.id)+' 课 · '+tag+(practice?.used?' · 已说过 '+practice.used+' 种情境':'')+'</small></span><div>'+
        (practice?button('oral-word','练一句',token,'vt-mini'):'')+
        button('play-word',icon('volume',16)+'<span>听</span>',token,'vt-mini','aria-label="播放 '+E(e.w[0])+'"')+
        button(r?.saved?'remove':'add',r?.saved?'移出生词本':'加入生词本',token,'vt-mini')+'</div></article>';
    }).join('');
    return '<div class="vt-wordlist">'+rows+'</div>'+(max>1?'<nav class="vt-pager" aria-label="词表翻页">'+button('page','上一页',-1,'btn compact',pageNo===0?'disabled':'')+'<span>'+(pageNo+1)+' / '+max+'</span>'+button('page','下一页',1,'btn compact',pageNo===max-1?'disabled':'')+'</nav>':'');
  }
  function home() {
    const l=window.LESSONS.find(l=>l.id===lessonId),arr=entries(),remaining=pool();
    const current=data().sessions[slot()],unfinished=current&&current.phase!=='done';
    const known=arr.filter(e=>stateOf(e.key)==='known').length,weak=arr.filter(e=>stateOf(e.key)==='weak').length;
    const groupTabs='<div class="vt-tabs" aria-label="选择本课词汇范围">'+['short','text','scene','all'].map(tab).join('')+'</div>';
    const personalTabs='<div class="vt-tabs vt-personal" aria-label="个人词汇分类">'+['saved','weak','known'].map(tab).join('')+'</div>';
    const encountered=arr.filter(e=>stateOf(e.key)!=='new').length;
    const name=scope==='short'?'本节词包':isLocal()?'本站单词':labels[scope];
    let empty='还没有收藏。遇到陌生的词时，在句子词解或这里的词表点「加入生词本」。';
    if(scope==='weak')empty='目前没有标为「还不熟」的词。学习中标记不熟或听辨答错的词会出现在这里。';
    if(scope==='known')empty='第一次能主动想起后，隔天到期再答对两次，词语就会出现在这里。';
    const deck=unfinished?button('resume','继续这组词','','btn primary-btn'):remaining.length?
      button('start','开始学 '+Math.min(size,remaining.length)+' 个词','','btn primary-btn'):arr.length?
      button('reset-cycle','再复习一轮','','btn primary-btn'):'';
    mount('词汇学习',heading(scope==='short'?'第 '+pad(ShortCourses.current(state,lessonId))+' 课 · '+SHORT_STORIES[ShortCourses.current(state,lessonId)].title:isLocal()?'教材第 '+pad(lessonId)+' 课 · '+l.title:'跨课复习',name)+btn('word-review','今日复习 · '+wordMemory.due().length,'btn compact','repeat')+groupTabs+personalTabs+
      '<div class="vt-summary"><div><strong>'+(isLocal()?'每次 <em>3</em> <small>词</small>':arr.length+' <small>个词</small>')+'</strong><p>'+(isLocal()?'已接触 '+encountered+' / '+arr.length+' · ':'')+'已掌握 '+known+' · 还不熟 '+weak+'</p></div>'+deck+'</div>'+
      (arr.length?'<p class="vt-guide">每次最多三个词，练听辨、开口和回想。可以随时回短课，学过的词会记下来。</p>':'<p class="vt-empty">'+E(empty)+'</p>')+
      (arr.length?button('list',listOpen?'收起词表':'打开词表（'+arr.length+'）','','text-button'): '')+(listOpen?wordList(arr):''));
  }
  function begin(){
    const group=pool().slice(0,size);
    if(!group.length){home();return;}
    // Snapshot the reading, gloss and originating lesson as shown when this set started.
    // The same written form can appear in several chapters with a more specific gloss.
    const snapshots=Object.fromEntries(group.map(e=>[e.key,e]));
    data().sessions[slot()]={phase:'cards',group:group.map(e=>e.key),queue:group.map(e=>e.key),snapshots,
      newKeys:group.filter(e=>stateOf(e.key)==='new').map(e=>e.key),repeated:[],claims:{},turned:false,guess:'',qs:[],qi:0,answers:[]};
    save();showCard(true);
  }
  const session=()=>data().sessions[slot()];
  function get(s,key){return s.snapshots[key]||entryFor(key);}
  function stageBack(){return button('home','回到词单','','text-button');}
  function showCard(auto=false){
    const s=session(),key=s.queue[0],e=get(s,key),r=data().records[key];
    const repeated=s.repeated.includes(key),turned=s.turned;
    const first=s.newKeys?.includes(key)&&!repeated&&!turned;
    const focus=first?'<div class="vt-faceanswer"><small>词义</small><strong>'+E(e.w[2])+'</strong></div>'+
      WordExamples.detail(e.w,e.id)+'<p class="vt-guide">听读音，照着说一遍。等会儿会把词义藏起来。</p><div class="vt-actions">'+
      button('intro','稍后再看一次','weak','btn')+button('intro',s.queue.length===1?'去听辨':'下一张词卡','next','btn primary-btn')+'</div>':turned?'<div class="vt-faceanswer"><small>词义</small><strong>'+E(e.w[2])+'</strong></div>'+
      (s.guess?'<p class="vt-guessline">刚才的回想：'+E(s.guess)+'</p>':'')+
      WordExamples.detail(e.w,e.id)+'<p class="vt-guide">能独立想起词义，就选「能想起」。还不熟会加入生词本，在本组再现一次。</p><div class="vt-actions">'+button('rate','还不熟','weak','btn')+button('rate','能想起','yes','btn primary-btn')+'</div>':
      '<label class="vt-prompt" for="vt-recall">这个词是什么意思？</label><input id="vt-recall" type="text" autocomplete="off" placeholder="默想，或写下你的猜测（可选）" maxlength="120"><div class="vt-actions">'+button('flip','翻卡看词义','','btn primary-btn')+'</div>';
    mount('学习词卡',heading(repeated?'不熟词再相遇':'学词卡',first?'认识这个新词':'先听一遍，想想词义')+
      '<div class="vt-progress"><span>本组 '+s.group.length+' 词</span><span>'+Object.keys(s.claims).length+' 个已核对</span></div>'+
      '<article class="vt-flash"><span class="vt-meta">教材第 '+pad(e.id)+' 课</span><p class="vt-reading" lang="ja">'+E(e.w[1])+'</p><h3 lang="ja">'+E(e.w[0])+'</h3>'+
      button('card-sound',icon('volume',16)+' 重听日语','','audio-btn')+(r?.saved?'<span class="vt-saved">已收入生词本</span>':'')+'</article>'+focus+'<div class="vt-back">'+stageBack()+'</div>');
    if(auto&&state.auto)playText(e.w[1],1,e.id);
    const inp=body.querySelector('#vt-recall');if(inp)inp.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();flip();}});
  }
  function flip(){
    const s=session();if(!s||s.turned||s.phase!=='cards')return;
    s.guess=(body.querySelector('#vt-recall')?.value||'').trim();s.turned=true;
    const r=note(get(s,s.queue[0]));r.views++;if(r.status==='new')r.status='seen';save();
    window.Immersion?.changed();showCard();
  }
  function rate(remembered){
    const s=session();if(!s?.turned||s.phase!=='cards')return;
    const key=s.queue.shift(),e=get(s,key),r=note(e);s.claims[key]=remembered;
    if(!remembered){
      if(!s.repeated.includes(key))grade(e.w,e.id,false);
      if(!s.repeated.includes(key)){s.repeated.push(key);s.queue.splice(Math.min(2,s.queue.length),0,key);}
    } else if(!r.review)r.status='learning';
    s.turned=false;s.guess='';
    if(!s.queue.length)prepareQuiz(s);
    save();resume(true);
  }
  function prepareQuiz(s){
    s.phase='quiz';
    const group=s.group.map(k=>get(s,k));
    s.qs=mix(group).map(target=>{
      const candidates=[...mix(group),...mix(source().perLesson.get(target.id)?.all||[])];
      const opts=[target],forms=new Set([normalize(target.w[0])]),sounds=new Set([sound(target.w[1])]),meanings=new Set([normalize(target.w[2])]);
      for(const e of candidates){
        const [jp,kan,zh]=e.w;
        if(forms.has(normalize(jp))||sounds.has(sound(kan))||meanings.has(normalize(zh)))continue;
        forms.add(normalize(jp));sounds.add(sound(kan));meanings.add(normalize(zh));opts.push(e);
        if(opts.length===3)break;
      }
      // A one-word custom notebook still gets credible foils from the word's own lesson.
      const choices=mix(opts);
      return {key:target.key,choices:choices.map(e=>[e.w[0],e.w[2]]),correct:choices.indexOf(target)};
    });
    s.qi=0;s.answers=[];
  }
  function showQuiz(auto=false){
    const s=session(),q=s.qs[s.qi],e=get(s,q.key),picked=s.answers[s.qi],answered=Number.isInteger(picked);
    mount('词汇听辨',heading('本组听辨 · '+(s.qi+1)+' / '+s.qs.length,'你听到的是哪个意思？')+
      button('quiz-sound',icon('volume',16)+' 听日语发音','','audio-btn')+'<div class="vt-choices">'+q.choices.map(([jp,zh],n)=>button('answer','<span>'+String.fromCharCode(65+n)+'</span><b>'+E(zh)+'</b>',n,'vt-choice '+(answered&&n===q.correct?'vt-correct':answered&&n===picked?'vt-wrong':''),answered?'disabled':'')).join('')+'</div>'+
      (answered?'<p class="vt-explain" role="status"><b>'+(picked===q.correct?'听对了。':'这次听到的是「'+E(e.w[0])+'」。')+'</b> '+E(e.w[1])+' · '+E(e.w[2])+'</p>':'')+
      '<div class="vt-actions">'+stageBack()+(answered?button('advance',s.qi===s.qs.length-1?'试着说出日语':'下一题','','btn primary-btn'):'')+'</div>');
    if(auto&&!answered&&state.auto)playText(e.w[1],1,e.id);
  }
  function answer(i){
    const s=session();if(!s||s.phase!=='quiz'||Number.isInteger(s.answers[s.qi]))return;
    const q=s.qs[s.qi];if(!q.choices[i])return;
    s.answers[s.qi]=i;
    const e=get(s,q.key);
    if(i!==q.correct&&!s.repeated.includes(q.key))grade(e.w,e.id,false);
    save();showQuiz();
  }
  function showRecall(){
    const s=session(),round=s.recall,key=round.queue[round.at],e=get(s,key);
    mount('词汇回想',heading('开口回想 · '+(round.at+1)+' / '+round.queue.length,'这个词用日语怎么说？')+
      '<div class="word-recall"></div><div class="vt-back">'+stageBack()+'</div>');
    attachWordRound(body.querySelector('.word-recall'),round,{
      forms:e.w.slice(0,2),written:e.w[0],reading:e.w[1],meaning:e.w[2],example:WordExamples.detail(e.w,e.id),play:()=>playText(e.w[1],1,e.id),
      onGrade:ok=>{
        const q=s.qs.findIndex(v=>v.key===key);
        if(s.answers[q]===s.qs[q].correct&&!s.repeated.includes(key))grade(e.w,e.id,ok);
      },
      onAdvance:done=>{if(done)finish(s);else showRecall();}
    });
  }
  function finish(s){
    s.phase='done';
    data().covered[slot()]=[...new Set([...(data().covered[slot()]||[]),...s.group])];save();showResult();
  }
  function showResult(){
    const s=session(),right=s.qs.filter((q,i)=>s.answers[i]===q.correct).length;
    const weak=s.group.filter(k=>stateOf(k)==='weak'),remaining=pool().length;
    mount('本组学词结果',heading('本组已保存','听对 '+right+' / '+s.qs.length+' 个词')+
      '<p class="vt-guide">本组确认掌握 '+s.group.filter(k=>stateOf(k)==='known').length+' 个，待巩固 '+s.group.filter(k=>stateOf(k)==='review').length+' 个，还不熟 '+weak.length+' 个。到期后在「今日复习」里再试。</p>'+
      '<div class="vt-result">'+s.group.map(k=>{const e=get(s,k);return '<p><span><b lang="ja">'+E(e.w[0])+'</b> '+E(e.w[2])+'</span><small>'+statuses[stateOf(k)]+'</small></p>';}).join('')+'</div>'+
      '<div class="vt-actions">'+stageBack()+(weak.length?button('scope','查看不熟词','weak','btn'):'')+(remaining?button('start','下一组 '+Math.min(size,remaining)+' 词','','btn primary-btn'):'')+'</div>');
  }
  function resume(auto=false) {
    const s=session();if(!s){home();return;}
    if(s.phase==='cards')showCard(auto);else if(s.phase==='quiz')showQuiz(auto);else if(s.phase==='recall')showRecall();else showResult();
  }
  function onAction(ev){
    const b=ev.target.closest('[data-vocab]');if(!b||b.disabled)return;
    const a=b.dataset.vocab,v=b.dataset.value;
    if(a==='scope'&&Object.hasOwn(labels,v)){scope=v;pageNo=0;listOpen=!isLocal();home();return;}
    if(a==='home'){home();return;}
    if(a==='list'){listOpen=!listOpen;home();return;}
    if(a==='page'){pageNo+=Number(v);home();return;}
    if(a==='start'){begin();return;}
    if(a==='resume'){resume(true);return;}
    if(a==='reset-cycle'){data().covered[slot()]=[];save();begin();return;}
    if(['add','remove','play-word','oral-word'].includes(a)){
      const key=decodeURIComponent(v),e=entries().find(w=>w.key===key);if(!e)return;
      if(a==='oral-word'){OralCoach.offerWord(e.w,e.id,home);return;}
      if(a==='play-word'){playText(e.w[1],1,e.id);return;}
      if(a==='add')add(e.w,e.id);else {note(e).saved=false;save();notify('已从生词本移出，学习记录仍保留。');}
      home();return;
    }
    const s=session();if(!s)return;
    if(a==='card-sound'){const e=get(s,s.queue[0]);playText(e.w[1],1,e.id);return;}
    if(a==='quiz-sound'){const e=get(s,s.qs[s.qi].key);playText(e.w[1],1,e.id);return;}
    if(a==='intro'&&s.phase==='cards'&&s.newKeys?.includes(s.queue[0])&&!s.repeated.includes(s.queue[0])){
      const r=note(get(s,s.queue[0]));r.views++;if(r.status==='new')r.status='seen';
      window.Immersion?.changed();s.turned=true;
      const e=get(s,s.queue[0]),next=()=>rate(v==='next');
      if(!OralCoach.offerWord(e.w,e.id,next,'card-'+slot()+'-'+e.key))next();return;
    }
    if(a==='flip')flip();
    else if(a==='rate')rate(v==='yes');
    else if(a==='answer')answer(Number(v));
    else if(a==='advance'&&s.phase==='quiz'&&Number.isInteger(s.answers[s.qi])){
      if(s.qi+1>=s.qs.length){s.phase='recall';s.recall=startRecallRound(mix(s.group));save();showRecall();}else{s.qi++;save();showQuiz(true);}
    }
  }
  window.openVocab=(mode='lesson',optionalLessonId)=>{
    lessonId=Number(optionalLessonId)||state.lesson;if(!source().perLesson.has(lessonId))lessonId=state.lesson;
    scope=({lesson:'text',book:'saved',notebook:'saved',mastered:'known',textbook:'text',unfamiliar:'weak'})[mode]||
      (Object.hasOwn(labels,mode)?mode:'all');
    if(mode==='lesson'){
      const pending=['text','all','scene'].find(k=>{const s=data().sessions['lesson-'+lessonId+'-'+k];return s&&s.phase!=='done';});
      if(pending)scope=pending;
    }
    pageNo=0;listOpen=!isLocal();home();
  };
  window.addVocabEntry=add;
  window.hasVocabEntry=raw=>validTuple(raw)&&Boolean(data().records[identify(raw)]?.saved);
})();
