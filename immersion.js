// Translate a learned concept wherever it recurs, without replacing Han characters inside another word.
window.Immersion=(()=>{
  const ui=()=>state.immersion||={mode:'auto',learned:{}};
  let cache=null,dirty=true,popup=null,queued=false;
  const mixedWords=new Map();
  const chinese=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-Hans',{granularity:'word'}):null;
  const key=(w)=>wordMemory.identify(w);
  const sound=(w,id,bank)=>playText(w[1],1,bank||id);
  function aliases(w){
    const gloss=w[2].replace(/[（(][^()（）]*[）)]/gu,'');
    const special={
      '伺います':['拜访','登门拜访','请教','打听'],'伺う':['拜访','登门拜访','请教','打听'],
      '参ります':['前往拜访','前来拜访'],'申します':['自称','自报姓名'],'おっしゃいます':['尊称对方说'],
      'いらっしゃいます':['光临','在场'],'召し上がります':['享用','用餐'],'拝見します':['拜读','拜见'],
      'いただきます':['开动了','领受'],'あげます':['赠送','送给'],'もらいます':['收到','领到']
    };
    if(special[w[0]])return special[w[0]];
    const safeSingle={'我':['わたし','私','僕'],'你':['あなた','君'],'猫':['猫'],'狗':['犬'],'鱼':['魚'],'书':['本'],
      '笔':['ペン','筆'],'门':['ドア','門','扉'],'树':['木'],'桥':['橋'],'船':['船'],'钱':['お金'],'票':['切符'],
      '水':['水'],'雪':['雪'],'雨':['雨'],'花':['花'],'车':['車'],'茶':['お茶','茶'],'酒':['酒','お酒'],
      '鸟':['鳥'],'纸':['紙'],'家':['家','うち'],'店':['店','お店'],'伞':['傘'],'鞋':['靴'],'桌':['机'],
      '钟':['鐘'],'灯':['灯り'],'耳':['耳'],'手':['手'],'盐':['塩'],'肉':['肉'],'药':['薬'],'歌':['歌'],'河':['川']};
    const words=gloss.split(/[，,、；;／/]/u).map(s=>s.trim()).filter(s=>/^[\p{Script=Han}]{1,12}$/u.test(s));
    for(const v of (window.IMMERSION_ALIASES?.[w[0]]||[]))words.push(v);
    return [...new Set(words)].filter(a=>a.length>1||safeSingle[a]?.includes(w[0]));
  }
  function refresh(){
    if(!dirty&&cache)return cache;
    dirty=false;
    mixedWords.clear();const all=new Map();
    for(const [k,r] of Object.entries(state.vocabLearning?.records||{})){
      if(r.w&&r.status&&r.status!=='new')all.set(k,{w:r.w,id:r.id});
    }
    for(const [k,r] of Object.entries(ui().learned))if(r?.w)all.set(k,r);
    const dict=new Map(),heads=new Set();
    for(const [k,entry] of all){
      heads.add(entry.w[0]);mixedWords.set(k,entry);
      for(const a of aliases(entry.w)){
        // Keep one stable sense per Chinese word; an explicit choice in the story wins over the older record.
        if(!dict.has(a)||ui().learned[k])dict.set(a,{...entry,k});
      }
    }
    const first=new Map();
    for(const a of dict.keys()){const ch=a[0];if(!first.has(ch))first.set(ch,[]);first.get(ch).push(a);}
    for(const arr of first.values())arr.sort((a,b)=>b.length-a.length);
    return cache={total:all.size,dict,first,heads};
  }
  function level(){
    if(ui().mode==='ja')return 4;
    const n=refresh().total;return n>=140?4:n>=55?3:n>=18?2:n>=5?1:0;
  }
  function has(w){refresh();return mixedWords.has(key(w));}
  function learn(w,id,bank){
    window.wordMemory?.seen?.(w,id);
    window.OralCoach?.enroll(w,id);
    const k=key(w);if(!ui().learned[k])ui().learned[k]={w:w.slice(0,3),id,bank};
    mixedWords.set(k,{w,id,bank});changed();save();
  }
  function changed(){dirty=true;schedule(true);}
  function pieces(input){
    const {dict,first}=refresh();if(!first.size)return [];
    const boundaries=chinese?new Set([0,input.length,...Array.from(chinese.segment(input),t=>t.index)]):null;
    const parts=[];let at=0;
    while(at<input.length){
      const choices=first.get(input[at]);if(!choices){at++;continue;}
      const a=choices.find(a=>{
        if(!input.startsWith(a,at))return false;
        if(a.length===1&&!boundaries)return false;
        if(boundaries&&(!boundaries.has(at)||!boundaries.has(at+a.length)))return false;
        return true;
      });
      if(!a){at++;continue;}
      parts.push({at,end:at+a.length,entry:dict.get(a)});at+=a.length;
    }
    return parts;
  }
  function mixed(str){
    const input=String(str||''),parts=pieces(input);let last=0,html='';
    for(const p of parts){
      const {w,k}=p.entry;
      html+=E(input.slice(last,p.at))+'<span lang="ja" tabindex="0" role="button" class="imm-word" data-imm-word="'+E(k)+'" title="'+E(w[1]+' · '+input.slice(p.at,p.end))+'">'+E(w[0])+'</span>';last=p.end;
    }
    return html+E(input.slice(last));
  }
  function pair(zh,ja,tier=2){return level()>=tier&&ja?ja:zh;}
  function html(zh,ja,tier=2){
    return '<span data-imm-pair data-zh="'+E(zh)+'" data-ja="'+E(ja)+'" data-tier="'+tier+'">'+(level()>=tier&&ja?'<span lang="ja">'+E(ja)+'</span>':mixed(zh))+'</span>';
  }
  function closeTip(){popup?.remove();popup=null;}
  function gloss(w,id,bank){
    closeTip();
    const tip=document.createElement('aside');tip.className='imm-tip';tip.setAttribute('role','region');tip.setAttribute('aria-label','ことば · 词义');
    tip.dataset.originalZh='';
    tip.innerHTML='<button type="button" class="imm-dismiss" aria-label="关闭 / 閉じる">×</button><ruby lang="ja">'+E(w[0])+'<rt>'+E(w[1])+'</rt></ruby><p>'+E(w[2])+'</p><div><button class="audio-btn" data-tip-sound>'+icon('volume',14)+' 発音</button><button class="text-button" data-tip-learn>'+E(pair('我学过这个词','覚えた',2))+'</button></div>';
    (modal.open?modal:document.body).append(tip);popup=tip;
    tip.querySelector('.imm-dismiss').onclick=closeTip;tip.querySelector('[data-tip-sound]').onclick=()=>sound(w,id,bank);
    tip.querySelector('[data-tip-learn]').onclick=()=>{learn(w,id,bank);closeTip();notify(pair('已记下，以后碰到它会显示日语。','次から日本語で表示します。'));};
    if(state.auto)sound(w,id,bank);
  }
  function languagePanel(){
    closeTip();
    const n=refresh().total,ja=level()>=3;
    openModal(ja?'言語設定':'语言与提示','<section class="course-plan imm-settings" data-original-zh><h2>'+E(ja?'ことばの表示':'随着我学过的词切换语言')+'</h2>'+
      '<p>'+E(ja?'学んだ言葉は日本語で表示されます。意味を忘れたら、下線のある言葉を押してください。':'每学一个词，任务和菜单里再用到它时就显示日语。碰到下划线词，点一下能听读音、看中文。')+'</p>'+
      '<p>'+E(ja?'これまでに学んだ言葉：'+n+'語':'已经学过 '+n+' 个词')+'</p>'+
      '<div class="course-actions">'+['auto','ja'].map((mode,i)=>btn('language-mode',(ui().mode===mode?'✓ ':'')+(ja?['学習に合わせる','日本語で遊ぶ']:['随学习进度','体验日语界面'])[i],ui().mode===mode?'btn primary-btn':'btn','','data-value="'+mode+'" aria-pressed="'+(ui().mode===mode)+'"')).join('')+'</div>'+
      '<p class="course-note">'+E(ja?'「中文」で、いつでも中国語の説明を確認できます。':'剧情里的「看中文」随时可用。词义和翻译题会保留中文，方便核对。')+'</p></section>');
  }
  function mode(value){
    if(!['auto','ja'].includes(value))return;
    ui().mode=value;dirty=true;save();closeModal();render();schedule(true);
  }
  const dictionary=()=>window.IMMERSION_LABELS||{};
  function translateUI(input){
    const raw=input.trim();if(!raw)return null;
    const exact=dictionary()[raw];
    if(exact&&level()>=(exact[1]??1))return input.replace(raw,exact[0]);
    if(level()<2)return null;
    const dynamic=window.ImmersionUI?.dynamic(raw,level())||window.extraImmersionText?.(raw,level());
    return dynamic?input.replace(raw,dynamic):null;
  }
  const excluded='script,style,svg,textarea,input,option,[data-original-zh],[data-imm-pair],[data-imm-fragment],[lang="ja"]:not(html),.imm-tip,.course-tiles,.course-frame';
  function processNode(node){
    const parent=node.parentElement,src=node.nodeValue;if(!parent||parent.closest(excluded)||!/[\u3400-\u9fff]/u.test(src)||/[ぁ-ヿ]/u.test(src))return;
    const preserve=parent.closest('[data-meaning-task],.vt-faceanswer,.nb-word-list,.vt-flash,.vt-wordlist,.word-recall,.vt-choices,.course-options,[data-course-form]');
    const translation=preserve&&!parent.closest('button,label,summary')?null:translateUI(src);
    const matches=translation||preserve?[]:pieces(src);
    if(!translation&&!matches.length)return;
    const span=document.createElement('span');span.dataset.immFragment=src;
    const control=parent.closest('button,summary,a,label,select');
    if(translation){span.textContent=translation;span.lang='ja';span.title=src.trim();}
    else if(control){
      let result='',last=0;for(const p of matches){result+=src.slice(last,p.at)+p.entry.w[0];last=p.end;}
      span.textContent=result+src.slice(last);span.title=src.trim();
    }else span.innerHTML=mixed(src);
    node.replaceWith(span);
  }
  function process(root){
    if(root.nodeType===3){processNode(root);return;}
    if(root.nodeType!==1||root.closest(excluded))return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const textNodes=[];while(walker.nextNode())textNodes.push(walker.currentNode);
    textNodes.forEach(processNode);
  }
  let full=false;
  const roots=new Set();
  function scan(){
    queued=false;
    observer.disconnect();
    if(full){
      full=false;
      document.querySelectorAll('[data-imm-fragment]').forEach(el=>el.replaceWith(document.createTextNode(el.dataset.immFragment)));
      document.querySelectorAll('[data-imm-pair]').forEach(el=>{const d=el.dataset;el.innerHTML=level()>=Number(d.tier)&&d.ja?'<span lang="ja">'+E(d.ja)+'</span>':mixed(d.zh);});
      roots.clear();roots.add(document.body);
    }
    roots.forEach(el=>{if(el.isConnected)process(el);});roots.clear();
    observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  }
  function schedule(force=false){
    if(force)full=true;
    if(!queued){queued=true;queueMicrotask(scan);}
  }
  const observer=new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')roots.add(r.target);else for(const node of r.addedNodes)roots.add(node);}schedule();});
  function activate(ev){
    const el=ev.target.closest?.('[data-imm-word]');if(!el)return;
    const item=mixedWords.get(el.dataset.immWord);if(!item)return;
    ev.preventDefault();ev.stopPropagation();gloss(item.w,item.id,item.bank);
  }
  document.addEventListener('click',activate,true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeTip();return;}if([' ','Enter'].includes(e.key)&&e.target.matches('[data-imm-word]'))activate(e);});
  modal.addEventListener('close',closeTip);schedule(true);
  return {level,has,learn,changed,mixed,html,pair,gloss,languagePanel,mode,closeTip,refresh};
})();
