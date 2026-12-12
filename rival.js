/* ふたたびの勝負：声を聞いて、旅で会った表現を思い出す。 */
(() => {
  const rivals = {
    tanuki: {
      name:'忘词狸', jp:'わすれ狸', mark:'狸', label:'易忘词与旧错题', color:'rust',
      personality:'把旅人的词卡藏进叶子里。遇到曾答错的题，它最先探出头。',
      condition:'有错题时优先出场',
      greet:['言葉の葉っぱ、覚えてるかな。','记得这些藏在叶子里的词吗？'],
      right:['あっ、見つかっちゃった！','啊，被你找到了！'],
      wrong:['もう一度、一緒に覚えよう。','再来一次，我们一起记。']
    },
    kappa: {
      name:'助词河童', jp:'ことば河童', mark:'河', label:'语法与情境应答', color:'moss',
      personality:'守在石桥边，喜欢抠句子里的小细节。答得合乎情境，它就替你扶稳桥板。',
      condition:'学过的应答与句型到期时出场',
      greet:['この橋、言葉で渡れるかな。','这座桥，你能用日语走过去吗？'],
      right:['ぴったりだ。橋を渡っていいよ。','答得正合适，可以过桥啦。'],
      wrong:['ここをよく見て。もう一歩だよ。','仔细看看这里，就差一步啦。']
    },
    fox: {
      name:'回声狐', jp:'こだま狐', mark:'狐', label:'听声辨意', color:'indigo',
      personality:'会把旧车站的声音藏在风里。你听准了，它才把声音还给手帖。',
      condition:'学过的听力题到期时出场',
      greet:['耳をすまして。何が聞こえる？','仔细听，你听见了什么？'],
      right:['よく聞けたね。さすが！','你听出来了，真不错！'],
      wrong:['大丈夫。もう一度聞いてみよう。','没关系，再听一次吧。']
    }
  };
  window.RIVAL_AUDIO=Object.values(rivals).flatMap(r=>['greet','right','wrong'].map(k=>[r[k][0],r[k][0]]));
  if (typeof document !== 'undefined') installRivalGame(rivals);
})();

function installRivalGame(rivals) {
  const waitDays=[1,3,7,14], day=86400000;
  const now=()=>Date.now();
  const clean=s=>String(s).normalize('NFKC').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).trim();
  const sound=s=>clean(s).replace(/ぢ/g,'じ').replace(/づ/g,'ず').replace(/を/g,'お').replace(/おう/g,'おお').replace(/えい/g,'ええ');
  const shuffle=list=>{
    const out=list.slice();
    for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
    return out;
  };
  const grammar = [
    ['想问初次见面的客人是不是学生。','学生ですか。','学生でした。','学生ではありません。','句末的「か」把身份判断变成礼貌的提问。'],
    ['指着离你和店主都远的那本书。','あの本','この本','その本','「あの」指远离双方的物品，后面直接接名词。'],
    ['问柜台的位置。','受付はどこですか。','受付はいくらですか。','受付は何時ですか。','「どこ」询问地点，「いくら」问价钱，「何時」问时间。'],
    ['想告诉同伴，院子里有一只猫。','庭に猫がいます。','庭に猫があります。','猫に庭がいます。','「場所に＋动物が＋います」表示动物在某处。'],
    ['选一句明确表示昨天没有出门的话。','昨日は出かけませんでした。','明日は出かけません。','昨日は出かけました。','「ませんでした」既是否定，又指过去。'],
    ['告诉同伴，你乘公交车去奈良。','バスで奈良へ行きます。','バスから奈良へ行きます。','奈良からバスが来ます。','「で」标记交通手段，「へ」标记移动方向。'],
    ['在店里点一杯茶。','お茶をください。','お茶ですか。','お茶がありますか。','「をください」可以直接点想要的东西。'],
    ['说明是你从姐姐那里收到了照片。','姉に写真をもらいました。','姉に写真をあげました。','姉の写真を撮りました。','「もらう」从接收者角度叙述，姉に 表示来源。'],
    ['汤原来很烫，现在已经放凉。描述过去的状态。','スープは熱かったです。','スープは熱くないです。','スープは熱いです。','い形容词去い加かった，表示过去。'],
    ['给朋友介绍一家安静的店。','静かな店です。','静か店です。','静かの店です。','二类形容词修饰名词需要「な」。'],
    ['说自己喜欢祭典。','私は祭りが好きです。','私は祭りにいます。','私は祭りをします。','「好き」的对象通常用「が」标记。'],
    ['只比较两家店，问哪家比较近。','どちらが近いですか。','だれが近いですか。','いつが近いですか。','「どちら」适合两者择一。'],
    ['要说「去买邮票」，标出移动的目的。','切手を買いに行きます。','切手を買って帰りました。','切手を買いません。','ます形去ます加「に行く」，说明为了做什么而去。'],
    ['按顺序安排，关窗之后才录音。','窓を閉めてから録音します。','録音してから窓を閉めます。','窓を閉めません。','「てから」之前的动作先完成。'],
    ['想征求能否在这里拍照的许可。','ここで写真を撮ってもいいですか。','ここで写真を撮っています。','ここで写真を撮ってはいけません。','「てもいいですか」是征求许可。'],
    ['告诉朋友这只包又轻又结实。','このかばんは軽くて丈夫です。','このかばんは重くて丈夫です。','このかばんは軽くありません。','軽い的连接形是「軽くて」，可连接下一个性质。'],
    ['说你想做的事是听汽笛。','汽笛を聞きたいです。','汽笛を聞きました。','汽笛が聞こえません。','用动词ます形去ます加「たい」说愿望。'],
    ['风是自然变小的。','風が弱くなりました。','風を弱くしました。','風が強くなりました。','「なる」表示自然变化，弱い变为弱く。'],
    ['提醒同伴，地址可以不填。','住所は書かなくてもいいです。','住所を書かなければなりません。','住所を書いてください。','「なくてもいい」表示可以省略这项动作。'],
    ['请在坐船之前买票。','船に乗る前に切符を買ってください。','船に乗った後で切符を買ってください。','切符を買う前に船に乗ってください。','「前に」之前的动词用基本形，主句动作先进行。'],
    ['想问别人是否有在海岛上住过的经历。','島に泊まったことがありますか。','島に泊まる前ですか。','今、島に泊まっていますか。','「たことがありますか」询问过去的经验。'],
    ['跟熟人说昨天没有休息。','昨日は休まなかった。','昨日は休んだ。','今日は休まない。','休む的简体过去否定是「休まなかった」。'],
    ['你想查的是“是否有风”。','風が吹くかどうか調べます。','風がどこから吹くか調べます。','風がいつ吹くか調べます。','「かどうか」嵌入是非问题。'],
    ['只说自己的推测：那大概是岛上的钟。','島の鐘だと思います。','係の人が鐘を鳴らしました。','島の鐘を鳴らしてください。','用「と思います」标明个人的判断，名词现在肯定保留だ。'],
    ['说「朋友画的地图」。','友達が描いた地図','友達を描いた地図','地図を描いた友達','定语中的「が」标记画地图的人，整个短语的中心是地図。'],
    ['你并不确定，只觉得明天可能有雨。','明日は雨かもしれません。','昨日は雨でした。','明日は必ず晴れます。','「かもしれません」表示仍有不确定性。'],
    ['一个人同时看着时刻表作说明。','時刻表を見ながら説明します。','説明してから時刻表を見ます。','時刻表を見ません。','「ながら」把同一人同时做的两件事连起来。'],
    ['别人帮你找到了信封。','友達が封筒を探してくれました。','私は友達に封筒をあげました。','私は友達の封筒を探してあげました。','「てくれる」表示别人做了令己方受益的事。'],
    ['解释木牌「入るな」的意思。','入ってはいけません。','入ってください。','入りましょう。','动词基本形后面的「な」表示禁止。'],
    ['说你一直打算录下和纸的声音。','和紙の音を録ろうと思っています。','和紙の音を録ったことがあります。','和紙の音を録りませんでした。','意志形接「と思っています」表示持续抱有的打算。'],
    ['盒子一打开就响，这是机械规律。','ふたを開けると、音が出ます。','音が出た後でふたを開けました。','ふたを開けなくてもいいです。','「と」引出按规律发生的结果。'],
    ['你自己决定在入口等。','入口で待つことにしました。','入口で待つことになっています。','入口で待ったそうです。','个人的决定用「ことにする」。'],
    ['想说不小心把车票弄丢了。','切符をなくしてしまいました。','切符をなくしそうです。','切符を見つけました。','「てしまう」能表达发生了遗憾的结果。'],
    ['为明天的活动预先打印地图。','地図を印刷しておきます。','地図を印刷してみたいです。','地図がなくなります。','「ておく」表示为以后的需要提前做好准备。'],
    ['说即使下雨也会去见朋友。','雨が降っても、会いに行きます。','雨が降ったので、行きません。','雨が降る前に帰ります。','「ても」引出让步条件，后面的行动保持不变。'],
    ['隔着门也自然听得到铃声。','ベルの音が聞こえます。','ベルの音を聞きに行きます。','ベルを鳴らします。','「聞こえる」表示声音传到耳朵，听到的对象用が。'],
    ['给想买书的朋友一个有针对性的建议。','本を買うなら、駅前の店がいいです。','本を買わないでください。','本を買ったことがありません。','「なら」承接对方的意图后再给建议。'],
    ['从以前做不到，变成现在能读平假名。','平仮名が読めるようになりました。','平仮名を読むかもしれません。','平仮名を読みすぎました。','可能形接「ようになる」表示能力的变化。'],
    ['说没带伞就出门了。','傘を持たないで出かけました。','傘を持って出かけました。','傘を取りに帰りました。','「ないで」表示在没有进行前项的状态下做后项。'],
    ['表达现在正要开始录音。','これから録音するところです。','録音しているところです。','録音したところです。','基本形＋ところ 表示动作即将开始。'],
    ['描述自己的伞被别人拿走了。','私は誰かに傘を持っていかれました。','私は誰かの傘を持っていきました。','私は傘を買いました。','被动形式说明动作由别人做，自己受到影响。'],
    ['你相信按时刻表车应该已经到了。','電車はもう着いたはずです。','電車が来るといいですね。','電車はまだ来てはいけません。','「はず」表示基于某种依据形成的推断。'],
    ['礼貌地请求请允许自己说明情况。','私に説明させてください。','私に説明してください。','私は説明されました。','使役形＋てください 可用于请求得到许可。'],
    ['你担心行李太重了。','荷物が重すぎます。','荷物が重くなりそうです。','荷物が軽すぎます。','一类形容词去い，接「すぎる」表示程度过高。'],
    ['表达越听越能懂的关联变化。','聞けば聞くほど、よく分かります。','聞かなくても分かります。','聞いてから一度分かりました。','「ば～ほど」把两种随程度变化的情况关联起来。'],
    ['要求在下午三点这个截止时刻之前交稿。','三時までに原稿を出してください。','三時から原稿を書きましょう。','三時の後で原稿を出してください。','「までに」表示必须完成一次动作的期限。'],
    ['礼貌地询问客人是否要看资料。','資料をご覧になりますか。','資料を拝見しますか。','私が資料を見ます。','「ご覧になる」是「見る」的尊他表达，抬高对方。'],
    ['代表自己谦恭地说将拜读老师的信。','先生のお手紙を拝見します。','先生がお手紙をご覧になります。','私がお手紙をお読みになります。','「拝見する」是自己看某物时用的自谦语。']
  ];
  let filter='all', match=null;
  const stamp=type=>'<img class="rv-portrait" src="assets/rival-'+type+'.webp" alt="'+E(rivals[type].name)+'">';
  const names={all:'到期优先',miss:'易错题',upper:'初级上',lower:'初级下'};
  const act=(action,label,value='',cls='btn',extra='')=>'<button type="button" data-rival="'+action+'" data-value="'+E(value)+'" class="'+cls+'" '+extra+'>'+label+'</button>';
  const findLesson=id=>lessons.find(l=>l.id===id);
  const db=()=>{
    if(!state.rivalStudy || state.rivalStudy.v!==1)state.rivalStudy={v:1,seen:{},cards:{}};
    return state.rivalStudy;
  };
  const rank=()=>new Set(state.done).size;
  const keyOf=(kind,id,index=0)=>kind+':'+id+':'+index;
  const unpack=key=>{const [kind,id,index]=key.split(':');return {kind,id:+id,index:+index};};
  const isDue=record=>record && (rank()>=record.at || now()>=record.time);
  const familiar=()=>state.done.length?[...new Set(state.done)].filter(id=>findLesson(id)):[state.lesson];
  const seedKeys=(id)=>{
    const l=findLesson(id),ls=l?.quiz.findIndex(q=>q.type==='listen');
    return l?[keyOf('v',id,(id-1)%VOCAB[id].length),keyOf('g',id),...(ls>=0?[keyOf('q',id,ls)]:[])]:[];
  };
  function sync() {
    const book=db(), eligible=new Set(familiar());
    let changed=false;
    state.done.forEach((id,i)=>{
      if(!findLesson(id)||book.seen[id])return;
      book.seen[id]=true;changed=true;
      seedKeys(id).forEach(k=>{book.cards[k]||={level:0,at:i+2,time:now()+day,miss:false};});
    });
    const imports=[
      ...state.miss.map(k=>{const [id,i]=String(k).split('-');return keyOf('q',+id,+i);}),
      ...state.wordMiss.map(k=>{const [id,i]=String(k).split(':');return keyOf('v',+id,+i);})
    ];
    imports.forEach(k=>{
      const {kind,id,index}=unpack(k);
      if(!eligible.has(id)||!(kind==='q'?findLesson(id)?.quiz[index]:VOCAB[id]?.[index]))return;
      if(!book.cards[k]?.miss){book.cards[k]={level:0,at:rank(),time:now(),miss:true};changed=true;}
    });
    if(changed)save();
    return book;
  }
  function dueCount() {
    const book=sync(), known=new Set(familiar());
    return Object.entries(book.cards).filter(([key,r])=>known.has(unpack(key).id)&&isDue(r)).length;
  }
  function owner(key) {
    const {id,index,kind}=unpack(key);
    return kind==='v'?'tanuki':kind==='g'?'kappa':findLesson(id).quiz[index].type==='listen'?'fox':'kappa';
  }
  function catalog() {
    return familiar().flatMap(id=>{
      const q=findLesson(id).quiz;
      return [keyOf('g',id),...q.map((_,i)=>keyOf('q',id,i)),...VOCAB[id].map((_,i)=>keyOf('v',id,i))];
    });
  }
  function filteredCards(type) {
    const book=sync();
    return catalog().filter(k=>{
      const {id}=unpack(k),miss=book.cards[k]?.miss;
      if(filter==='upper'&&id>24||filter==='lower'&&id<=24||filter==='miss'&&!miss)return false;
      return type==='mix'||owner(k)===type||(type==='tanuki'&&miss);
    });
  }
  function take(list, book) {
    // Prioritize outstanding mistakes, then cards whose new-lesson or real-time interval elapsed.
    const shuffled=shuffle(list);
    return shuffled.sort((a,b)=>{
      const priority=k=>book.cards[k]?.miss?3:isDue(book.cards[k])?2:book.cards[k]?0:1;
      return priority(b)-priority(a);
    });
  }
  function makeDeck(type) {
    const book=sync(), all=filteredCards(type), ordered=take(all,book);
    if(type!=='mix')return ordered.slice(0,3).map(key=>({key,who:type}));
    const deck=[];
    const outstanding=ordered.filter(k=>book.cards[k]?.miss||isDue(book.cards[k]));
    for(const key of outstanding.slice(0,3)){
      const who=book.cards[key].miss?'tanuki':owner(key);deck.push({key,who});
    }
    for(const who of shuffle(['tanuki','kappa','fox']).sort((a,b)=>Number(deck.some(q=>q.who===a))-Number(deck.some(q=>q.who===b)))){
      if(deck.length>=3)break;
      const key=ordered.find(k=>owner(k)===who&&!deck.some(s=>s.key===k));
      if(key)deck.push({who,key});
    }
    for(const key of ordered){if(deck.length>=3)break;if(!deck.some(q=>q.key===key))deck.push({key,who:owner(key)});}
    return deck;
  }
  function getQuestion(key) {
    const {kind,id,index}=unpack(key),l=findLesson(id);
    if(kind==='q')return {...l.quiz[index],bank:id};
    if(kind==='g'){
      const [prompt,correct,b,c,why]=grammar[id-1];
      const choices=shuffle([correct,b,c]);
      return {prompt,audio:'',choices,answer:choices.indexOf(correct),why,bank:id};
    }
    const item=VOCAB[id][index],options=[item],seenSound=new Set([sound(item[1])]),seenText=new Set([clean(item[0])]);
    for(const other of shuffle(VOCAB[id])){
      if(seenSound.has(sound(other[1]))||seenText.has(clean(other[0])))continue;
      options.push(other);seenSound.add(sound(other[1]));seenText.add(clean(other[0]));
      if(options.length===3)break;
    }
    const mixed=shuffle(options);
    return {prompt:'听听叶子背后的声音，哪张词卡和它相符？',audio:item[1],bank:id,
      choices:mixed.map(w=>w[0]+' · '+w[2]),answer:mixed.indexOf(item),why:item[0]+'（'+item[1]+'）是「'+item[2]+'」。'};
  }
  function grade(key,ok) {
    const book=sync(),before=book.cards[key],{kind,id,index}=unpack(key);
    if(!ok){
      book.cards[key]={level:0,at:rank(),time:now(),miss:true};
    } else if(!before||before.level===0||isDue(before)||before.miss){
      const level=Math.min(4,(before?.level||0)+1),interval=waitDays[level-1];
      book.cards[key]={level,at:rank()+interval,time:now()+interval*day,miss:false};
    }
    if(kind==='v'&&!ok)window.wordMemory?.grade(VOCAB[id][index],id,false);
    if(kind==='q'||kind==='v'){
      const list=kind==='v'?'wordMiss':'miss',source=kind==='v'?id+':'+index:id+'-'+index;
      if(ok)state[list]=state[list].filter(k=>k!==source);
      else if(!state[list].includes(source))state[list].push(source);
    }
    save();
  }
  function voice(who,part) {playText(rivals[who][part][0],1,'rival');}
  function sayLine(who,part){
    const [jp,zh]=rivals[who][part];
    return '<div class="rv-speech"><span lang="ja">'+E(jp)+'</span><small>'+E(zh)+'</small>'+act('voice',icon('volume',15)+' 重听台词',part,'rv-voice')+'</div>';
  }
  function mount(label,html){
    openModal(label,'<div class="rv">'+html+'</div>');
    body.querySelector('.rv').addEventListener('click',onClick);
  }
  function hub(){
    match=null;
    const count=dueCount(), warm=!state.done.length;
    const summary=warm?'热身只取当前第 '+pad(state.lesson)+' 站。': '可挑战已完成的 '+rank()+' 站，当前有 '+count+' 项待复习。';
    const filters=Object.entries(names).map(([key,label])=>act('filter',E(label),key,'rv-filter','aria-pressed="'+(filter===key)+'"')).join('');
    const countFor=op=>filteredCards(op).length;
    const available=countFor('mix');
    mount('反派复习','<header class="rv-head"><span class="rv-meta">旅途再会 · 间隔复习</span><h2>反派复习小屋</h2><p>'+E(summary)+' 每轮最多三题。</p></header><div class="rv-filters" aria-label="选择练习范围">'+filters+'</div>'+
      '<div class="rv-start"><div><b>综合挑战</b><small>'+(available?'先复习错题与到期内容，再与不同对手交手。':'这个范围暂时没有可练习的题目。')+'</small></div>'+act('start','开始挑战','mix','btn primary-btn',available?'':'disabled')+'</div>'+
      '<div class="rv-start"><div><b>我的到期词</b><small>'+E(reviewSummary())+'</small></div>'+btn('word-review','去复习','btn compact','repeat')+'</div>'+
      '<div class="rv-opponents">'+Object.entries(rivals).map(([id,r])=>'<article class="rv-op rv-'+r.color+'">'+stamp(id)+'<div><h3>'+E(r.name)+'</h3><strong>'+E(r.label)+'</strong><p>'+E(r.personality)+'</p><small>'+E(r.condition)+'</small></div>'+act('start','挑战'+E(r.name),id,'btn compact',countFor(id)?'':'disabled')+'</article>').join('')+'</div>'+
      '<details class="rv-how"><summary>它们什么时候再来？</summary><p>答对后，这道题依次在 1、3、7、14 天后回访；提前学完相同数量的新课，也会触发回访。答错的题下一轮即可重练。提前练熟的题保留原定间隔。</p></details>');
  }
  function start(type){
    const picks=makeDeck(type);
    if(!picks.length){notify('当前范围还没有可复习的内容。');return;}
    match={type,items:picks.map(item=>({...item,q:getQuestion(item.key),picked:null})),i:0,met:new Set()};
    showQuestion();
  }
  function showQuestion(){
    const item=match.items[match.i],r=rivals[item.who],{q,picked}=item,answered=picked!==null;
    const id=unpack(item.key).id, part=answered?(picked===q.answer?'right':'wrong'):'greet';
    const once=!match.met.has(item.who);match.met.add(item.who);
    const opts=q.choices.map((text,i)=>act('pick','<span>'+String.fromCharCode(65+i)+'</span>'+E(text),i,'rv-answer '+(!answered?'':i===q.answer?'rv-ok':i===picked?'rv-wrong':''),answered?'disabled':'')).join('');
    mount(r.name+' · 复习挑战','<header class="rv-round rv-'+r.color+'">'+stamp(item.who)+'<div><span class="rv-meta">'+(!state.done.length?'热身':'复习')+' · 第 '+pad(id)+' 站 · '+(match.i+1)+' / '+match.items.length+'</span><h2>'+E(r.name)+'</h2>'+sayLine(item.who,part)+'</div></header>'+
      '<div class="rv-test"><h3>'+E(q.prompt)+'</h3>'+(q.audio?act('listen',icon('volume',16)+' 听题目语音','','audio-btn'):'')+
      '<div class="rv-answers">'+opts+'</div>'+(answered?'<p role="status" class="rv-explanation"><b>'+(picked===q.answer?'答对了。':'正确答案是 '+String.fromCharCode(65+q.answer)+'。')+'</b> '+E(q.why)+'</p>':'')+'</div>'+
      '<div class="rv-controls">'+act('hub','回到小屋','','text-button')+(answered?act('next',match.i===match.items.length-1?'查看本轮结果':'继续挑战','','btn primary-btn'):'')+'</div>');
    if(state.auto){
      if(answered||once)voice(item.who,part);
      else if(q.audio)playText(q.audio,1,q.bank);
    }
  }
  function result(){
    const total=match.items.length, points=match.items.filter(x=>x.picked===x.q.answer).length, book=sync();
    const lines=match.items.map(item=>{
      const {id}=unpack(item.key),rec=book.cards[item.key],overdue=isDue(rec);
      const add=overdue?'下轮再练':'再学 '+Math.max(1,rec.at-rank())+' 站或约 '+Math.max(1,Math.ceil((rec.time-now())/day))+' 天后再见';
      return '<li><b>'+E(rivals[item.who].name)+' · 第 '+pad(id)+' 站</b><span>'+E(add)+'</span></li>';
    }).join('');
    mount('反派复习 · 战报','<section class="rv-head"><span class="rv-meta">本轮记录已保存</span><h2>答对 '+points+' / '+total+' 题</h2></section><ul class="rv-schedule">'+lines+'</ul><div class="rv-controls">'+act('end','回到旅程','','btn')+act('hub','回小屋选对手','','btn primary-btn')+'</div>');
  }
  function onClick(event){
    const b=event.target.closest('[data-rival]');if(!b||b.disabled)return;
    const act=b.dataset.rival,val=b.dataset.value;
    if(act==='filter'&&Object.hasOwn(names,val)){filter=val;hub();return;}
    if(act==='hub'){hub();return;}
    if(act==='end'){closeModal();return;}
    if(act==='start'){start(val);return;}
    if(!match)return;
    const item=match.items[match.i];
    if(act==='voice'){voice(item.who,val);return;}
    if(act==='listen'){if(item.q.audio)playText(item.q.audio,1,item.q.bank);return;}
    if(act==='pick'&&item.picked===null&&Object.hasOwn(item.q.choices,val)){
      item.picked=+val;grade(item.key,item.picked===item.q.answer);showQuestion();body.querySelector('[data-rival="next"]')?.focus({preventScroll:true});
    } else if(act==='next'&&item.picked!==null){
      if(match.i+1===match.items.length)result();
      else{match.i++;showQuestion();}
    }
  }
  window.rivalDueCount=dueCount;
  window.openRival=mode=>{filter=Object.hasOwn(names,mode)?mode:'all';if(mode==='mix'||Object.hasOwn(rivals,mode))start(mode);else hub();};
  window.rivalAfterLesson=(id,firstCompletion)=>{
    const count=dueCount();
    const token=id+'-'+count+'-'+new Date().toLocaleDateString();
    if(count>0 && (firstCompletion || db().lastNotice!==token)){
      db().lastNotice=token;save();notify('复习小屋有 '+count+' 项到期，三位老对手在等你。');
    }
  };
}
