// One composer serves a character's turn and the action at the end of a scene.
window.JourneyReply = (() => {
  const tokenizer = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('ja', {granularity: 'word'}) : null;
  const label = (zh, ja) => Immersion.pair(zh, ja, 2);
  const plain = text => String(text || '').normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu, '');
  function comparable(text) {
    return plain(text).replace(/[ァ-ヶ]/gu, c => String.fromCharCode(c.charCodeAt(0) - 96))
      .replace(/わたし/gu, '私').replace(/わたしたち|私たち/gu, '私達')
      .replace(/ください/gu, '下さい').replace(/じゃありません/gu, 'ではありません');
  }
  function chunks(sentence) {
    const units = tokenizer ? Array.from(tokenizer.segment(sentence), part => part.segment)
      : sentence.match(/[\p{Script=Han}々]+|[ァ-ヺー]+|(?:です|ます|ました|ません|ください|ませんか)|[はをがにへとでもの]|[ぁ-ゖ]+?|[\p{L}\p{N}]+/gu) || [];
    const words = units.map(plain).filter(Boolean);
    // Keep frequent beginner nouns intact, even when a device splits the suffix.
    for(let i=words.length-1;i>0;i--){
      if(['旅行者','留学生','大学生','中国人','日本人','会社員','店員','図書館','郵便局'].includes(words[i-1]+words[i]))words.splice(i-1,2,words[i-1]+words[i]);
    }
    // Keep a beginner's short sentence granular, and a long sentence on one mobile word tray.
    while (words.length > 10) {
      let join = 0;
      let shortest = Infinity;
      for (let i = 1; i < words.length; i++) {
        const size = words[i - 1].length + words[i].length - (/^(?:は|を|が|に|へ|と|で|も|の|て|た|ます|です)$/u.test(words[i]) ? 3 : 0);
        if (size < shortest) { join = i - 1; shortest = size; }
      }
      words.splice(join, 2, words[join] + words[join + 1]);
    }
    return words;
  }
  function draft(jp, decoys = []) {
    const target = chunks(jp);
    const alternatives = [...new Set(decoys.flatMap(chunks))].filter(w => !target.includes(w));
    const extra = CourseModel.shuffle(alternatives.filter(w => w.length > 1)).slice(0, 2);
    const pool = CourseModel.shuffle([...target, ...extra]);
    if (pool.length > 1 && pool.slice(0, target.length).join('') === target.join('')) {
      const move = pool.findIndex(w => w !== pool[0]);
      if (move > 0) [pool[0],pool[move]] = [pool[move],pool[0]];
    }
    return {pool, picks: [], mode: ['speak','write','tiles'].includes(state.replyMethod) ? state.replyMethod : state.lesson >= 25 ? 'write' : 'tiles', typed: '', feedback: ''};
  }
  function answer(d) {
    return d.mode === 'write' ? d.typed.trim() : d.picks.map(i => d.pool[i]).join('');
  }
  function html(d, prefix = 'journey-build-') {
    const b = (op, value, text, cls = 'text-button', attrs = '') =>
      btn(prefix+op, E(text), cls, '', 'data-value="'+E(String(value))+'" '+attrs);
    const local = (op, zh, ja, cls, attrs) => b(op, '', label(zh,ja), cls, attrs);
    const tiles = d.mode === 'tiles', speaking=d.mode==='speak';
    const tabs = '<details class="reply-modes"><summary>'+E(tiles?label('拼词','並べる'):speaking?label('口答','声で返す'):label('手写','書く'))+'</summary><div class="reply-tabs">'+
      local('tiles','拼词回应','言葉を並べる','reply-tab','aria-pressed="'+tiles+'"')+
      local('write','自己写','自分で書く','reply-tab','aria-pressed="'+(d.mode==='write')+'"')+
      local('speak','开口回答','声で返す','reply-tab','aria-pressed="'+speaking+'"')+'</div></details>';
    if(speaking){
      const sample=d.oralSaid?'<div class="reply-sample"><small>'+E(label('对照一下意思','意味を確かめる'))+'</small><p lang="ja">'+E(d.oralModel)+'</p>'+local('listen','听参考读法','例を聞く','audio-btn')+'</div>':'';
      return '<section class="journey-composer">'+tabs+'<p>'+E(label('轮到你了。先试着用日语回应对方。','今度はあなたの番です。日本語で返事をしましょう。'))+'</p>'+sample+'<div class="reply-controls">'+
        (d.oralSaid?local('oral-done','意思说到了，继续','伝えられたので進む','btn primary-btn'):local('oral-said','我说好了，听听答法','言えた。例を聞く','btn primary-btn'))+
        local('oral-record','录下并回听','録音して聞く','btn compact')+local('listen','听一句提示','ヒントを聞く','text-button')+'</div></section>';
    }
    const blank = '<span class="reply-blank">'+E(label('按顺序点词','順番に選ぼう'))+'</span>';
    const picked = d.picks.map((key,i) => b('remove',i,d.pool[key],'reply-word picked',
      'lang="ja" aria-label="'+E(label('移除','外す')+' '+d.pool[key])+'"')).join('');
    const tray = '<div class="reply-built" aria-live="polite">'+(picked || blank)+'</div><div class="reply-bank" lang="ja">'+
      d.pool.map((w,i) => b('add',i,w,'reply-word',d.picks.includes(i) ? 'disabled' : '')).join('')+'</div>';
    const written = '<label class="reply-free"><span>'+E(label('写下你的日语回应','日本語で返事を書く'))+
      '</span><textarea rows="2" maxlength="240" autocomplete="off" lang="ja" data-travel-reply>'+E(d.typed)+'</textarea></label>';
    const feedback = {empty:['先选词或写下日语。','言葉を選ぶか、日本語で書きましょう。'],
      retry:['再听听线索，试着调整词和顺序。','手掛かりを聞いて、言葉と順番を見直そう。'],
      compare:['这是另一种写法。和参考句对照，你表达的是这个意思吗？','別の言い方ですね。例と比べて、伝えたい内容を確かめましょう。']}[d.feedback];
    const note = feedback ? '<p class="reply-feedback" role="status">'+E(label(...feedback))+'</p>':'';
    const sample = d.sample ? '<div class="reply-sample"><small>'+E(label('一种说法','言い方の例'))+'</small><p lang="ja">'+E(d.sample)+
      '</p>'+(d.reading?'<small lang="ja">'+E(d.reading)+'</small>':'')+'</div>' : '';
    const end = '<div class="reply-controls">'+local('check','确认回答','この返事をする',d.feedback==='compare'?'text-button':'btn primary-btn')+
      (d.feedback==='compare'?local('confirm','用我的说法','自分の返事を使う','btn primary-btn'):'')+
      local('listen','听提示','声のヒント')+local('sample',d.sample?'收起示范':'看示范',d.sample?'例を閉じる':'例を見る')+
      (d.sample?local('record','跟读参考句','例をまねして録音')+local('model','跟着示范继续','例を使って進む'):'')+'</div>';
    return '<section class="journey-composer">'+tabs+(tiles?tray:written)+note+sample+end+'</section>';
  }
  function bind(el, d) {
    const input=el.querySelector('[data-travel-reply]');
    if(!input)return;
    input.oninput=()=>{
      d.typed=input.value;
      d.feedback='';
      const section=input.closest('.journey-composer');
      section.querySelector('.reply-feedback')?.remove();
      section.querySelector('[data-action$="-confirm"]')?.remove();
      save();
    };
  }
  function handle(op,value,d,ctx) {
    const n=Number(value);
    if(op==='listen'){ctx.play(.8);return;}
    if(op==='speak'){state.replyMethod='speak';d.mode='speak';ctx.draw();return;}
    if(d.mode==='speak'&&op.startsWith('oral-')){
      const compare=()=>{d.oralSaid=true;d.oralModel=ctx.jp;ctx.draw();ctx.play(1);};
      if(op==='oral-said')compare();
      if(op==='oral-record')speakTo(['','',ctx.zh||label('用日语回应对方','日本語で返事をしましょう')],compare,null,ctx.draw);
      if(op==='oral-done'&&d.oralSaid)ctx.accept('','spoken');
      return;
    }
    if(op==='record'){
      speakTo([ctx.jp,ctx.kana||'',ctx.zh||''],ctx.draw,()=>ctx.play(1),ctx.draw);return;
    }
    if(op==='sample'){
      d.sample=d.sample?'':ctx.jp;d.reading=d.sample?ctx.kana||'':'';ctx.draw();return;
    }
    if(op==='model'&&d.sample){ctx.accept(ctx.jp,'model');return;}
    if(op==='confirm'&&d.feedback==='compare'&&d.mode==='write'){
      ctx.accept(answer(d),'confirmed');return;
    }
    if(op==='write'||op==='tiles'){
      if(op==='write'&&d.mode==='tiles'&&!d.typed)d.typed=answer(d);
      state.replyMethod=op;d.mode=op;
    }else if(op==='add'&&d.mode==='tiles'&&d.pool[n]&&!d.picks.includes(n))d.picks.push(n);
    else if(op==='remove'&&d.mode==='tiles'&&Number.isInteger(n)&&n>=0&&n<d.picks.length)d.picks.splice(n,1);
    else if(op==='check'){
      const text=answer(d),match=[ctx.jp,ctx.kana,...(ctx.alternatives||[])].filter(Boolean).some(v=>comparable(v)===comparable(text));
      if(match){ctx.accept(d.mode==='tiles'?ctx.jp:text,'matched');return;}
      const valid = /[ぁ-ゖァ-ヺ\p{Script=Han}]/u.test(text);
      const knownWrong = (ctx.distractors||[]).some(v=>comparable(v)===comparable(text));
      d.feedback = !valid?'empty':d.mode==='tiles'||knownWrong?'retry':'compare';
      if(d.feedback==='compare'){d.sample=ctx.jp;d.reading=ctx.kana||'';}
      ctx.draw();return;
    }else return;
    d.feedback='';ctx.draw();
  }
  return {draft,html,handle,bind,chunks,comparable};
})();
