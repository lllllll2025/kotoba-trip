'use strict';
const notebook = (() => {
  const words = Object.entries(window.VOCAB).flatMap(([id,list]) =>
    list.map(([jp,kana,zh,pos],i)=>({id:Number(id),key:id+':'+i,jp,kana,zh,pos})));
  const byKey = new Map(words.map(w=>[w.key,w]));
  const fields = ['marks','miss','wordMiss'];
  for (const name of fields) if (!Array.isArray(state[name])) state[name]=[];
  if (!state.notebookRuns || typeof state.notebookRuns!=='object') state.notebookRuns={};
  let dict = {query:'',lesson:0,page:0};
  let run = null;
  const bookTabs = [['grammar','语法'],['scene','场景词卡'],['book','教材词表']];
  const norm = s=>String(s).normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).trim();
  const button=(act,title,value='',cls='btn',glyph='',attr='')=>btn(act,title,cls,glyph,'data-value="'+E(value)+'" '+attr);
  const speaker=(text,hint,label='听发音')=>btn('nb-play',E(label),'nb-audio','volume','data-value="'+E(text)+'" data-bank="'+E(hint)+'"');
  const title=(eyebrow,text)=>'<header class="nb-modal-head"><span class="nb-tag">'+E(eyebrow)+'</span><h2>'+E(text)+'</h2></header>';
  const studyCard=(act,name,desc,glyph,value='')=>'<button class="nb-card" type="button" data-action="'+act+'" data-value="'+E(value)+'"><span class="nb-icon">'+icon(glyph,21)+'</span><span><b>'+E(name)+'</b><small>'+E(desc)+'</small></span>'+icon('next',15)+'</button>';
  const shuffle=list=>{
    const copy=list.slice();
    for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}
    return copy;
  };
  const readingScore=id=>state.notebookRuns['reading:'+id]?.complete;
  const caseStudies=[
    [1,'第一次向全班问好','初次见面时，艾琳先用哪句话开启自我介绍？观察说完话时的动作。'],
    [4,'在便利店问路','先看店员指向哪里，再重听顾客问位置时句尾的语调。'],
    [8,'在快餐店点餐','点餐者是怎样说出自己想要的东西的？暂停视频，试着换成自己的点单。'],
    [13,'在车站请教方法','先遮住字幕，找出正在向谁求助。再开字幕对照询问方法的表达。'],
    [20,'和同学聊旅行经历','听到询问经历的句子时暂停，用自己的真实经历回答一次。'],
    [25,'离别时说出心里的话','留意告别时双方的应答，选出一句你愿意对美咲说的话。']
  ];

  function journal() {
    const current=lesson(),short=ShortCourses.current(state),totalWrong=state.miss.length+state.wordMiss.length;
    main.innerHTML='<div class="nb-journal"><section class="page-title"><div class="kicker"><span class="dash"></span> STUDY JOURNAL</div><h1>学习手帖</h1><p>把旅途中的声音、词语和问题收进同一本手帖。</p></section>'+
      '<section class="nb-feature"><div><span class="nb-tag">第 '+pad(short)+' / 96 课 · '+E(current.place)+'</span><h2>'+E(SHORT_STORIES[short].title)+'</h2><p>教材第 '+pad(current.id)+' 课 · '+current.points.length+' 个语法点 · '+current.words.length+' 张场景词卡 · '+(VOCAB[current.id]||[]).length+' 条教材词目</p></div>'+button('lesson-notes','翻开本站笔记','','btn primary-btn','book')+'</section>'+
      '<section class="nb-group"><h2>发音与词汇</h2><div class="nb-cards">'+
      studyCard('nb-kana','五十音练习室','平片假名、长短音与听辨','phones')+
      studyCard('nb-reference','数字与活用','时间、数量与词形变化','pen')+
      studyCard('course-plan','本课学习顺序','词汇通行测、对话、语法与造句','flag')+studyCard('course-my-writing','我的造句','回看旅途中自己写下的日语','pen')+studyCard('word-review','今日复习',reviewSummary(),'repeat')+studyCard('vocab-study','本站单词学习','每组三词，练听辨和主动回想','book')+studyCard('vocab-saved','我的生词本','复习在对白里收藏的词语','bookmark')+studyCard('nb-dict','全书词库',words.length+' 个词条，可按课检索与听辨','search')+'</div></section>'+
      '<section class="nb-group"><h2>复习与自测</h2><div class="nb-cards">'+
      studyCard('nb-review','错题回顾',totalWrong?'还有 '+totalWrong+' 道值得再试一次':'闯关和听辨中的错题会收在这里','repeat')+
      studyCard('nb-marks','收藏的句子',state.marks.length+' 条旅途对话','bookmark')+
      studyCard('nb-readings','单元读解',READINGS.filter(r=>readingScore(r.unit)).length+' / '+READINGS.length+' 篇已完成','book')+
      EXAMS.map((x,i)=>studyCard('nb-exam',x.name,x.questions.length+' 道原创听读自测'+(state.notebookRuns['exam:'+i]?.complete?' · 已完成':''),'ticket',i)).join('')+'</div></section>'+
      '<section class="nb-group"><h2>听故事</h2><div class="nb-cards">'+
      studyCard('journey-archive','旅行故事','翻看走过的委托，重听人物的原话','compass')+studyCard('nb-comic','落下的手帖','原创有声短漫','film')+
      studyCard('nb-cases','艾琳的挑战','日本国际交流基金官方短剧与漫画','play')+'</div></section><div class="nb-footer">'+button('about-game','课程与素材来源','','text-button','book')+'</div></div>';
  }

  function lessonNotes(tab) {
    const l=lesson();
    const tabs='<nav class="nb-tabs" aria-label="本课学习资料">'+bookTabs.map(([id,label])=>
      button('nb-note-tab',label,id,'nb-tab','','aria-pressed="'+(tab===id)+'"')).join('')+'</nav>';
    const content=tab==='grammar'?l.points.map(([form,desc,jp,zh])=>
      '<article class="nb-grammar"><h3 lang="ja">'+E(form)+'</h3><p>'+E(desc)+'</p><div><span><b lang="ja">'+E(jp)+'</b><small>'+E(zh)+'</small></span>'+speaker(jp,l.id,'听例句')+'</div></article>').join(''):
      wordRows((tab==='scene'?l.words:VOCAB[l.id]).map(([jp,kana,zh,pos])=>({jp,kana,zh,pos,id:l.id})),false);
    openModal('本站笔记','<div class="nb">'+title('教材第 '+pad(l.id)+' 课 · '+l.place,l.title)+tabs+content+
      '<div class="nb-footer">'+button('reading','第 '+unit()+' 单元读解',unit(),'btn','book')+'</div></div>');
  }

  function wordRows(rows,showLesson=true) {
    return '<div class="nb-word-list">'+rows.map(w=>
      '<div class="nb-word"><span><small lang="ja">'+E(w.kana)+'</small><b lang="ja">'+E(w.jp)+'</b></span><span>'+E(w.zh)+(w.pos?'<small>'+E(w.pos)+'</small>':'')+(showLesson?'<small>教材第 '+pad(w.id)+' 课</small>':'')+'</span>'+speaker(w.kana,w.id)+'</div>').join('')+'</div>';
  }
  function filtered() {
    const needle=norm(dict.query);
    return words.filter(w=>(!dict.lesson||dict.lesson===w.id)&&(!needle||[w.jp,w.kana,w.zh].some(v=>norm(v).includes(needle))));
  }
  function dictList() {
    const items=filtered(), size=20, pages=Math.max(1,Math.ceil(items.length/size));
    dict.page=Math.max(0,Math.min(dict.page,pages-1));
    const idx=dict.page*size;
    document.querySelector('#nb-dict-list').innerHTML='<div class="nb-results"><span aria-live="polite">'+items.length+' 条匹配</span>'+
      button('nb-word-quiz','听辨这组词','','btn compact','phones',!items.length?'disabled':'')+'</div>'+
      (items.length?wordRows(items.slice(idx,idx+size)):'<p class="nb-empty">没有找到这个词。可以换用假名、中文释义或切换课次。</p>')+
      (pages>1?'<nav class="nb-pages" aria-label="词库翻页">'+button('nb-dict-page','上一页',-1,'btn compact','back',dict.page===0?'disabled':'')+
      '<span>'+ (dict.page+1)+' / '+pages+'</span>'+button('nb-dict-page','下一页',1,'btn compact','next',dict.page+1>=pages?'disabled':'')+'</nav>':'');
  }
  function dictionary() {
    const opts='<option value="0">教材 · 48 课</option>'+lessons.map(l=>'<option value="'+l.id+'"'+(l.id===dict.lesson?' selected':'')+'>教材第 '+pad(l.id)+' 课 · '+E(l.title)+'</option>').join('');
    openModal('全书词库','<div class="nb">'+title(words.length+' 条教材词目','全书词库')+'<div class="nb-search"><label>查找词语<input id="nb-query" type="search" placeholder="日文、假名或中文" value="'+E(dict.query)+'"></label><label>课次<select id="nb-filter">'+opts+'</select></label></div><div id="nb-dict-list"></div></div>');
    body.querySelector('#nb-query').addEventListener('input',e=>{dict.query=e.target.value;dict.page=0;dictList();});
    body.querySelector('#nb-filter').addEventListener('change',e=>{dict.lesson=+e.target.value;dict.page=0;dictList();});
    dictList();
  }
  function wordQuestions(targets,pool) {
    return shuffle(targets).slice(0,8).map(w=>{
      const usedReadings=new Set([norm(w.kana)]), usedForms=new Set([norm(w.jp)]);
      const options=[w];
      for (const other of [...shuffle(pool),...shuffle(words.filter(o=>o.id===w.id)),...shuffle(words)]) {
        if(usedReadings.has(norm(other.kana))||usedForms.has(norm(other.jp)))continue;
        if (Array.from(usedReadings).some(reading=>soundKey(reading)===soundKey(other.kana)))continue;
        options.push(other);usedReadings.add(norm(other.kana));usedForms.add(norm(other.jp));
        if(options.length===3)break;
      }
      const choices=shuffle(options);
      return {prompt:'哪张词卡与你听到的发音相符？',audio:w.kana,choices:choices.map(o=>o.jp+' · '+o.zh),answer:choices.indexOf(w),why:w.jp+'（'+w.kana+'）是「'+w.zh+'」。',bank:w.id,wordKey:w.key};
    });
  }
  function soundKey(s) {
    return norm(s).replaceAll('ぢ','じ').replaceAll('づ','ず').replaceAll('を','お').replaceAll('おう','おお').replaceAll('えい','ええ');
  }
  function openMarks() {
    const rows=state.marks.flatMap(key=>{
      const [id,line]=String(key).split('-').map(Number),l=lessons.find(x=>x.id===id),d=l?.dialogue[line];
      if(!d)return [];
      return ['<article class="nb-grammar"><small>第 '+pad(id)+' 课 · '+E(d[0]==='you'?'旅行者':l.speaker)+'</small><h3 lang="ja">'+E(d[1])+'</h3><p lang="ja">'+E(d[2])+'</p><p>'+E(d[3])+'</p><div>'+speaker(d[1],id,'再听一次')+button('nb-unmark','移出收藏',key,'text-button')+'</div></article>'];
    });
    openModal('收藏的句子','<div class="nb">'+title(rows.length+' 条对话','收藏的句子')+(rows.join('')||'<p class="nb-empty">在故事对话下方点「收藏」，就能在这里反复听喜欢的句子。</p>')+'</div>');
  }
  function openReview() {
    const storyRows=state.miss.flatMap(key=>{
      const [id,ix]=String(key).split('-').map(Number),l=lessons.find(x=>x.id===id),q=l?.quiz[ix];
      return q?[studyCard('nb-retry',q.prompt,'第 '+pad(id)+' 课 · '+l.title,'repeat',key)]:[];
    });
    const missedWords=state.wordMiss.map(k=>byKey.get(k)).filter(Boolean);
    openModal('错题回顾','<div class="nb">'+title('复习记录','错题回顾')+(storyRows.length?'<h3>情境闯关</h3><div class="nb-review-list">'+storyRows.join('')+'</div>':'')+
      (missedWords.length?'<div class="nb-results"><h3>词汇听辨</h3>'+button('nb-miss-words','重做词汇听辨','','btn compact','phones')+'</div>'+wordRows(missedWords):'')+
      (!storyRows.length&&!missedWords.length?'<p class="nb-empty">这里还没有错题。完成情境闯关或词汇听辨后，可以在这里重新挑战答错的题。</p>':'')+'</div>');
  }
  function openReadings() {
    openModal('单元读解','<div class="nb">'+title('12 篇原创短文','单元读解')+'<div class="nb-review-list">'+READINGS.map(r=>studyCard('reading',r.title,'第 '+pad(r.unit)+' 单元 · '+(readingScore(r.unit)?'已完成':r.questions.length+' 道读解题'),'book',r.unit)).join('')+'</div></div>');
  }
  function openCases() {
    openModal('官方短剧案例','<div class="nb">'+title('国际交流基金 · 艾琳的挑战','跟着短剧听日语')+'<p>点开官方课程观看有声短剧。页面可切换中文台词，也可以阅读同段剧情的漫画。</p>'+caseStudies.map(([id,name,prompt])=>
      '<article class="nb-grammar"><small>艾琳的挑战 · 第 '+pad(id)+' 课</small><h3>'+E(name)+'</h3><p>'+E(prompt)+'</p><a class="nb-link" href="https://www.erin.jpf.go.jp/en/lesson/'+pad(id)+'/basic/" target="_blank" rel="noopener noreferrer">观看官方短剧 '+icon('next',13)+'</a></article>').join('')+'</div>');
  }

  function startRun(kind,id,questions,name,origin=null) {
    if (!questions.length) {notify('没有可练习的题目。');return;}
    const key=(kind==='reading'||kind==='exam')?kind+':'+id:null;
    const prior=key?state.notebookRuns[key]:null;
    const valid=prior&&Array.isArray(prior.picks)&&prior.picks.length===questions.length&&prior.picks.every((v,i)=>v===null||(Number.isInteger(v)&&v>=0&&v<questions[i].choices.length));
    run={kind,id,name,questions,origin,key,zh:false,picks:valid?prior.picks.slice():Array(questions.length).fill(null),complete:!!(valid&&prior.complete)};
    run.at=valid?Math.max(0,Math.min(questions.length-1,Number(prior.at)||0)):0;
    showRun();
    if(!run.complete&&run.picks[run.at]===null&&state.auto) hearRun();
  }
  function storeRun() {
    if(run.key)state.notebookRuns[run.key]={at:run.at,picks:run.picks.slice(),complete:run.complete};
    save();
  }
  function hearRun() {
    const q=run.questions[run.at];
    if(q.audio)playText(q.audio,1,q.bank??(run.kind==='exam'?'exam':undefined));
  }
  function runBack() {
    if(run.kind==='words')return button(run.origin==='miss'?'nb-review':'nb-dict',run.origin==='miss'?'返回错题回顾':'返回词库','','btn','back');
    if(run.kind==='retry')return button('nb-review','返回错题回顾','','btn','back');
    if(run.kind==='reading')return button('nb-readings','所有单元读解','','btn','book');
    return button('close','返回手帖','','btn','back');
  }
  function readingPassage() {
    if(run.kind!=='reading')return '';
    const item=READINGS.find(x=>x.unit===run.id);
    return '<article class="nb-passage"><p lang="ja">'+E(item.jp)+'</p><div>'+speaker(item.jp,'read','听短文')+
      button('nb-translation',run.zh?'收起译文':'看中文译文','','text-button','translate')+'</div>'+(run.zh?'<p class="nb-zh">'+E(item.zh)+'</p>':'')+'</article>';
  }
  function showRun() {
    const {kind,name,questions,at,picks,complete}=run;
    const heading=kind==='reading'?'第 '+pad(run.id)+' 单元 · 读解':kind==='exam'?'原创听读自测':kind==='retry'?'情境错题重做':'词汇听辨';
    const q=questions[at],chosen=picks[at],done=chosen!==null;
    let center;
    if(complete) {
      const score=questions.filter((q,i)=>picks[i]===q.answer).length;
      const errors=questions.map((item,i)=>picks[i]!==item.answer?'<article class="nb-grammar"><h3>'+E(item.prompt)+'</h3>'+(item.audio?speaker(item.audio,item.bank??(kind==='exam'?'exam':undefined),'重听题目'):'')+
        '<p>你的答案：'+E(item.choices[picks[i]])+'</p><p><b>正确答案：'+E(item.choices[item.answer])+'</b></p><p>'+E(item.why)+'</p></article>':'').join('');
      center='<section class="nb-score"><span>'+icon('check',21)+' 已完成</span><h3>答对 '+score+' / '+questions.length+' 题</h3></section>'+errors+'<div class="nb-footer">'+runBack()+
        (run.key?button('nb-restart','重新挑战','','btn primary-btn','repeat'):'')+'</div>';
    } else {
      center='<section class="nb-question"><span class="nb-tag">第 '+(at+1)+' / '+questions.length+' 题</span>'+(q.text?'<p class="nb-question-text" lang="ja">'+E(q.text)+'</p>':'')+
        '<h3>'+E(q.prompt)+'</h3>'+(q.audio?button('nb-hear','听题目语音','','audio-btn','volume'):'')+
        '<div class="nb-answers">'+q.choices.map((v,i)=>button('nb-pick','<span>'+String.fromCharCode(65+i)+'</span>'+E(v),i,'nb-choice '+(!done?'':i===q.answer?'nb-ok':i===chosen?'nb-no':''),'',done?'disabled':'')).join('')+'</div>'+
        (done?'<div class="nb-explain" role="status"><b>'+(chosen===q.answer?'答对了。':'正确答案是 '+String.fromCharCode(65+q.answer)+'。')+'</b> '+E(q.why)+'</div>'+
        '<div class="nb-footer">'+button('nb-next',at+1===questions.length?'查看结果':'下一题','','btn primary-btn')+'</div>':'')+'</section>';
    }
    openModal(heading,'<div class="nb">'+title(heading,name)+readingPassage()+center+'</div>');
  }
  function answerRun(i) {
    if(!run||run.complete||run.picks[run.at]!==null)return;
    const q=run.questions[run.at];if(!q.choices[i])return;
    run.picks[run.at]=i;
    const ok=i===q.answer;
    if(run.kind==='retry'&&ok)state.miss=state.miss.filter(k=>k!==run.id);
    if(run.kind==='words'&&q.wordKey) {
      const w=byKey.get(q.wordKey);if(w&&!ok)wordMemory.grade([w.jp,w.kana,w.zh],w.id,false);
      if(ok)state.wordMiss=state.wordMiss.filter(k=>k!==q.wordKey);
      else if(!state.wordMiss.includes(q.wordKey))state.wordMiss.push(q.wordKey);
    }
    storeRun();showRun();
    body.querySelector('[data-action="nb-next"]')?.focus({preventScroll:true});
  }
  function refreshJournal() { if (page==='journal')journal(); }

  function handle(act,val,element) {
    switch(act) {
    case 'lesson-notes':lessonNotes(element?.closest('#word-preview')?'scene':'grammar');break;
    case 'nb-note-tab':lessonNotes(val);break;
    case 'nb-play':playText(val,1,element.dataset.bank);break;
    case 'nb-kana':
      openModal('五十音练习室','<div id="nb-kana"></div>');window.renderKana(body.querySelector('#nb-kana'),key=>playText(key,1,'kana'),closeModal);break;
    case 'nb-reference':
      openModal('数字与活用','<div id="nb-reference"></div>');window.renderReference(body.querySelector('#nb-reference'),key=>playText(key,1,'reference'));break;
    case 'nb-comic':
      openModal('原创有声短漫','<div id="nb-comic"></div>');window.renderComic(body.querySelector('#nb-comic'),key=>playText(key,1,'comic'),stopAudio);break;
    case 'nb-readings':openReadings();break;
    case 'nb-marks':openMarks();break;
    case 'nb-unmark':state.marks=state.marks.filter(x=>x!==val);save();refreshJournal();openMarks();break;
    case 'nb-review':openReview();break;
    case 'nb-retry': {
      const [id,ix]=val.split('-').map(Number),l=lessons.find(x=>x.id===id),q=l?.quiz[ix];
      if(q)startRun('retry',val,[{...q,bank:id}],l.title);
      break;
    }
    case 'nb-dict':dictionary();break;
    case 'nb-dict-page':dict.page+=Number(val);dictList();body.querySelector('#nb-query')?.scrollIntoView({block:'nearest'});break;
    case 'nb-word-quiz': {
      const input=filtered();
      if(input.length)startRun('words',0,wordQuestions(input,input),dict.lesson?'第 '+pad(dict.lesson)+' 课词汇听辨':'全书词汇听辨','dict');
      break;
    }
    case 'nb-miss-words':{
      const input=state.wordMiss.map(k=>byKey.get(k)).filter(Boolean);
      if(input.length)startRun('words',0,wordQuestions(input,input),'重听易错词','miss');
      break;
    }
    case 'nb-cases':openCases();break;
    case 'reading':{
      const r=READINGS.find(r=>r.unit===+val);if(r)startRun('reading',r.unit,r.questions,r.title);break;
    }
    case 'nb-exam':{
      const n=Number(val),exam=EXAMS[n];if(exam)startRun('exam',n,exam.questions,exam.name);break;
    }
    case 'nb-translation':if(run){run.zh=!run.zh;showRun();}break;
    case 'nb-hear':if(run)hearRun();break;
    case 'nb-pick':answerRun(+val);refreshJournal();break;
    case 'nb-next':
      if(!run||run.complete||run.picks[run.at]===null)break;
      if(run.at+1===run.questions.length)run.complete=true;else run.at++;
      storeRun();refreshJournal();showRun();
      if(!run.complete&&state.auto)hearRun();break;
    case 'nb-restart':
      if(!run||!run.complete)break;
      delete state.notebookRuns[run.key];save();startRun(run.kind,run.id,run.questions,run.name,run.origin);refreshJournal();break;
    default:return false;
    }
    return true;
  }
  return {journal,handle};
})();
function renderJournal(){notebook.journal();}
function handleNotebook(action,value,button){return notebook.handle(action,value,button);}
