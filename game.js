'use strict';
const lessons=(window.LESSONS||[]).slice().sort((a,b)=>a.id-b.id);
const CHAPTERS=[
 ['京都','春日喫茶','咖啡杯的轻响','喫茶'],['京都','巷口来信','石板路的脚步','町家'],['奈良','商店街散步','小鹿的铃音','鹿影'],['大阪','厨房里的约定','煎锅里的滋滋声','台所'],
 ['神户','港边来客','远航船的汽笛','汽笛'],['濑户内海','岛上的慢信','潮水拍岸','潮音'],['广岛','电车经过时','电车铃声','電車'],['金泽','手作之声','工房的敲击声','手業'],
 ['东京','书页之间','书页的沙沙声','書店'],['镰仓','海风列车','铁道旁的海浪','海風'],['仙台','祭典前夜','祭典的鼓点','七夕'],['京都','回到喫茶店','旅人们的问候','帰路']
];
const main=document.querySelector('#main'), modal=document.querySelector('#modal'), body=document.querySelector('#modal-body');
const KEY='kotobatabi-journal-v1';
let state;
try{state=JSON.parse(localStorage.getItem(KEY))||{}}catch{state={}}
const returningTraveler=Object.keys(state).length>0;
state={lesson:1,progress:{},done:[],marks:[],miss:[],wordMiss:[],auto:true,translate:true,...state};
if(!lessons.some(l=>l.id===state.lesson))state.lesson=1;
let page=state.travelMap?.open||!returningTraveler?'walk':'story',reveal=false,quizResult=null,toastTimer,recordLocation=false;
const pad=n=>String(n).padStart(2,'0');
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lesson=()=>lessons.find(l=>l.id===state.lesson);
const unit=()=>Math.ceil(state.lesson/4);
const chapter=()=>CHAPTERS[unit()-1];
function progress(){return state.progress[state.lesson]||=(state.done.includes(state.lesson)?{phase:'complete',line:0,q:0}:{phase:'talk',line:0,q:0})}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{notify('浏览器存储不可用，本次学习记录将保留到页面关闭。')}}
function notify(msg){const t=document.querySelector('.toast'); t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true},3000)}
function btn(action,label,cls='btn',glyph='',attrs=''){return '<button type="button" class="'+cls+'" data-action="'+action+'" '+attrs+'>'+(glyph?icon(glyph):'')+label+'</button>'}
function chapterDone(n){return ShortCourses.completed(state,n)===8}
const earned=()=>CHAPTERS.filter((_,i)=>chapterDone(i+1)).length;

function chapterImage(n){return 'assets/place-'+n+'.webp'}
function seal(n=unit(),small=false){const c=CHAPTERS[n-1];return '<div aria-hidden="true" class="ink-seal '+(small?'small-seal':'')+'"><div><small>旅 行 記 念</small>'+icon(n===1||n===12?'arc':(['map','leaf','coffee','bag','stamp','book'][(n-2)%6]),32)+'<b>'+E(c[0])+'</b></div></div>'}
let player=null,playId=0,raf=0,utter=null,activeKey=null;
function showPlaying(on){document.querySelectorAll('[data-action="play-line"] .play-symbol').forEach(el=>el.innerHTML=icon(on?'pause':'play',13));document.body.classList.toggle('voicing',on)}
function stopAudio(){
 activeKey=null;playId++;cancelAnimationFrame(raf);
 if(player){player.onplaying=player.onended=player.onerror=player.onloadedmetadata=null;player.pause();player.removeAttribute('src');player.load();player=null;}
 dialogueVoices.stop();
 if(utter){utter.onend=utter.onerror=null;window.speechSynthesis?.cancel();utter=null;}
 showPlaying(false);
}
function banks(){return [['scene',window.AUDIO_SCENE],['words',window.AUDIO_WORDS],['gloss',window.AUDIO_GLOSS],['extra',window.AUDIO_EXTRA],['errands',window.AUDIO_ERRANDS],['course',window.AUDIO_COURSE],['short',window.AUDIO_SHORT],['story',window.AUDIO_STORY],['talk',window.AUDIO_TALK],['travel',window.AUDIO_TRAVEL],['recall',window.AUDIO_RECALL],['oral',window.AUDIO_ORAL],['oralguide',window.AUDIO_ORALGUIDE]]}
function lookup(key,bankHint){
 const all=banks().filter(([,data])=>data);
 function cue(name,id,k,data){
   const original=data?.[id];
   if(!original||!Object.hasOwn(original,k))return;
   const group=name+id,fix=window.AUDIO_RETAKE?.[group]?.[k];
   const spoken=window.CLIP_READINGS?.[group]?.[k];
   if(fix)return ['retake-'+group,...fix,spoken];
   return [name+'-'+id,...original[k],spoken];
 }
 if(bankHint&&typeof bankHint==='object')return cue(bankHint.name,bankHint.id,bankHint.key||key,all.find(([name])=>name===bankHint.name)?.[1]);
 for(const [name,data] of all){const entry=cue(name,bankHint??state.lesson,key,data);if(entry)return entry;}
 for(const [name,data] of all)for(const id of Object.keys(data)){const entry=cue(name,id,key,data);if(entry)return entry;}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopAudio();if(recordLocation)closeModal()}});
function autoPlay(text){if(state.auto&&text)playText(text)}
function refreshHeader(){
 document.querySelectorAll('.primary button').forEach(b=>{b.classList.toggle('active',b.dataset.action===(page==='walk'?'story':page));if(b.dataset.action===(page==='walk'?'story':page))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 const t=document.querySelector('.sound-toggle');t.innerHTML=icon(state.auto?'volume':'mute',17)+'<span>自动配音'+(state.auto?'开':'关')+'</span>';t.setAttribute('aria-pressed',state.auto);fillIcons()
}
function cleanupModal(){window.Immersion?.closeTip();window.stopComic?.();if(recordLocation){window.unmountSpeaking?.();recordLocation=false}stopAudio()}
function openModal(label,html){if(modal.open)cleanupModal();else stopAudio();document.querySelector('#modal-label').textContent=label;body.innerHTML=html;if(!modal.open)modal.showModal();body.scrollTop=0;modal.scrollTop=0}
function closeModal(){cleanupModal();if(modal.open)modal.close();refreshWordReviewPin();const tag=document.querySelector('.rival-pin span');if(tag&&window.rivalDueCount){const n=rivalDueCount();tag.textContent='反派复习'+(n?' · '+n:'')}}
modal.addEventListener('cancel',e=>{e.preventDefault();closeModal()});modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()}});
function resetResponse(){quizResult=null;reveal=false}
function openPage(p){worldObserver?.disconnect();routeObserver?.disconnect();closeModal();document.body.classList.remove('looking');document.body.classList.remove('travel-street');document.body.classList.toggle('immersive',p==='story'||p==='walk');if(p==='walk'||p==='story'){if(state.travelMap)state.travelMap.open=p==='walk';state.adventure=p;save()}page=p;resetResponse();render();window.scrollTo(0,0)}
function goLesson(id){
 if(!lessons.some(l=>l.id===id))return;
 LessonCourse.select(ShortCourses.current(state,id));
}
function render(){refreshHeader();if(page==='walk')TravelWorld.render();else if(page==='story')renderStory();else if(page==='route')renderRoute();else renderJournal()}
function timeline(){
 const p=progress(),l=lesson(),current=['talk','quiz','speak','complete'].indexOf(p.phase);
 const steps=[['听角色对话','听懂人物和现场线索','phones'],['情境闯关','听辨、应答与推理','flag'],['口语跟读','录下自己的日语回应','mic']];
 return '<section class="panel itinerary"><div class="panel-head"><h2>'+icon('flag',19)+'本课任务</h2><span class="count">'+Math.min(current,3)+' / 3</span></div><ol class="steps">'+steps.map(([name,desc,ic],i)=>'<li class="'+(i<current?'done':i===current?'now':'')+'"><span class="step-dot">'+(i<current?icon('check',13):pad(i+1))+'</span><div><b>'+name+'</b><small>'+desc+'</small></div></li>').join('')+'</ol><button data-action="lesson-notes" class="notes-link">'+icon('book',16)+'查看本课语法与词汇'+icon('next',14)+'</button></section>'
}
function passport(){return '<section class="passport"><div class="passport-band">'+icon('bag',18)+'<h2>旅行护照</h2><small>旅のパスポート</small></div><div class="pass-inner"><div><span class="micro">已完成课程</span><div class="pass-count">'+pad(ShortCourses.completed(state))+'<em> / 96 课</em></div></div>'+seal(unit(),true)+'</div><div class="progressbar"><i style="width:'+ShortCourses.completed(state)/96*100+'%"></i></div><button class="pass-link" data-action="passport">查看旅行印章<span>'+earned()+' / 12 '+icon('next',12)+'</span></button></section>'}
function refreshWordReviewPin(){
 const pin=document.querySelector('.word-due-pin');if(!pin||!window.wordMemory)return;
 const count=wordMemory.due().length;
 pin.hidden=!count;pin.textContent='今日复习 · '+Math.min(3,count)+' 词';
}
function renderStory(){
 const l=lesson(),n=unit(),p=progress(),c=chapter(),short=ShortCourses.current(state);
 document.body.classList.add('immersive');
 const due=window.rivalDueCount?.()||0;
 const ultra=l.id===1&&matchMedia('(min-aspect-ratio: 21/10)').matches;
 const spot=ultra?[39.7,39]:(window.NPC_SPOTS?.[l.id]||[l.id===1?40:50,l.id===1?46:40]);
 const imagePath=l.id===1?(ultra?'assets/kyoto.webp':'assets/kyoto-wide.webp'):'assets/scene-'+l.id+'.webp';
 main.innerHTML='<div class="world" id="world"><div class="world-plane" id="world-plane"><img class="world-art" alt="'+E(l.place+'的手绘场景')+'" src="'+imagePath+'" draggable="false"><button class="world-person" data-action="npc" style="--person-x:'+spot[0]+'%;--person-y:'+spot[1]+'%" aria-label="和'+E(l.speaker)+'交谈"><span>···</span>'+E(l.speaker)+'</button></div><div class="world-shade"></div></div>'+
 '<div class="world-top"><button class="world-title" data-action="course-plan" aria-label="查看本课学习计划"><span class="world-kicker"><i></i> CHAPTER '+pad(n)+'　/　'+E(c[0])+'篇</span><h1>'+E(SHORT_STORIES[short].title)+'</h1><span class="world-place">'+icon('pin',13)+E(l.place)+'<i></i>第 '+pad(short)+' / 96 课</span></button><button class="hud-small word-due-pin" data-action="word-review" hidden></button></div>'+
 '<div class="world-side"><button class="rival-pin" data-action="rival"><img src="assets/rival-tanuki.webp" alt=""><span>反派复习'+(due?' · '+due:'')+'</span></button></div>'+
 '<div class="world-dock"><div class="world-shortcuts">'+btn('travel-open',Immersion.pair('上街找人','町を歩く',2),'hud-small','compass')+'<span id="branch-link">'+btn('journey-enter','故事委托','hud-small','flag')+'</span>'+btn('course-plan','学习顺序','hud-small','flag')+btn('vocab-study','学单词','hud-small','book')+btn('lesson-notes','语法笔记','hud-small','pen')+btn('look','观景','hud-small','sun')+'</div><article id="stage-content" class="world-dialog" aria-label="故事对白与挑战"></article></div>'+
 '<div class="view-tools">'+btn('look','返回对话','hud-small','back')+btn('native-full','切换全屏','hud-small','map')+'</div>';
 renderStage();if(!document.querySelector('#world-plane').dataset.panReady)installPan(spot[0]);
}
function showQuest(){
 const l=lesson();openModal('本课任务','<div class="kicker">'+icon('pin',15)+E(l.place)+'</div><h2>'+E(l.title)+'</h2><p>'+E(l.goal)+'</p><div class="quest-layout">'+timeline()+passport()+'</div>')
}
let sceneFocus=.4,sceneTop=.5,worldObserver,frameScene;
function installPan(anchorX){
 const world=document.querySelector('#world'),plane=document.querySelector('#world-plane'),img=plane.querySelector('img');
 if(page!=='story')return;
 plane.dataset.panReady='1';sceneFocus=anchorX/100;
 // A partially decoded WebP can otherwise show the new roof above the
 // previous street. Keep a single backdrop until the chosen art is complete.
 img.style.visibility='hidden';
 img.onerror=()=>{
   if(!img.isConnected)return;
   const failed=img.src;
   if(/^https?:/u.test(failed)&&!failed.includes('retry=')){
     setTimeout(()=>{if(img.isConnected&&img.src===failed)img.src=failed+'?retry=1';},380);
     return;
   }
   img.onerror=null;img.src=chapterImage(unit());
 };sceneTop=.5;
 const tag=plane.querySelector('.world-person');
 const anchorY=parseFloat(tag.style.getPropertyValue('--person-y'));
 // Leave a clear strip of the scene for the resident even with a tall
 // writing panel. Manual camera movement always wins over auto framing.
 let manual=false;
 const fit=()=>{
  if(!plane.isConnected)return;
  const ratio=img.naturalWidth/img.naturalHeight||1.5;
  const w=world.clientWidth,h=world.clientHeight,portrait=w<h;
  if(!w||!h)return;
  const clear=document.body.classList.contains('looking');
  const title=document.querySelector('.world-top').getBoundingClientRect();
  const mast=document.querySelector('.mast').getBoundingClientRect();
  const dock=document.querySelector('.world-dock').getBoundingClientRect();
  const nearTop=portrait&&anchorY<19;
  const ay=anchorY/100,ax=anchorX/100;
  const target=h*(portrait?.245:.26);
  const minHeight=clear?h:Math.min(1.65*h,(h-target)/Math.max(.1,1-ay));
  const width=Math.max(w,h*ratio,minHeight*ratio),height=width/ratio;
  const dx=width-w,dy=height-h;
  if(!manual){
   const aimX=nearTop?(anchorY<10?.70:.65):.5;
   sceneFocus=dx>1?Math.max(0,Math.min(1,(width*ax-w*aimX)/dx)):.5;
   sceneTop=dy>1&&!clear?Math.max(0,Math.min(1,(height*ay-target)/dy)):.5;
  }
  const left=-dx*sceneFocus,top=-dy*sceneTop;
  Object.assign(plane.style,{width:width+'px',height:height+'px',left:left+'px',top:top+'px'});
  const x=left+width*ax;
  const lowBand=x>=title.left-38&&x<=title.right+38?Math.max(mast.bottom,title.bottom):mast.bottom;
  const aside=portrait&&(nearTop||lowBand+tag.offsetHeight+4>top+height*ay+8);
  tag.classList.toggle('at-side',aside);
  tag.style.left=aside?(Math.max(tag.offsetWidth*.65,x-Math.min(w*.32,130))-left)+'px':'var(--person-x)';
  const y=aside?Math.max(title.bottom+tag.offsetHeight+10,top+height*ay+36):Math.max(lowBand+tag.offsetHeight+6,top+height*ay);
  tag.style.top=(Math.min(dock.top-7,y)-top)+'px';
 };
 frameScene=()=>{manual=false;fit();};
 const revealScene=()=>{
   if(!plane.isConnected||!img.complete||!img.naturalWidth)return;
   fit();img.style.visibility='visible';
 };
 img.onload=revealScene;
 if(img.complete&&img.naturalWidth)revealScene();else fit();
 worldObserver?.disconnect();
 worldObserver=new ResizeObserver(fit);worldObserver.observe(world);worldObserver.observe(document.querySelector('.world-dock'));worldObserver.observe(document.querySelector('.world-top'));
 let down=null;
 world.onpointerdown=e=>{if(e.target.closest('button')||!e.isPrimary)return;down=[e.clientX,e.clientY,sceneFocus,sceneTop];world.setPointerCapture(e.pointerId)};
 world.onpointermove=e=>{if(!down)return;manual=true;const dx=plane.offsetWidth-world.clientWidth,dy=plane.offsetHeight-world.clientHeight;
 if(dx>1)sceneFocus=Math.max(0,Math.min(1,down[2]-(e.clientX-down[0])/dx));
 if(dy>1)sceneTop=Math.max(0,Math.min(1,down[3]-(e.clientY-down[1])/dy));fit()};
 world.onpointerup=world.onpointercancel=()=>{down=null};
}
function toggleLook(){
 document.body.classList.toggle('looking');frameScene?.();
 if(document.body.classList.contains('looking')){stopAudio();document.querySelector('.view-tools button')?.focus({preventScroll:true})}
 else document.querySelector('[data-action="look"]')?.focus({preventScroll:true})
}
function currentTurn(){return lesson().dialogue[Math.min(progress().line,lesson().dialogue.length-1)]}
function dialogActions(){const id=state.lesson+'-'+progress().line;return '<div class="line-tools">'+(state.blind?'':btn('gloss-line','这句生词','text-button','book'))+btn('blind',state.blind?'显示字幕':'盲听','text-button','phones')+(state.blind?'':btn('translation',state.translate?'隐藏译文':'显示译文','text-button','translate'))+btn('bookmark',state.marks.includes(id)?'已收藏':'收藏','text-button '+(state.marks.includes(id)?'marked':''),'bookmark')+'</div>'}
function renderStage(){
 if(page==='walk'){TravelWorld.render();return;}
 const l=lesson(),p=progress(),el=document.querySelector('#stage-content');
 refreshWordReviewPin();
 const artId=window.StoryJourney?.artId()||state.lesson,plane=document.querySelector('#world-plane');
 if(plane&&Number(plane.dataset.artId||state.lesson)!==artId){
   const wide=artId===1&&matchMedia('(min-aspect-ratio: 21/10)').matches;
   const image=plane.querySelector('img'),spot=wide?[39.7,39]:NPC_SPOTS?.[artId]||[40,46];
   plane.dataset.artId=artId;image.src=artId===1?(wide?'assets/kyoto.webp':'assets/kyoto-wide.webp'):'assets/scene-'+artId+'.webp';
   image.alt=LESSONS[artId-1].place;const person=plane.querySelector('.world-person');
   person.style.setProperty('--person-x',spot[0]+'%');person.style.setProperty('--person-y',spot[1]+'%');installPan(spot[0]);
 }
 const branch=document.querySelector('#branch-link'),sideQuest=window.StoryJourney?.active(),extra=window.LessonCourse&&!LessonCourse.showing();
 if(branch)branch.innerHTML=sideQuest||extra?btn('course-resume','回到短课','hud-small','back'):btn('journey-enter','故事委托','hud-small','flag');
 const heading=document.querySelector('.world-title h1');
 if(heading)heading.textContent=sideQuest?STORY_CHAPTERS[state.lesson].title:extra?l.title:SHORT_STORIES[ShortCourses.current(state)].title;
 if(window.StoryJourney?.render(el))return;
 if(window.LessonCourse?.render(el))return;
 if(window.WordTrail?.render(el))return;
 if(p.phase==='quiz'){el.innerHTML=quizHTML();return}
 if(p.phase==='complete'){el.innerHTML='<div class="stage-block result"><span class="kicker">'+icon('check',16)+' 任务完成</span><h2>'+E(l.title)+'</h2><p>'+E(l.outcome)+'</p><div class="controls">'+btn('trail-plan','本课词汇委托','btn','book')+btn('replay-lesson','重玩主线','btn','repeat')+btn(l.id===48?'passport':'next-lesson',l.id===48?'打开旅行护照':'前往下一课','btn primary-btn','ticket')+'</div></div>';return}
 if(p.phase==='speak'){el.innerHTML='<div class="stage-block"><div class="eyebrow">'+icon('mic')+' 口语任务</div><h2>轮到你开口了</h2><p class="target" lang="ja">'+E(l.speak[0])+'</p><p>'+E(l.speak[2])+'</p><div class="controls">'+btn('demo','听示范','btn','volume')+btn('speak-task','开始跟读','btn primary-btn','mic')+'</div></div>';return}
 const [who,jp,kana,zh]=currentTurn();
 const turnHeader='<div class="turn-head"><span class="speaker-dot"></span><b>'+E(who==='you'?'旅行者':l.speaker)+'</b><span class="small-rule"></span><span>'+E(who==='you'?'你的回应':l.role)+'</span><span class="counter">对话 '+pad(p.line+1)+' / '+pad(l.dialogue.length)+'</span></div>';
 if(who==='you'&&!p.replies?.[p.line]){
  const draft=dialogueDraft(p,p.line,jp,l.dialogue.map(row=>row[1]));
  el.innerHTML='<div class="stage-block">'+turnHeader+
    '<p class="response-cue">'+Immersion.mixed(zh)+'</p>'+JourneyReply.html(draft,'legacy-build-')+
    (!p.line?'':btn('prev-line',E(Immersion.pair('重听上一句','前のせりふを聞く',2)),'text-button','volume'))+'</div>';
  JourneyReply.bind(el,draft);return;
 }
 el.innerHTML='<div class="stage-block">'+turnHeader+dialogueAnswerNote(p.replies?.[p.line])+(state.blind?'<p class="blind-hint">'+icon('phones',24)+' 听听对方说了什么</p>':'<div class="jp-line" lang="ja">'+linkedSentence(jp)+'</div><div class="reading-line" lang="ja">'+E(kana)+'</div>'+(state.translate?'<div class="translation">'+E(zh)+'</div>':''))+'<div class="line-footer"><div class="audio-tools"><button class="audio-btn" data-action="play-line"><span class="play-symbol">'+icon('play',13)+'</span>播放语音</button>'+btn('slow-line','0.75×','speed-btn')+'</div>'+btn('next-line',p.line===l.dialogue.length-1?'进入闯关':'继续对话','btn primary-btn')+'</div><div class="below-line">'+dialogActions()+'<span class="line-dots">'+l.dialogue.map((_,i)=>'<i class="'+(i<=p.line?'filled':'')+'"></i>').join('')+'</span></div></div>'
}
// The ordered course and free dialogue keep a separate draft for each traveler turn.
function dialogueDraft(step,index,jp,lines){
 const drafts=step.replyDrafts||={};
 return drafts[index]||=JourneyReply.draft(jp,lines.filter(other=>other!==jp));
}
function dialogueAnswerNote(reply){
 if(!reply)return '';
 const caption={spoken:['已开口回答 · 参考读法','声で返答済み・例の読み方'],matched:['你说','あなたの返事'],confirmed:['你已自行核对的表达','自分で確かめた返事'],model:['跟着示范说','例の返事']}[reply.method];
 if(!caption)return '';
 const own=reply.method==='confirmed'?'<p lang="ja">'+E(reply.text)+'</p><small>'+E(Immersion.pair('参考配音','参考の音声',2))+'</small>':'';
 return '<div class="course-note">'+E(Immersion.pair(...caption,2))+own+'</div>';
}
function handleDialogueReply(op,value,step,index,turn,lines,play,draw){
 if(step.replies?.[index])return;
 const draft=dialogueDraft(step,index,turn.jp,lines);
 JourneyReply.handle(op,value,draft,{...turn,play,draw,accept:(text,method)=>{
  (step.replies||={})[index]={text,method};delete step.replyDrafts[index];draw();
  if(state.auto&&method!=='confirmed'&&method!=='spoken')play(1);
 }});
}
function quizHTML(){
 const p=progress(),q=lesson().quiz[p.q],names={listen:'听力辨认',reply:'场景应答',reason:'线索推理'};
 return '<div class="stage-block"><div class="turn-head"><span class="speaker-dot"></span><b>'+names[q.type]+'</b><span class="counter">挑战 '+pad(p.q+1)+' / '+pad(lesson().quiz.length)+'</span></div><h2 class="quiz-title">'+E(q.prompt)+'</h2>'+(q.audio?btn('quiz-audio','播放题目语音','audio-btn','volume'):'')+'<div class="options">'+q.choices.map((v,i)=>btn('answer','<span class="option-letter">'+String.fromCharCode(65+i)+'</span>'+E(v),'choice '+(quizResult?.i===i?(quizResult.ok?'correct':'wrong'):''),'','data-value="'+i+'" '+(quizResult?.ok?'disabled':''))).join('')+'</div>'+(quizResult?'<p class="feedback '+(quizResult.ok?'correct':'wrong')+'">'+(quizResult.ok?'答对了。':'再试一次。')+E(q.why)+'</p>':'')+(quizResult?.ok?'<div class="controls end">'+btn('next-quiz',p.q===lesson().quiz.length-1?'开始口语任务':'下一道题','btn primary-btn')+'</div>':'')+'</div>'
}
function changePhase(phase){progress().phase=phase;save();resetResponse();renderStory()}
function speakTo(target,onDone,play=jp=>playText(jp),onBack){openModal('口语练习','<div id="recorder"></div>');recordLocation=true;mountSpeaking(document.querySelector('#recorder'),{target,play,stopAudio,onDone:method=>{closeModal();onDone(method)},onCancel:()=>{closeModal();onBack?.()}})}
function completeLesson(method){const l=lesson(),first=!state.done.includes(l.id);progress().method=method;if(first)state.done.push(l.id);changePhase('complete');if(first&&chapterDone(unit()))notify('这一站的故事任务完成了。');window.rivalAfterLesson?.(l.id,first)}
let routeObserver;
function prepareCovers(){
 routeObserver?.disconnect();
 const pictures=main.querySelectorAll('.route-image img');
 if(!window.IntersectionObserver){for(const img of pictures)img.src=img.dataset.src;return;}
 // Skip chapters the traveller scrolls past and release any pending work
 // when leaving the map. The audio for the chosen lesson comes first.
 routeObserver=new IntersectionObserver((entries,observer)=>{
   for(const {target:img,isIntersecting} of entries){
     clearTimeout(img.coverTimer);
     if(isIntersecting)img.coverTimer=setTimeout(()=>{
       if(!img.isConnected||page!=='route')return;
       observer.unobserve(img);img.src=img.dataset.src;
     },170);
   }
 });
 pictures.forEach(img=>routeObserver.observe(img));
}
function renderRoute(){
 const S=ShortCourses,book=S.upgrade(state),here=S.current(state);
 const list=CHAPTERS.map((c,j)=>{
   const start=j*8+1;
   const rows=Array.from({length:8},(_,i)=>{
     const k=start+i,s=SHORT_STORIES[k],r=book.lessons[k],done=book.finished[k];
     const progress=done?'已完成':r?.started?'继续':'';
     return btn('course-select','<span>'+pad(k)+'</span><b>'+E(s.title)+'</b>'+(progress?'<small>'+progress+'</small>':'')+icon(done?'check':'next',14),'route-row'+(k===here?' here':''),'','data-value="'+k+'"'+(k===here?' aria-current="step"':''));
   }).join('');
   return '<article class="route-card" id="region-'+(j+1)+'"><div class="route-image"><img data-src="'+chapterImage(j+1)+'" alt="" loading="lazy" decoding="async" fetchpriority="low"><span>CH. '+pad(j+1)+'　'+S.completed(state,j+1)+' / 8</span></div><div class="route-copy"><small>'+E(c[0])+' · '+(j<6?'初级上':'初级下')+' · 教材第 '+(j*4+1)+'–'+(j*4+4)+' 课</small><h2>'+E(c[1])+'</h2><div class="route-lessons">'+rows+'</div>'+btn('reading','单元读解','text-button','book','data-value="'+(j+1)+'"')+'</div></article>';
 }).join('');
 const resume=book.finished[here]?(Array.from({length:96},(_,i)=>(i+here)%96+1).find(k=>!book.finished[k])||here):here;
 main.innerHTML='<section class="page-title short-atlas"><div class="kicker"><span class="dash"></span> TRAVEL MAP</div><h1>旅程地图</h1><p>已完成 '+S.completed(state)+' / 96 课 · 48 站，每站两节短课。随时换课，进度会各自保留。</p>'+
 '<div class="map-jump">'+btn('course-select','第 '+pad(resume)+' 课 · '+E(SHORT_STORIES[resume].title),'btn primary-btn','play','data-value="'+resume+'"')+
 '<label>跳到章节<select id="map-chapter" aria-label="跳到章节"><option value="">十二章</option>'+CHAPTERS.map((c,j)=>'<option value="'+(j+1)+'">'+pad(j+1)+'　'+E(c[1])+' ['+pad(j*8+1)+'–'+pad(j*8+8)+']</option>').join('')+'</select></label></div></section><div class="route-grid">'+list+'</div>';
 prepareCovers();
 document.getElementById('map-chapter').onchange=e=>{if(e.target.value)document.getElementById('region-'+e.target.value)?.scrollIntoView({block:'start'});e.target.value='';};
}
function openPassport(){
 const S=ShortCourses,book=S.upgrade(state);
 openModal('旅行护照','<div class="kicker">TRAVEL PASSPORT</div><h2>我的旅行印章</h2><p>完成了 '+S.completed(state)+' / 96 课。每章八节短课，学完盖一枚章。点印章可回到该章第一节未完成的课。</p><div class="stamp-grid">'+CHAPTERS.map((c,i)=>{
   const next=Array.from({length:8},(_,j)=>i*8+j+1).find(k=>!book.finished[k])||i*8+1;
   return '<button class="stamp-cell '+(chapterDone(i+1)?'earned':'locked')+'" data-action="course-select" data-value="'+next+'">'+seal(i+1,true)+'<b>'+E(c[1])+'</b><small>'+S.completed(state,i+1)+' / 8 课</small></button>';
 }).join('')+'</div>');
}
function handleStory(action,value){
 if(action==='oral-free'){OralCoach.free(state.lesson);return true;}
 if(action.startsWith('travel-')){TravelWorld.handle(action.slice(7),value);return true;}
 if(action.startsWith('journey-')){StoryJourney.handle(action.slice(8),value);return true;}
 if(action.startsWith('course-')){LessonCourse.handle(action.slice(7),value);return true;}
 if(action.startsWith('legacy-build-')){
  const p=progress(),[role,jp,kana,zh]=currentTurn();
  if(page==='story'&&p.phase==='talk'&&role==='you'&&!LessonCourse.showing()&&!StoryJourney.active()){
   handleDialogueReply(action.slice('legacy-build-'.length),value,p,p.line,{jp,kana,zh},lesson().dialogue.map(row=>row[1]),
    rate=>playText(jp,rate,lesson().id),()=>{save();renderStage()});
  }
  return true;
 }
 if(action.startsWith('trail-')){WordTrail.handle(action.slice(6),value);return true;}
 const l=lesson(),p=progress();
 switch(action){
 case 'story':openPage((state.adventure==='walk'||state.travelMap?.open)?'walk':'story');break;
 case 'journal':case 'route':openPage(action);break;
 case 'map-chapter':document.getElementById('region-'+value)?.scrollIntoView({block:'start'});break;
 case 'close':closeModal();break;
 case 'language':Immersion.languagePanel();break;
 case 'language-mode':Immersion.mode(value);break;
 case 'sound':state.auto=!state.auto;save();if(!state.auto)stopAudio();refreshHeader();notify(state.auto?'自动配音已开启':'自动配音已关闭，仍可点播语音');break;
 case 'go-lesson':goLesson(+value);break;
 case 'next-lesson':goLesson(l.id+1);break;
 case 'replay-lesson':state.progress[l.id]={phase:'talk',line:0,q:0};save();resetResponse();renderStory();autoPlay(currentTurn()[1]);break;
 case 'passport':openPassport();break;
 case 'word-example':WordExamples.play(value);break;
 case 'word-review':openWordReview();break;
 case 'vocab-study':window.openVocab('lesson',l.id);break;
 case 'vocab-saved':window.openVocab('saved');break;
 case 'gloss-word':showLineWords(+value);break;
 case 'gloss-line':showLineWords();break;
 case 'gloss-audio':playText(lineEntries()[+value][1],1,l.id);break;
 case 'gloss-store':{const entry=lineEntries()[+value];window.addVocabEntry(entry,l.id);const button=body.querySelector('[data-action="gloss-store"][data-value="'+value+'"]');if(button){button.textContent='已加入生词本';button.disabled=true}break}
 case 'gloss-full':playText(currentTurn()[1]);break;
 case 'about-game':openModal('关于言葉旅帖','<h2>课程与素材来源</h2><p>课程按新版《标准日本语》第二版初级上下册的十二个单元、四十八课编排为 96 节短课，配有原创故事、读解与自测。点词解读、词卡和反派复习用于反复练习。</p><p><a href="https://www.mitsumura-tosho.co.jp/shoseki/nihongo/s" target="_blank" rel="noopener">光村图书 · 教材说明</a></p><p>逐课教材词目参考 smartsl/biaori 的初级索引，并校订了部分读音和释义。</p><p><a href="https://github.com/smartsl/biaori" target="_blank" rel="noopener">词表项目</a> · <a href="content/wordlist-LICENSE.txt" target="_blank" rel="noopener">MIT 许可证</a></p><p>玩法参考旅行学习游戏 Wagotabi 和开源练习平台 KanaDojo，游戏采用原创人物与插画，台词配本地合成日语音频。</p><p><a href="https://www.wagotabi.com/" target="_blank" rel="noopener">Wagotabi</a> · <a href="https://github.com/lingdojo/kana-dojo" target="_blank" rel="noopener">KanaDojo</a></p>');break;
 case 'quest':showQuest();break;
 case 'rival':window.openRival?.();break;
 case 'look':toggleLook();break;
 case 'native-full':if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>notify('当前浏览器已使用可用的最大画面。'));else notify('当前浏览器已使用可用的最大画面。');break;
 case 'npc':if(!window.LessonCourse?.visitNpc())openEncounter();break;
 case 'ask-person':openEncounter(+value);break;
 case 'ask-sound':playText(encounterRow[0]);break;
 case 'answer-sound':playText(encounterRow[3]);break;
 case 'ask-speak':{const index=ENCOUNTERS[unit()-1].indexOf(encounterRow);speakTo(encounterRow.slice(0,3),()=>openEncounter(index));break}
 case 'play-line':if(activeKey===currentTurn()[1]&&(player||utter))stopAudio();else playText(currentTurn()[1]);break;
 case 'slow-line':playText(currentTurn()[1],.75);break;
 case 'prev-line':playText(l.dialogue[Math.max(0,p.line-1)][1]);break;
 case 'blind':state.blind=!state.blind;save();renderStage();break;
 case 'translation':state.translate=!state.translate;save();renderStage();break;
 case 'bookmark':{const key=l.id+'-'+p.line;state.marks=state.marks.includes(key)?state.marks.filter(v=>v!==key):[...state.marks,key];save();renderStage();break}
 case 'next-line':stopAudio();resetResponse();if(p.line+1>=l.dialogue.length){changePhase('quiz');autoPlay(l.quiz[0].audio)}else{p.line++;save();renderStage();if(currentTurn()[0]==='npc')autoPlay(currentTurn()[1])}break;
 case 'quiz-audio':playText(l.quiz[p.q].audio);break;
 case 'answer':{const q=l.quiz[p.q],i=+value,ok=i===q.answer;quizResult={i,ok};const key=l.id+'-'+p.q;if(!ok&&!state.miss.includes(key))state.miss.push(key);save();renderStage();break}
 case 'next-quiz':if(!quizResult?.ok)break;stopAudio();quizResult=null;if(p.q+1>=l.quiz.length)changePhase('speak');else{p.q++;save();renderStage();autoPlay(l.quiz[p.q].audio)}break;
 case 'speak-task':speakTo(l.speak,completeLesson);break;
 case 'demo':playText(l.speak[0]);break;
 case 'word-card':playText(l.words[+value][1]);break;
 default:return false
 }
 return true
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const {action,value}=b.dataset;if(!handleStory(action,value))handleNotebook(action,value,b)});

document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('looking'))toggleLook()});
